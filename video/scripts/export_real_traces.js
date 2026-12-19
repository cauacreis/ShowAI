/**
 * PRISMA Launch Film — Exportador de Dados & Tensores Reais.
 * Importa diretamente o motor real de ../../src/ai/ sem modificá-lo
 * e gera video/src/data/prisma_film_data.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { INTENT_LABELS, PRESETS, SPECIAL_IDS } from '../../src/ai/config.js';
import { createTokenizer } from '../../src/ai/bpe.js';
import { createPrismaModel, deserializeParams } from '../../src/ai/model.js';
import { computePCA2D } from '../../src/ai/math.js';
import {
  computeGhostDiff,
  createEmptyIntervention,
  toggleAblatedNeuron,
  toggleMutedHead,
} from '../../src/ai/intervention.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const videoRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(videoRoot, '..');

function assertFiniteTree(obj, trail = 'root') {
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj)) {
      throw new Error(`Valor não finito (${obj}) detectado em ${trail}`);
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) assertFiniteTree(obj[i], `${trail}[${i}]`);
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) {
        throw new Error(`Valor undefined detectado em ${trail}.${k}`);
      }
      assertFiniteTree(v, `${trail}.${k}`);
    }
  }
}

function roundDeep(val, decimals = 5) {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null; // somente para máscara -Infinity antes da sanitização
    const f = 10 ** decimals;
    return Math.round(val * f) / f;
  }
  if (Array.isArray(val)) return val.map((x) => roundDeep(x, decimals));
  if (val instanceof Float64Array || val instanceof Uint8Array) {
    return Array.from(val, (x) => roundDeep(x, decimals));
  }
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) out[k] = roundDeep(v, decimals);
    return out;
  }
  return val;
}

function serializePresetTrace(model, tokenizer, preset, { temperature = 0.85, topK = 12, topP = 0.92, seed = 42 } = {}) {
  const enc = tokenizer.encodeWithTrace(preset.text, {
    addBos: true,
    addEos: false,
    maxSeqLen: model.config.maxSeqLen,
  });
  const res = model.forward(enc.ids, { temperature, topK, topP, seed });
  const prettyTokens = enc.tokens.map((t) => tokenizer.prettyToken(t));
  const lastIdx = enc.ids.length - 1;

  let predIdx = 0;
  for (let c = 1; c < res.probsIntent.length; c++) {
    if (res.probsIntent[c] > res.probsIntent[predIdx]) predIdx = c;
  }

  // Sanitiza scoresMasked (-Infinity -> null booleano separado) para JSON estrito sem NaN/Infinity
  const layerSummaries = res.trace.layers.map((L, lIdx) => {
    const attnWeights = L.attnWeights.map((hMat) => hMat.map((row) => roundDeep(row, 4)));
    const scoresRaw = L.scoresRaw.map((hMat) => hMat.map((row) => roundDeep(row, 3)));
    const scoresScaled = L.scoresScaled.map((hMat) => hMat.map((row) => roundDeep(row, 3)));
    const lastMlpAct = roundDeep(L.mlpAct[lastIdx], 4);
    const lastMlpPre = roundDeep(L.mlpPreAct[lastIdx], 4);
    const lastLn2Out = roundDeep(L.ln2[lastIdx].out, 4);
    const paramsL = model.getParams().layers[lIdx];

    return {
      index: lIdx,
      Q_last: roundDeep(L.Q[lastIdx], 3),
      K_all: roundDeep(L.K, 3),
      attnWeights,
      scoresRaw,
      scoresScaled,
      ln1LastStats: {
        mean: roundDeep(L.ln1[lastIdx].mean, 4),
        std: roundDeep(L.ln1[lastIdx].std, 4),
        variance: roundDeep(L.ln1[lastIdx].variance, 4),
      },
      mlp: {
        input: lastLn2Out,
        preAct: lastMlpPre,
        act: lastMlpAct,
        out: roundDeep(L.mlpOut[lastIdx], 4),
        W1: roundDeep(paramsL.W1, 3),
        W2: roundDeep(paramsL.W2, 3),
      },
      residualAfterAttnLast: roundDeep(L.residualAfterAttn[lastIdx], 3),
      residualAfterMlpLast: roundDeep(L.residualAfterMlp[lastIdx], 3),
    };
  });

  // Top-12 LM
  const topLm = res.trace.sampling.ranked.slice(0, 12).map((it) => ({
    id: it.id,
    token: tokenizer.prettyToken(tokenizer.decodeToken(it.id)),
    logit: roundDeep(it.logit, 3),
    baseProb: roundDeep(it.baseProb, 4),
    prob: roundDeep(res.probsLM[it.id], 4),
    kept: res.trace.sampling.kept[it.id] === 1,
  }));

  // Logit Lens resumido
  const logitLens = Object.entries(res.trace.logitLens).map(([key, st]) => ({
    key,
    label: st.label,
    entropy: roundDeep(st.entropy, 3),
    top: st.top.slice(0, 3).map((item) => ({
      id: item.id,
      token: tokenizer.prettyToken(tokenizer.decodeToken(item.id)),
      prob: roundDeep(item.prob, 4),
      logit: roundDeep(item.logit, 3),
    })),
  }));

  // Merges compactos (passos efetivos)
  const mergeSteps = enc.mergeSteps.map((st) => ({
    step: st.step,
    rank: st.rank,
    pair: st.pair ? st.pair.map((p) => tokenizer.prettyToken(p)) : null,
    merged: st.merged ? tokenizer.prettyToken(st.merged) : null,
    tokens: st.tokens.map((t) => tokenizer.prettyToken(t)),
    mergedPositions: st.mergedPositions,
  }));

  return {
    id: preset.id,
    short: preset.short,
    text: preset.text,
    expectedIntent: preset.expectedIntent,
    predictedIntent: INTENT_LABELS[predIdx],
    predictedIntentIdx: predIdx,
    confidence: roundDeep(res.probsIntent[predIdx], 4),
    probsIntent: roundDeep(res.probsIntent, 4),
    logitsIntent: roundDeep(res.logitsIntent, 3),
    entropyLM: roundDeep(res.entropyLM, 3),
    entropyIntent: roundDeep(res.entropyIntent, 3),
    maxEntropyLM: roundDeep(res.maxEntropyLM, 3),
    maxEntropyIntent: roundDeep(res.maxEntropyIntent, 3),
    flops: res.flops.total,
    seqLen: enc.ids.length,
    tokenIds: enc.ids,
    tokens: prettyTokens,
    mergeSteps,
    h0: roundDeep(res.trace.h0, 3),
    embeddings: roundDeep(res.trace.embeddings, 3),
    positionalEncodings: roundDeep(res.trace.positionalEncodings, 3),
    layers: layerSummaries,
    topLm,
    baseProbsFull: roundDeep(res.baseProbsLM, 5),
    logitLens,
  };
}

function main() {
  const tokData = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/ai/tokenizer_data.json'), 'utf8'));
  const wData = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/ai/pretrained_weights.json'), 'utf8'));
  const tokenizer = createTokenizer(tokData);
  const baseWeights = deserializeParams(wData.weights);
  const model = createPrismaModel(wData.config, tokenizer.vocabSize, baseWeights);

  // 1. PCA 2D real da matriz de embeddings E
  const pcaRaw = computePCA2D(model.getParams().E, tokenizer.vocabSize, model.config.d_model, 40);
  const pca = {
    explainedVariance: roundDeep(pcaRaw.explainedVariance, 4),
    points: pcaRaw.coords.map((c, id) => ({
      id,
      token: tokenizer.prettyToken(tokenizer.decodeToken(id)),
      x: roundDeep(c.x, 4),
      y: roundDeep(c.y, 4),
    })),
  };

  // 2. Presets contrastivos completos
  const presets = PRESETS.map((p) => serializePresetTrace(model, tokenizer, p));

  // 3. Sweep real de Temperatura (0.05 -> 2.50, 90 passos) em "esse app ficou muito bom"
  const praisePreset = PRESETS[0];
  const encPraise = tokenizer.encodeWithTrace(praisePreset.text, {
    addBos: true,
    addEos: false,
    maxSeqLen: model.config.maxSeqLen,
  });
  const basePraise = model.forward(encPraise.ids, { temperature: 1.0, topK: tokenizer.vocabSize, topP: 1.0, seed: 42 });
  const topIdsForSpark = Array.from({ length: tokenizer.vocabSize }, (_, id) => id);

  const tempSweep = [];
  const STEPS = 90;
  for (let s = 0; s < STEPS; s++) {
    const T = 0.05 + (s / (STEPS - 1)) * 2.45;
    const rs = model.resample(basePraise.logitsLM, {
      temperature: T,
      topK: 40,
      topP: 0.92,
      seed: 42,
      seqLen: encPraise.ids.length,
    });
    const top12Ids = rs.sampling.ranked.slice(0, 12).map((r) => r.id);
    tempSweep.push({
      t: roundDeep(T, 3),
      entropyLM: roundDeep(rs.entropyLM, 3),
      entropyBase: roundDeep(rs.entropyLMBase, 3),
      cutoffRank: rs.sampling.cutoffRank,
      top1Prob: roundDeep(rs.probsLM[top12Ids[0]], 4),
      top1Token: tokenizer.prettyToken(tokenizer.decodeToken(top12Ids[0])),
      // Amostra reduzida (60 barras) para sparkline nítido em 60fps
      spectrum60: Array.from({ length: 60 }, (_, idx) => {
        const start = idx * 4;
        let maxP = 0;
        let keptAny = false;
        for (let k = start; k < Math.min(start + 4, topIdsForSpark.length); k++) {
          if (rs.baseProbsLM[k] > maxP) maxP = rs.baseProbsLM[k];
          if (rs.sampling.kept[k] === 1) keptAny = true;
        }
        return { p: roundDeep(maxP, 4), kept: keptAny };
      }),
    });
  }

  // 4. Cirurgia Causal real na frase de negação ("esse app não ficou bom")
  const negPreset = PRESETS[1];
  const encNeg = tokenizer.encodeWithTrace(negPreset.text, {
    addBos: true,
    addEos: false,
    maxSeqLen: model.config.maxSeqLen,
  });
  const baseNeg = model.forward(encNeg.ids, { temperature: 0.85, topK: 12, topP: 0.92, seed: 42 });

  let bestSurgery = null;
  const evalCandidate = (label, kind, iv) => {
    const resS = model.forward(encNeg.ids, {
      temperature: 0.85,
      topK: 12,
      topP: 0.92,
      seed: 42,
      interventions: iv,
    });
    const diff = computeGhostDiff(baseNeg, resS);
    const maxIntentShift = Math.max(...diff.intentDeltas.map((d) => Math.abs(d.delta)));
    const score = maxIntentShift * 3 + Math.abs(diff.entropyLMDelta) * 0.25;
    if (!bestSurgery || score > bestSurgery.score) {
      bestSurgery = {
        score,
        label,
        kind,
        interventions: iv,
        baselineProbsIntent: roundDeep(baseNeg.probsIntent, 4),
        afterProbsIntent: roundDeep(resS.probsIntent, 4),
        intentDeltas: roundDeep(diff.intentDeltas.map((d) => d.delta), 4),
        baselineEntropyLM: roundDeep(baseNeg.entropyLM, 3),
        afterEntropyLM: roundDeep(resS.entropyLM, 3),
        entropyLMDelta: roundDeep(diff.entropyLMDelta, 3),
        baselineEntropyIntent: roundDeep(baseNeg.entropyIntent, 3),
        afterEntropyIntent: roundDeep(resS.entropyIntent, 3),
        maxIntentShift: roundDeep(maxIntentShift, 4),
        baselineTopLm: baseNeg.trace.sampling.ranked.slice(0, 5).map((r) => ({
          token: tokenizer.prettyToken(tokenizer.decodeToken(r.id)),
          prob: roundDeep(baseNeg.probsLM[r.id], 4),
        })),
        afterTopLm: resS.trace.sampling.ranked.slice(0, 5).map((r) => ({
          token: tokenizer.prettyToken(tokenizer.decodeToken(r.id)),
          prob: roundDeep(resS.probsLM[r.id], 4),
        })),
      };
    }
  };

  // Testa todas as 4 cabeças
  for (let l = 0; l < model.config.n_layers; l++) {
    for (let h = 0; h < model.config.n_heads; h++) {
      evalCandidate(`Cabeça L${l + 1}·H${h + 1}`, 'head', toggleMutedHead(createEmptyIntervention(), l, h));
    }
  }
  // Testa os 4 neurônios mais ativos de cada camada
  for (let l = 0; l < model.config.n_layers; l++) {
    const acts = baseNeg.trace.layers[l].mlpAct[encNeg.ids.length - 1];
    const rankedN = acts.map((v, idx) => ({ idx, abs: Math.abs(v) })).sort((a, b) => b.abs - a.abs).slice(0, 4);
    for (const n of rankedN) {
      evalCandidate(`Neurônio L${l + 1}·H${n.idx}`, 'neuron', toggleAblatedNeuron(createEmptyIntervention(), l, n.idx));
    }
  }

  // 5. Sequência real de Backpropagation (10 passos) em uma CÓPIA em memória
  const bpModel = createPrismaModel(wData.config, tokenizer.vocabSize, baseWeights);
  const bpSteps = [];
  for (let step = 1; step <= 10; step++) {
    const r = bpModel.backwardStep(
      encNeg.ids,
      { intentTargetId: 0, lmTargetId: SPECIAL_IDS.EOS }, // força correção didática: Crítica -> Elogio
      'intent',
      0.06
    );
    const evalAfter = bpModel.forward(encNeg.ids, { temperature: 0.85, topK: 12, topP: 0.92, seed: 42 });
    bpSteps.push({
      step,
      lossBefore: roundDeep(r.lossBefore, 4),
      lossAfter: roundDeep(r.lossAfter, 4),
      gradNorm: roundDeep(r.gradNorm, 4),
      clipped: r.clipped,
      targetProb: roundDeep(evalAfter.probsIntent[0], 4),
      criticaProb: roundDeep(evalAfter.probsIntent[1], 4),
      topDeltas: r.weightDeltas.slice(0, 6).map((d) => ({
        key: d.key,
        index: d.index,
        before: roundDeep(d.before, 4),
        after: roundDeep(d.after, 4),
        grad: roundDeep(d.grad, 4),
        delta: roundDeep(d.delta, 4),
      })),
    });
  }

  // 6. Geração autorregressiva curta (+4 tokens) em "como faço deploy"
  const genPrompt = 'como faço deploy';
  const genEnc = tokenizer.encodeWithTrace(genPrompt, {
    addBos: true,
    addEos: false,
    maxSeqLen: model.config.maxSeqLen,
  });
  let currIds = [...genEnc.ids];
  const generationSteps = [];
  for (let g = 0; g < 4; g++) {
    if (currIds.length >= model.config.maxSeqLen) break;
    const fwd = model.forward(currIds, { temperature: 0.7, topK: 8, topP: 0.9, seed: 42 + g });
    const nextId = fwd.sampledTokenId;
    const nextTok = tokenizer.prettyToken(tokenizer.decodeToken(nextId));
    generationSteps.push({
      step: g + 1,
      nextId,
      nextToken: nextTok,
      prob: roundDeep(fwd.probsLM[nextId], 4),
      entropyLM: roundDeep(fwd.entropyLM, 3),
    });
    currIds.push(nextId);
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    meta: {
      modelName: wData.meta.modelName,
      paramTotal: wData.meta.paramCounts.total,
      vocabSize: tokenizer.vocabSize,
      numMerges: tokenizer.merges.length,
      config: wData.config,
      intentLabels: INTENT_LABELS,
      corpusTotal: wData.meta.corpus.total,
      corpusTrain: wData.meta.corpus.trainCount,
      corpusVal: wData.meta.corpus.valCount,
      valAccuracy: wData.meta.finalMetrics.valAccuracy,
      valPerplexity: wData.meta.finalMetrics.valPerplexity,
      trainLoss: wData.meta.finalMetrics.trainLoss,
      valLoss: wData.meta.finalMetrics.valLoss,
      epochs: wData.meta.epochs,
      gradCheck: {
        passed: wData.meta.gradientCertificate.passed,
        maxRelErr: wData.meta.gradientCertificate.maxRelErr,
        totalChecks: wData.meta.gradientCertificate.totalChecks,
        groupsChecked: wData.meta.gradientCertificate.groupsChecked,
        epsilon: wData.meta.gradientCertificate.epsilon,
      },
      lossHistory: wData.meta.lossHistory,
    },
    pca,
    presets,
    tempSweep,
    bestSurgery,
    backpropSteps: bpSteps,
    generation: {
      prompt: genPrompt,
      steps: generationSteps,
    },
  };

  assertFiniteTree(payload);

  const outPath = path.join(videoRoot, 'src/data/prisma_film_data.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);

  console.log('\n=== PRISMA Film — Dados Reais Exportados ===');
  console.log(`Arquivo          : ${outPath} (${kb} KB)`);
  console.log(`Parâmetros       : ${payload.meta.paramTotal} | V=${payload.meta.vocabSize} | merges=${payload.meta.numMerges}`);
  console.log(`Presets          : ${presets.map((p) => `${p.short}=${p.predictedIntent}(${(p.confidence * 100).toFixed(1)}%)`).join(', ')}`);
  console.log(`Melhor cirurgia  : ${bestSurgery.label} | maxIntentΔ=${(bestSurgery.maxIntentShift * 100).toFixed(2)}pp | ΔH_LM=${bestSurgery.entropyLMDelta}`);
  console.log(`Backprop (10x)   : loss ${bpSteps[0].lossBefore} -> ${bpSteps[bpSteps.length - 1].lossAfter}`);
  console.log(`Geração (+4)     : "${genPrompt}" -> ${generationSteps.map((s) => s.nextToken).join(' ')}`);
  console.log('Validação finita : ZERO NaN / undefined / Infinity\n');
}

main();
