/**
 * PRISMA — Script real de treinamento do BPE e do Micro-Transformer (AdamW).
 * Zero bibliotecas externas de ML. Salva:
 *   - src/ai/tokenizer_data.json
 *   - src/ai/pretrained_weights.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONFIG, INTENT_LABELS, PRESETS, SPECIAL_IDS, countParameters } from '../src/ai/config.js';
import { createTokenizer, trainBPE } from '../src/ai/bpe.js';
import {
  clipGradNorm,
  createAdamW,
  createPrismaModel,
  forEachParamGroup,
  serializeParams,
  zeroGrads,
} from '../src/ai/model.js';
import { createRng, softmax } from '../src/ai/math.js';
import { generateCorpus } from './corpus.js';
import { runGradientCheck } from './verify_grad.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const EPOCHS = 75;
const BATCH_SIZE = 16;
const MAX_LR = 0.025;
const MIN_LR = 0.002;
const WEIGHT_DECAY = 0.01;
const GRAD_CLIP = 1.0;

function encodeSample(tokenizer, item, maxSeqLen) {
  const full = tokenizer.encode(item.text, { addBos: true, addEos: true, maxSeqLen });
  const inputIds = full.slice(0, -1);
  const lmTargets = full.slice(1);
  // Também preparamos versão sem EOS para avaliar intenção exatamente como na inferência da UI
  const inferIds = tokenizer.encode(item.text, { addBos: true, addEos: false, maxSeqLen });
  return {
    text: item.text,
    label: item.label,
    labelName: item.labelName,
    inputIds,
    lmTargets,
    inferIds,
  };
}

function evaluateSplit(model, samples, nClasses) {
  let lossLMSum = 0;
  let lossIntentSum = 0;
  let lmTokens = 0;
  let correctIntent = 0;
  const confusion = Array.from({ length: nClasses }, () => Array(nClasses).fill(0));
  const examples = [];

  for (const s of samples) {
    // Avalia LM com inputIds -> lmTargets
    const resLM = model.computeLossAndGrads(s.inputIds, {
      lmTargets: s.lmTargets,
      intentTarget: null,
      mode: 'lm',
    });
    const validTokens = s.lmTargets.filter((t) => t !== SPECIAL_IDS.PAD).length;
    lossLMSum += resLM.lossLM * validTokens;
    lmTokens += validTokens;

    // Avalia Intenção exatamente como na interface (sem <EOS>)
    const resInfer = model.forward(s.inferIds, { temperature: 1.0, topK: 10, topP: 1.0 });
    const pIntent = resInfer.probsIntent;
    lossIntentSum += -Math.log(Math.max(1e-12, pIntent[s.label]));

    let pred = 0;
    for (let c = 1; c < nClasses; c++) {
      if (pIntent[c] > pIntent[pred]) pred = c;
    }
    confusion[s.label][pred] += 1;
    if (pred === s.label) correctIntent += 1;

    examples.push({
      text: s.text,
      trueLabel: INTENT_LABELS[s.label],
      predLabel: INTENT_LABELS[pred],
      confidence: Math.round(pIntent[pred] * 10000) / 10000,
      correct: pred === s.label,
    });
  }

  const meanLM = lmTokens > 0 ? lossLMSum / lmTokens : 0;
  const meanIntent = samples.length > 0 ? lossIntentSum / samples.length : 0;
  const totalLoss = meanLM + model.config.intentLossWeight * meanIntent;

  return {
    totalLoss,
    lossLM: meanLM,
    lossIntent: meanIntent,
    perplexity: Math.exp(Math.min(12, meanLM)),
    accuracy: samples.length > 0 ? correctIntent / samples.length : 0,
    confusion,
    examples,
  };
}

function main() {
  const startTime = Date.now();
  const config = { ...DEFAULT_CONFIG };
  const corpus = generateCorpus(config.seed, 0.15);

  console.log('\n=== PRISMA — Treinamento Real Local ===');
  console.log(`Corpus: ${corpus.stats.total} frases (${corpus.stats.trainCount} treino / ${corpus.stats.valCount} validação)`);

  // 1. Treinar tokenizador BPE
  const allSentences = corpus.all.map((s) => s.text);
  const tokenizerData = trainBPE(allSentences, config.targetVocabSize);
  const tokenizer = createTokenizer(tokenizerData);
  const vocabSize = tokenizer.vocabSize;
  const paramCounts = countParameters(config, vocabSize);

  console.log(`BPE treinado: V=${vocabSize} tokens (${tokenizerData.stats.numMerges} merges)`);
  console.log(`Parâmetros exatos: ${paramCounts.total.toLocaleString('pt-BR')} (weight tying ativo)`);

  // 2. Codificar dataset
  const trainSet = corpus.train.map((item) => encodeSample(tokenizer, item, config.maxSeqLen));
  const valSet = corpus.val.map((item) => encodeSample(tokenizer, item, config.maxSeqLen));

  // 3. Instanciar modelo e AdamW
  const model = createPrismaModel(config, vocabSize);
  const adam = createAdamW(model.getParams(), { lr: MAX_LR, weightDecay: WEIGHT_DECAY });
  const rng = createRng(config.seed + 7);

  // 4. Roda gradient check ANTES do treino para certificar o motor
  const preCheck = runGradientCheck({
    model,
    tokenIds: trainSet[0].inputIds.concat([SPECIAL_IDS.EOS]),
    intentTarget: trainSet[0].label,
    samplesPerGroup: 2,
    seed: 99,
  });
  console.log(`Grad check (pré): erro máx. ${preCheck.maxRelErr.toExponential(3)} -> ${preCheck.passed ? 'OK' : 'FALHA'}`);
  if (!preCheck.passed) {
    throw new Error(`Gradient check falhou antes do treino: ${preCheck.maxRelErr}`);
  }

  // 5. Loop de treinamento
  const lossHistory = [];
  let bestValAcc = -1;
  let bestValLoss = Infinity;
  let bestParamsSnapshot = null;

  for (let epoch = 1; epoch <= EPOCHS; epoch++) {
    // Cosine decay
    const progress = (epoch - 1) / Math.max(1, EPOCHS - 1);
    const lr = MIN_LR + 0.5 * (MAX_LR - MIN_LR) * (1 + Math.cos(Math.PI * progress));

    // Embaralha treino
    const order = trainSet.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    let epochLossSum = 0;
    let epochLMSum = 0;
    let epochIntentSum = 0;

    for (let start = 0; start < order.length; start += BATCH_SIZE) {
      const end = Math.min(order.length, start + BATCH_SIZE);
      const bSize = end - start;
      const accumGrads = zeroGrads(model.getParams());

      for (let idx = start; idx < end; idx++) {
        const sample = trainSet[order[idx]];
        const res = model.computeLossAndGrads(sample.inputIds, {
          lmTargets: sample.lmTargets,
          intentTarget: sample.label,
          intentWeight: config.intentLossWeight,
          mode: 'both',
        });

        epochLossSum += res.totalLoss;
        epochLMSum += res.lossLM;
        epochIntentSum += res.lossIntent;

        forEachParamGroup(model.getParams(), accumGrads, (key, _p, gAcc) => {
          const src = key.startsWith('L')
            ? res.grads.layers[Number(key.slice(1, key.indexOf('.')))][key.slice(key.indexOf('.') + 1)]
            : res.grads[key];
          for (let i = 0; i < gAcc.length; i++) gAcc[i] += src[i] / bSize;
        });
      }

      clipGradNorm(accumGrads, model.getParams(), GRAD_CLIP);
      adam.step(model.getParams(), accumGrads, lr);
    }

    const trainTotal = epochLossSum / trainSet.length;
    const trainLM = epochLMSum / trainSet.length;
    const trainIntent = epochIntentSum / trainSet.length;

    if (epoch === 1 || epoch % 5 === 0 || epoch === EPOCHS) {
      const valMetrics = evaluateSplit(model, valSet, config.n_classes);
      lossHistory.push({
        epoch,
        lr: Number(lr.toFixed(6)),
        trainLoss: Number(trainTotal.toFixed(4)),
        trainLM: Number(trainLM.toFixed(4)),
        trainIntent: Number(trainIntent.toFixed(4)),
        valLoss: Number(valMetrics.totalLoss.toFixed(4)),
        valLM: Number(valMetrics.lossLM.toFixed(4)),
        valIntent: Number(valMetrics.lossIntent.toFixed(4)),
        valAccuracy: Number(valMetrics.accuracy.toFixed(4)),
        valPerplexity: Number(valMetrics.perplexity.toFixed(2)),
      });

      if (valMetrics.accuracy > bestValAcc || (valMetrics.accuracy === bestValAcc && valMetrics.totalLoss < bestValLoss)) {
        bestValAcc = valMetrics.accuracy;
        bestValLoss = valMetrics.totalLoss;
        bestParamsSnapshot = serializeParams(model.getParams(), 6);
      }

      console.log(
        `Ep ${String(epoch).padStart(2, '0')}/${EPOCHS} | lr=${lr.toFixed(4)} | trLoss=${trainTotal.toFixed(3)} | valLoss=${valMetrics.totalLoss.toFixed(3)} | ppl=${valMetrics.perplexity.toFixed(1)} | valAcc=${(valMetrics.accuracy * 100).toFixed(1)}%`
      );
    }
  }

  // Restaura o melhor checkpoint de validação caso a última época tenha overfitado
  const finalWeights = bestParamsSnapshot || serializeParams(model.getParams(), 6);
  const evalModel = createPrismaModel(config, vocabSize, {
    E: Float64Array.from(finalWeights.E),
    layers: finalWeights.layers.map((L) => ({
      ln1Gamma: Float64Array.from(L.ln1Gamma),
      ln1Beta: Float64Array.from(L.ln1Beta),
      W_Q: Float64Array.from(L.W_Q),
      W_K: Float64Array.from(L.W_K),
      W_V: Float64Array.from(L.W_V),
      W_O: Float64Array.from(L.W_O),
      ln2Gamma: Float64Array.from(L.ln2Gamma),
      ln2Beta: Float64Array.from(L.ln2Beta),
      W1: Float64Array.from(L.W1),
      b1: Float64Array.from(L.b1),
      W2: Float64Array.from(L.W2),
      b2: Float64Array.from(L.b2),
    })),
    lnFinalGamma: Float64Array.from(finalWeights.lnFinalGamma),
    lnFinalBeta: Float64Array.from(finalWeights.lnFinalBeta),
    bLm: Float64Array.from(finalWeights.bLm),
    WIntent: Float64Array.from(finalWeights.WIntent),
    bIntent: Float64Array.from(finalWeights.bIntent),
  });

  const finalTrain = evaluateSplit(evalModel, trainSet, config.n_classes);
  const finalVal = evaluateSplit(evalModel, valSet, config.n_classes);

  console.log('\n--- Validação dos 5 Presets Contrastivos ---');
  const presetReport = PRESETS.map((p) => {
    const ids = tokenizer.encode(p.text, { addBos: true, addEos: false, maxSeqLen: config.maxSeqLen });
    const res = evalModel.forward(ids, { temperature: 0.8, topK: 10, topP: 0.9, seed: config.seed });
    let predIdx = 0;
    for (let c = 1; c < config.n_classes; c++) {
      if (res.probsIntent[c] > res.probsIntent[predIdx]) predIdx = c;
    }
    const topNext = tokenizer.prettyToken(tokenizer.decodeToken(res.trace.sampling.ranked[0].id));
    console.log(
      `  "${p.text}" => ${INTENT_LABELS[predIdx]} (${(res.probsIntent[predIdx] * 100).toFixed(1)}%) [esp: ${p.expectedIntent}] | prox="${topNext}"`
    );
    return {
      text: p.text,
      expectedIntent: p.expectedIntent,
      predictedIntent: INTENT_LABELS[predIdx],
      confidence: Number(res.probsIntent[predIdx].toFixed(4)),
      nextToken: topNext,
      correct: INTENT_LABELS[predIdx] === p.expectedIntent,
    };
  });

  // 6. Roda certificado oficial de gradiente sobre os pesos finais treinados
  const gradCertificate = runGradientCheck({
    model: evalModel,
    tokenIds: tokenizer.encode('esse app não ficou bom', {
      addBos: true,
      addEos: true,
      maxSeqLen: config.maxSeqLen,
    }),
    intentTarget: 1,
    samplesPerGroup: 3,
    seed: 2026,
  });

  console.log(
    `\nGrad Check Final: ${gradCertificate.passed ? 'APROVADO' : 'FALHOU'} | máx err rel = ${gradCertificate.maxRelErr.toExponential(3)} (${gradCertificate.totalChecks} testes em ${gradCertificate.groupsChecked} grupos)`
  );

  // Salva JSONs
  const outDir = path.join(rootDir, 'src/ai');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'tokenizer_data.json'), JSON.stringify(tokenizerData));

  const weightsPayload = {
    meta: {
      modelName: 'PRISMA Micro-Transformer',
      version: '1.0.0',
      trainedAt: new Date().toISOString(),
      trainingDurationSec: Number(((Date.now() - startTime) / 1000).toFixed(2)),
      seed: config.seed,
      epochs: EPOCHS,
      batchSize: BATCH_SIZE,
      optimizer: 'AdamW (cosine decay)',
      maxLr: MAX_LR,
      minLr: MIN_LR,
      weightDecay: WEIGHT_DECAY,
      gradClip: GRAD_CLIP,
      paramCounts,
      corpus: corpus.stats,
      intentLabels: INTENT_LABELS,
      finalMetrics: {
        trainLoss: Number(finalTrain.totalLoss.toFixed(4)),
        trainLM: Number(finalTrain.lossLM.toFixed(4)),
        trainIntent: Number(finalTrain.lossIntent.toFixed(4)),
        trainAccuracy: Number(finalTrain.accuracy.toFixed(4)),
        trainPerplexity: Number(finalTrain.perplexity.toFixed(2)),
        valLoss: Number(finalVal.totalLoss.toFixed(4)),
        valLM: Number(finalVal.lossLM.toFixed(4)),
        valIntent: Number(finalVal.lossIntent.toFixed(4)),
        valAccuracy: Number(finalVal.accuracy.toFixed(4)),
        valPerplexity: Number(finalVal.perplexity.toFixed(2)),
      },
      confusionMatrix: finalVal.confusion,
      valExamples: finalVal.examples,
      presetReport,
      lossHistory,
      gradientCertificate: gradCertificate,
    },
    config,
    weights: finalWeights,
  };

  fs.writeFileSync(path.join(outDir, 'pretrained_weights.json'), JSON.stringify(weightsPayload));
  console.log(`\nArquivos salvos em src/ai/tokenizer_data.json e src/ai/pretrained_weights.json`);
  console.log(`Acurácia final validação: ${(finalVal.accuracy * 100).toFixed(1)}% | Perplexidade: ${finalVal.perplexity.toFixed(2)} | Duração: ${weightsPayload.meta.trainingDurationSec}s\n`);
}

main();
