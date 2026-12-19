/**
 * PRISMA — Motor Micro-Transformer Decoder-Only em Float64 puro.
 * Implementa forward() com trace completo, Logit Lens, intervenções causais,
 * e backward() analítico exato (verificado por diferenças finitas).
 */

import {
  buildPositionalEncoding,
  createRng,
  gelu,
  geluDeriv,
  layerNormVec,
  layerNormVecBackward,
  linearVec,
  randn,
  sampleDistribution,
  sampleFromProbs,
  shannonEntropy,
  softmax,
  toPlainArray,
  zeros,
} from './math.js';
import { countForwardFlops } from './flopCounter.js';
import { SPECIAL_IDS, countParameters } from './config.js';

/**
 * Inicializa todos os parâmetros do modelo com PRNG determinístico.
 */
export function initParams(config, vocabSize, seed = 42) {
  const rng = createRng(seed);
  const { d_model, n_layers, d_ff, n_classes } = config;

  const initMatrix = (rows, cols, scale) => {
    const arr = new Float64Array(rows * cols);
    for (let i = 0; i < arr.length; i++) arr[i] = randn(rng) * scale;
    return arr;
  };

  const ones = (n) => {
    const arr = new Float64Array(n);
    arr.fill(1);
    return arr;
  };

  const embedScale = 0.08;
  const attnScale = 1 / Math.sqrt(d_model);
  const mlpInScale = Math.sqrt(2 / (d_model + d_ff));
  const mlpOutScale = Math.sqrt(2 / (d_ff + d_model)) / Math.sqrt(2 * n_layers);
  const intentScale = 1 / Math.sqrt(d_model);

  const params = {
    E: initMatrix(vocabSize, d_model, embedScale),
    layers: [],
    lnFinalGamma: ones(d_model),
    lnFinalBeta: zeros(d_model),
    bLm: zeros(vocabSize),
    WIntent: initMatrix(d_model, n_classes, intentScale),
    bIntent: zeros(n_classes),
  };

  for (let l = 0; l < n_layers; l++) {
    params.layers.push({
      ln1Gamma: ones(d_model),
      ln1Beta: zeros(d_model),
      W_Q: initMatrix(d_model, d_model, attnScale),
      W_K: initMatrix(d_model, d_model, attnScale),
      W_V: initMatrix(d_model, d_model, attnScale),
      W_O: initMatrix(d_model, d_model, attnScale / Math.sqrt(2 * n_layers)),
      ln2Gamma: ones(d_model),
      ln2Beta: zeros(d_model),
      W1: initMatrix(d_model, d_ff, mlpInScale),
      b1: zeros(d_ff),
      W2: initMatrix(d_ff, d_model, mlpOutScale),
      b2: zeros(d_model),
    });
  }

  return params;
}

/**
 * Cria estrutura espelho de gradientes zerada.
 */
export function zeroGrads(params) {
  return {
    E: zeros(params.E.length),
    layers: params.layers.map((L) => ({
      ln1Gamma: zeros(L.ln1Gamma.length),
      ln1Beta: zeros(L.ln1Beta.length),
      W_Q: zeros(L.W_Q.length),
      W_K: zeros(L.W_K.length),
      W_V: zeros(L.W_V.length),
      W_O: zeros(L.W_O.length),
      ln2Gamma: zeros(L.ln2Gamma.length),
      ln2Beta: zeros(L.ln2Beta.length),
      W1: zeros(L.W1.length),
      b1: zeros(L.b1.length),
      W2: zeros(L.W2.length),
      b2: zeros(L.b2.length),
    })),
    lnFinalGamma: zeros(params.lnFinalGamma.length),
    lnFinalBeta: zeros(params.lnFinalBeta.length),
    bLm: zeros(params.bLm.length),
    WIntent: zeros(params.WIntent.length),
    bIntent: zeros(params.bIntent.length),
  };
}

/**
 * Clona profundamente os parâmetros do modelo.
 */
export function cloneParams(params) {
  return {
    E: new Float64Array(params.E),
    layers: params.layers.map((L) => ({
      ln1Gamma: new Float64Array(L.ln1Gamma),
      ln1Beta: new Float64Array(L.ln1Beta),
      W_Q: new Float64Array(L.W_Q),
      W_K: new Float64Array(L.W_K),
      W_V: new Float64Array(L.W_V),
      W_O: new Float64Array(L.W_O),
      ln2Gamma: new Float64Array(L.ln2Gamma),
      ln2Beta: new Float64Array(L.ln2Beta),
      W1: new Float64Array(L.W1),
      b1: new Float64Array(L.b1),
      W2: new Float64Array(L.W2),
      b2: new Float64Array(L.b2),
    })),
    lnFinalGamma: new Float64Array(params.lnFinalGamma),
    lnFinalBeta: new Float64Array(params.lnFinalBeta),
    bLm: new Float64Array(params.bLm),
    WIntent: new Float64Array(params.WIntent),
    bIntent: new Float64Array(params.bIntent),
  };
}

/**
 * Serializa parâmetros para JSON compacto (precisão configurável para menor payload).
 */
export function serializeParams(params, decimals = 6) {
  const round = (arr) => {
    const out = new Array(arr.length);
    const f = 10 ** decimals;
    for (let i = 0; i < arr.length; i++) out[i] = Math.round(arr[i] * f) / f;
    return out;
  };
  return {
    E: round(params.E),
    layers: params.layers.map((L) => ({
      ln1Gamma: round(L.ln1Gamma),
      ln1Beta: round(L.ln1Beta),
      W_Q: round(L.W_Q),
      W_K: round(L.W_K),
      W_V: round(L.W_V),
      W_O: round(L.W_O),
      ln2Gamma: round(L.ln2Gamma),
      ln2Beta: round(L.ln2Beta),
      W1: round(L.W1),
      b1: round(L.b1),
      W2: round(L.W2),
      b2: round(L.b2),
    })),
    lnFinalGamma: round(params.lnFinalGamma),
    lnFinalBeta: round(params.lnFinalBeta),
    bLm: round(params.bLm),
    WIntent: round(params.WIntent),
    bIntent: round(params.bIntent),
  };
}

/**
 * Desserializa parâmetros JSON para Float64Array.
 */
export function deserializeParams(raw) {
  return {
    E: Float64Array.from(raw.E),
    layers: raw.layers.map((L) => ({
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
    lnFinalGamma: Float64Array.from(raw.lnFinalGamma),
    lnFinalBeta: Float64Array.from(raw.lnFinalBeta),
    bLm: Float64Array.from(raw.bLm),
    WIntent: Float64Array.from(raw.WIntent),
    bIntent: Float64Array.from(raw.bIntent),
  };
}

/**
 * Itera sobre todos os pares (nome, arrayParam, arrayGrad) para otimizador e clipping.
 */
export function forEachParamGroup(params, grads, fn) {
  fn('E', params.E, grads ? grads.E : null, true);
  params.layers.forEach((L, idx) => {
    const gL = grads ? grads.layers[idx] : null;
    fn(`L${idx}.ln1Gamma`, L.ln1Gamma, gL ? gL.ln1Gamma : null, false);
    fn(`L${idx}.ln1Beta`, L.ln1Beta, gL ? gL.ln1Beta : null, false);
    fn(`L${idx}.W_Q`, L.W_Q, gL ? gL.W_Q : null, true);
    fn(`L${idx}.W_K`, L.W_K, gL ? gL.W_K : null, true);
    fn(`L${idx}.W_V`, L.W_V, gL ? gL.W_V : null, true);
    fn(`L${idx}.W_O`, L.W_O, gL ? gL.W_O : null, true);
    fn(`L${idx}.ln2Gamma`, L.ln2Gamma, gL ? gL.ln2Gamma : null, false);
    fn(`L${idx}.ln2Beta`, L.ln2Beta, gL ? gL.ln2Beta : null, false);
    fn(`L${idx}.W1`, L.W1, gL ? gL.W1 : null, true);
    fn(`L${idx}.b1`, L.b1, gL ? gL.b1 : null, false);
    fn(`L${idx}.W2`, L.W2, gL ? gL.W2 : null, true);
    fn(`L${idx}.b2`, L.b2, gL ? gL.b2 : null, false);
  });
  fn('lnFinalGamma', params.lnFinalGamma, grads ? grads.lnFinalGamma : null, false);
  fn('lnFinalBeta', params.lnFinalBeta, grads ? grads.lnFinalBeta : null, false);
  fn('bLm', params.bLm, grads ? grads.bLm : null, false);
  fn('WIntent', params.WIntent, grads ? grads.WIntent : null, true);
  fn('bIntent', params.bIntent, grads ? grads.bIntent : null, false);
}

/**
 * Resolve um array de parâmetros a partir do nome textual ("E", "L0.W_Q", etc.).
 */
export function getParamArrayByKey(params, key) {
  if (key.startsWith('L')) {
    const dotIdx = key.indexOf('.');
    const layerIdx = Number(key.slice(1, dotIdx));
    const field = key.slice(dotIdx + 1);
    return params.layers[layerIdx]?.[field] ?? null;
  }
  return params[key] ?? null;
}

/**
 * Aplica patches de intervenção causal a uma cópia dos parâmetros.
 */
function applyWeightPatches(baseParams, patches) {
  if (!patches || patches.length === 0) return baseParams;
  const p = cloneParams(baseParams);
  for (const patch of patches) {
    const arr = getParamArrayByKey(p, patch.key);
    if (arr && patch.index >= 0 && patch.index < arr.length) {
      arr[patch.index] = patch.value;
    }
  }
  return p;
}

/**
 * Calcula projeção LM Head com weight tying: logits[v] = dot(h, E[v]) + bLm[v].
 */
function projectLmHead(h, params, vocabSize, d_model) {
  const logits = new Float64Array(vocabSize);
  const E = params.E;
  const bLm = params.bLm;
  for (let v = 0; v < vocabSize; v++) {
    const rowOff = v * d_model;
    let s = bLm[v];
    for (let d = 0; d < d_model; d++) {
      s += h[d] * E[rowOff + d];
    }
    logits[v] = s;
  }
  return logits;
}

/**
 * Calcula norma global L2 dos gradientes.
 */
export function computeGradNorm(grads, params) {
  let sq = 0;
  forEachParamGroup(params, grads, (_k, _p, g) => {
    for (let i = 0; i < g.length; i++) sq += g[i] * g[i];
  });
  return Math.sqrt(sq);
}

/**
 * Recorta gradientes pela norma global L2.
 */
export function clipGradNorm(grads, params, maxNorm = 1.0) {
  const norm = computeGradNorm(grads, params);
  if (norm > maxNorm && norm > 0) {
    const scale = maxNorm / norm;
    forEachParamGroup(params, grads, (_k, _p, g) => {
      for (let i = 0; i < g.length; i++) g[i] *= scale;
    });
  }
  return norm;
}

/**
 * Otimizador AdamW determinístico em Float64.
 */
export function createAdamW(params, { lr = 0.015, beta1 = 0.9, beta2 = 0.98, eps = 1e-8, weightDecay = 0.01 } = {}) {
  const m = zeroGrads(params);
  const v = zeroGrads(params);
  let t = 0;

  return {
    step(currentParams, grads, overrideLr = null) {
      t += 1;
      const stepLr = overrideLr ?? lr;
      const b1c = 1 - beta1 ** t;
      const b2c = 1 - beta2 ** t;

      forEachParamGroup(currentParams, grads, (key, pArr, gArr, decay) => {
        const mArr = getParamArrayByKey(m, key);
        const vArr = getParamArrayByKey(v, key);
        for (let i = 0; i < pArr.length; i++) {
          const g = gArr[i];
          if (decay && weightDecay > 0) {
            pArr[i] -= stepLr * weightDecay * pArr[i];
          }
          mArr[i] = beta1 * mArr[i] + (1 - beta1) * g;
          vArr[i] = beta2 * vArr[i] + (1 - beta2) * g * g;
          const mHat = mArr[i] / b1c;
          const vHat = vArr[i] / b2c;
          pArr[i] -= (stepLr * mHat) / (Math.sqrt(vHat) + eps);
        }
      });
    },
    getStep() {
      return t;
    },
  };
}

/**
 * Cria a instância do Micro-Transformer PRISMA.
 */
export function createPrismaModel(config, vocabSize, initialParams = null) {
  const { d_model, n_layers, n_heads, d_head, d_ff, n_classes, pe_base, ln_eps, maxSeqLen } = config;
  const peTable = buildPositionalEncoding(maxSeqLen, d_model, pe_base);
  const invSqrtDHead = 1 / Math.sqrt(d_head);
  let params = initialParams ? cloneParams(initialParams) : initParams(config, vocabSize, config.seed);
  const paramCounts = countParameters(config, vocabSize);

  /**
   * Forward interno que retorna cache numérico completo (Float64Array) para backward exato.
   */
  function forwardInternal(tokenIds, activeParams, interventions = null) {
    const T = Math.min(tokenIds.length, maxSeqLen);
    const ids = tokenIds.slice(0, T);
    const mutedHeads = interventions?.mutedHeads ? new Set(interventions.mutedHeads) : null;
    const ablatedNeurons = interventions?.ablatedNeurons ? new Set(interventions.ablatedNeurons) : null;

    const embeddings = [];
    const positionalEncodings = [];
    const h0 = [];

    for (let t = 0; t < T; t++) {
      const id = ids[t] >= 0 && ids[t] < vocabSize ? ids[t] : SPECIAL_IDS.UNK;
      const emb = new Float64Array(d_model);
      const off = id * d_model;
      for (let d = 0; d < d_model; d++) emb[d] = activeParams.E[off + d];
      const pe = peTable[t];
      const h = new Float64Array(d_model);
      for (let d = 0; d < d_model; d++) h[d] = emb[d] + pe[d];
      embeddings.push(emb);
      positionalEncodings.push(pe);
      h0.push(h);
    }

    let x = h0;
    const layerCaches = [];

    for (let l = 0; l < n_layers; l++) {
      const L = activeParams.layers[l];
      const xIn = x;

      // LN1
      const ln1 = xIn.map((vec) => layerNormVec(vec, L.ln1Gamma, L.ln1Beta, ln_eps));
      const ln1Out = ln1.map((r) => r.out);

      // Q, K, V projections
      const Q = ln1Out.map((vec) => linearVec(vec, L.W_Q, d_model, d_model));
      const K = ln1Out.map((vec) => linearVec(vec, L.W_K, d_model, d_model));
      const V = ln1Out.map((vec) => linearVec(vec, L.W_V, d_model, d_model));

      // Multi-head Causal Self-Attention
      const scoresRaw = [];
      const scoresScaled = [];
      const scoresMasked = [];
      const attnWeights = [];
      const headsOut = [];

      for (let h = 0; h < n_heads; h++) {
        const hStart = h * d_head;
        const isMuted = mutedHeads ? mutedHeads.has(`${l}:${h}`) : false;

        const sRawH = [];
        const sScaledH = [];
        const sMaskedH = [];
        const aWeightsH = [];
        const zH = [];

        for (let i = 0; i < T; i++) {
          const rowRaw = new Float64Array(T);
          const rowScaled = new Float64Array(T);
          const rowMasked = new Float64Array(T);

          for (let j = 0; j < T; j++) {
            let dotVal = 0;
            for (let k = 0; k < d_head; k++) {
              dotVal += Q[i][hStart + k] * K[j][hStart + k];
            }
            rowRaw[j] = dotVal;
            const scaled = dotVal * invSqrtDHead;
            rowScaled[j] = scaled;
            rowMasked[j] = j <= i ? scaled : -Infinity;
          }

          const probsRow = softmax(rowMasked, 1.0);
          const outVec = new Float64Array(d_head);
          if (!isMuted) {
            for (let j = 0; j <= i; j++) {
              const a = probsRow[j];
              for (let k = 0; k < d_head; k++) {
                outVec[k] += a * V[j][hStart + k];
              }
            }
          }

          sRawH.push(rowRaw);
          sScaledH.push(rowScaled);
          sMaskedH.push(rowMasked);
          aWeightsH.push(probsRow);
          zH.push(outVec);
        }

        scoresRaw.push(sRawH);
        scoresScaled.push(sScaledH);
        scoresMasked.push(sMaskedH);
        attnWeights.push(aWeightsH);
        headsOut.push(zH);
      }

      // Concatenar cabeças e projetar por W_O
      const concat = [];
      const projOut = [];
      const residualAfterAttn = [];
      for (let t = 0; t < T; t++) {
        const cVec = new Float64Array(d_model);
        for (let h = 0; h < n_heads; h++) {
          const off = h * d_head;
          for (let k = 0; k < d_head; k++) {
            cVec[off + k] = headsOut[h][t][k];
          }
        }
        const pVec = linearVec(cVec, L.W_O, d_model, d_model);
        const midVec = new Float64Array(d_model);
        for (let d = 0; d < d_model; d++) midVec[d] = xIn[t][d] + pVec[d];
        concat.push(cVec);
        projOut.push(pVec);
        residualAfterAttn.push(midVec);
      }

      // LN2
      const ln2 = residualAfterAttn.map((vec) => layerNormVec(vec, L.ln2Gamma, L.ln2Beta, ln_eps));
      const ln2Out = ln2.map((r) => r.out);

      // MLP: Linear1 -> GELU -> Linear2
      const mlpPreAct = [];
      const mlpAct = [];
      const mlpOut = [];
      const residualAfterMlp = [];
      const ablatedMask = [];

      for (let t = 0; t < T; t++) {
        const pre = linearVec(ln2Out[t], L.W1, d_model, d_ff, L.b1);
        const act = new Float64Array(d_ff);
        const maskRow = new Uint8Array(d_ff);
        for (let j = 0; j < d_ff; j++) {
          const isAbl = ablatedNeurons ? ablatedNeurons.has(`${l}:${j}`) : false;
          maskRow[j] = isAbl ? 1 : 0;
          act[j] = isAbl ? 0 : gelu(pre[j]);
        }
        const out = linearVec(act, L.W2, d_ff, d_model, L.b2);
        const xOut = new Float64Array(d_model);
        for (let d = 0; d < d_model; d++) xOut[d] = residualAfterAttn[t][d] + out[d];

        mlpPreAct.push(pre);
        mlpAct.push(act);
        mlpOut.push(out);
        residualAfterMlp.push(xOut);
        ablatedMask.push(maskRow);
      }

      layerCaches.push({
        xIn,
        ln1,
        ln1Out,
        Q,
        K,
        V,
        scoresRaw,
        scoresScaled,
        scoresMasked,
        attnWeights,
        headsOut,
        concat,
        projOut,
        residualAfterAttn,
        ln2,
        ln2Out,
        mlpPreAct,
        mlpAct,
        mlpOut,
        residualAfterMlp,
        ablatedMask,
      });

      x = residualAfterMlp;
    }

    // Final LayerNorm em todas as posições
    const lnFinal = x.map((vec) => layerNormVec(vec, activeParams.lnFinalGamma, activeParams.lnFinalBeta, ln_eps));
    const lnFinalOut = lnFinal.map((r) => r.out);

    // LM logits em todas as posições (para treino autorregressivo)
    const lmLogitsAll = lnFinalOut.map((h) => projectLmHead(h, activeParams, vocabSize, d_model));

    // Intent logits a partir do último token real
    const lastPos = T - 1;
    const intentLogits = linearVec(lnFinalOut[lastPos], activeParams.WIntent, d_model, n_classes, activeParams.bIntent);

    return {
      ids,
      T,
      embeddings,
      positionalEncodings,
      h0,
      layerCaches,
      lnFinal,
      lnFinalOut,
      lmLogitsAll,
      intentLogits,
      mutedHeads,
      ablatedNeurons,
    };
  }

  /**
   * Backward analítico exato dada a perda LM (mascarando posições ignoradas) e/ou Intent.
   */
  function backwardFromCache(cache, activeParams, grads, { lmTargets = null, intentTarget = null, intentWeight = 0.5, mode = 'both' }) {
    const T = cache.T;
    const dLnFinalOut = Array.from({ length: T }, () => new Float64Array(d_model));
    let lossLM = 0;
    let lossIntent = 0;
    let lmCount = 0;

    // 1. Cabeça LM (cross-entropy + weight tying com E)
    if ((mode === 'lm' || mode === 'both') && lmTargets) {
      for (let t = 0; t < T; t++) {
        const tgt = lmTargets[t];
        if (tgt === null || tgt === undefined || tgt === SPECIAL_IDS.PAD || tgt < 0) continue;
        lmCount += 1;
      }

      if (lmCount > 0) {
        const invCount = 1 / lmCount;
        for (let t = 0; t < T; t++) {
          const tgt = lmTargets[t];
          if (tgt === null || tgt === undefined || tgt === SPECIAL_IDS.PAD || tgt < 0) continue;

          const probs = softmax(cache.lmLogitsAll[t], 1.0);
          lossLM += -Math.log(Math.max(1e-12, probs[tgt])) * invCount;

          const h = cache.lnFinalOut[t];
          const dH = dLnFinalOut[t];

          for (let v = 0; v < vocabSize; v++) {
            const dz = (probs[v] - (v === tgt ? 1 : 0)) * invCount;
            grads.bLm[v] += dz;
            const rowOff = v * d_model;
            for (let d = 0; d < d_model; d++) {
              dH[d] += dz * activeParams.E[rowOff + d];
              grads.E[rowOff + d] += dz * h[d];
            }
          }
        }
      }
    }

    // 2. Cabeça Intent (cross-entropy no último token real)
    if ((mode === 'intent' || mode === 'both') && intentTarget !== null && intentTarget !== undefined && intentTarget >= 0) {
      const lastPos = T - 1;
      const probs = softmax(cache.intentLogits, 1.0);
      lossIntent = -Math.log(Math.max(1e-12, probs[intentTarget]));
      const scale = mode === 'intent' ? 1.0 : intentWeight;

      const h = cache.lnFinalOut[lastPos];
      const dH = dLnFinalOut[lastPos];

      for (let c = 0; c < n_classes; c++) {
        const dz = (probs[c] - (c === intentTarget ? 1 : 0)) * scale;
        grads.bIntent[c] += dz;
        for (let d = 0; d < d_model; d++) {
          dH[d] += dz * activeParams.WIntent[d * n_classes + c];
          grads.WIntent[d * n_classes + c] += h[d] * dz;
        }
      }
    }

    // 3. Backward da LN_final
    let dX = [];
    for (let t = 0; t < T; t++) {
      const ln = cache.lnFinal[t];
      dX.push(
        layerNormVecBackward(
          dLnFinalOut[t],
          ln.xHat,
          activeParams.lnFinalGamma,
          ln.invStd,
          grads.lnFinalGamma,
          grads.lnFinalBeta
        )
      );
    }

    // Salva snapshot resumido de gradientes por estágio para visualização do Fluxo Reverso
    const gradSnapshots = {
      lnFinalNorm: dX.map((v) => Math.sqrt(v.reduce((s, a) => s + a * a, 0))),
      layers: new Array(n_layers),
    };

    // 4. Backward através das camadas Transformer em ordem reversa
    for (let l = n_layers - 1; l >= 0; l--) {
      const L = activeParams.layers[l];
      const gL = grads.layers[l];
      const C = cache.layerCaches[l];

      // dX é dL/d(residualAfterMlp)
      const dResAfterAttn = dX.map((v) => new Float64Array(v));
      const dLn2Out = Array.from({ length: T }, () => new Float64Array(d_model));
      const dMlpOutNorm = new Array(T);
      const dMlpActLast = new Float64Array(d_ff);

      for (let t = 0; t < T; t++) {
        const dOut = dX[t];
        dMlpOutNorm[t] = Math.sqrt(dOut.reduce((s, a) => s + a * a, 0));

        // Linear2: act (d_ff) × W2 (d_ff × d_model) + b2
        const dAct = new Float64Array(d_ff);
        for (let d = 0; d < d_model; d++) {
          gL.b2[d] += dOut[d];
        }
        for (let j = 0; j < d_ff; j++) {
          let acc = 0;
          const rowOff = j * d_model;
          const actVal = C.mlpAct[t][j];
          for (let d = 0; d < d_model; d++) {
            const doutd = dOut[d];
            acc += doutd * L.W2[rowOff + d];
            gL.W2[rowOff + d] += actVal * doutd;
          }
          dAct[j] = acc;
        }

        // GELU backward (respeitando neurônios ablados)
        const dPre = new Float64Array(d_ff);
        for (let j = 0; j < d_ff; j++) {
          if (C.ablatedMask[t][j]) {
            dPre[j] = 0;
          } else {
            dPre[j] = dAct[j] * geluDeriv(C.mlpPreAct[t][j]);
          }
          if (t === T - 1) dMlpActLast[j] = dAct[j];
        }

        // Linear1: ln2Out (d_model) × W1 (d_model × d_ff) + b1
        const x2 = C.ln2Out[t];
        for (let j = 0; j < d_ff; j++) gL.b1[j] += dPre[j];
        for (let d = 0; d < d_model; d++) {
          let acc = 0;
          const rowOff = d * d_ff;
          const xd = x2[d];
          for (let j = 0; j < d_ff; j++) {
            const dp = dPre[j];
            acc += dp * L.W1[rowOff + j];
            gL.W1[rowOff + j] += xd * dp;
          }
          dLn2Out[t][d] = acc;
        }

        // LN2 backward -> soma no caminho residual dResAfterAttn
        const dFromLn2 = layerNormVecBackward(
          dLn2Out[t],
          C.ln2[t].xHat,
          L.ln2Gamma,
          C.ln2[t].invStd,
          gL.ln2Gamma,
          gL.ln2Beta
        );
        for (let d = 0; d < d_model; d++) dResAfterAttn[t][d] += dFromLn2[d];
      }

      // Backward da Projeção de Atenção W_O e concat
      const dConcat = Array.from({ length: T }, () => new Float64Array(d_model));
      for (let t = 0; t < T; t++) {
        const dProj = dResAfterAttn[t];
        const cVec = C.concat[t];
        for (let r = 0; r < d_model; r++) {
          let acc = 0;
          const rowOff = r * d_model;
          const cr = cVec[r];
          for (let c = 0; c < d_model; c++) {
            acc += dProj[c] * L.W_O[rowOff + c];
            gL.W_O[rowOff + c] += cr * dProj[c];
          }
          dConcat[t][r] = acc;
        }
      }

      // Backward da Multi-Head Causal Self-Attention
      const dQ = Array.from({ length: T }, () => new Float64Array(d_model));
      const dK = Array.from({ length: T }, () => new Float64Array(d_model));
      const dV = Array.from({ length: T }, () => new Float64Array(d_model));
      const headGradNorms = [];

      for (let h = 0; h < n_heads; h++) {
        const hStart = h * d_head;
        const isMuted = cache.mutedHeads ? cache.mutedHeads.has(`${l}:${h}`) : false;
        let hNormSq = 0;

        if (!isMuted) {
          for (let i = 0; i < T; i++) {
            const aRow = C.attnWeights[h][i];
            const dA = new Float64Array(i + 1);

            for (let j = 0; j <= i; j++) {
              const a = aRow[j];
              let dotDA = 0;
              for (let k = 0; k < d_head; k++) {
                const dz = dConcat[i][hStart + k];
                dotDA += dz * C.V[j][hStart + k];
                dV[j][hStart + k] += a * dz;
                hNormSq += dz * dz;
              }
              dA[j] = dotDA;
            }

            // Softmax Jacobian backward sobre [0..i]
            let sumADa = 0;
            for (let j = 0; j <= i; j++) sumADa += aRow[j] * dA[j];

            for (let j = 0; j <= i; j++) {
              const dScore = aRow[j] * (dA[j] - sumADa) * invSqrtDHead;
              for (let k = 0; k < d_head; k++) {
                dQ[i][hStart + k] += dScore * C.K[j][hStart + k];
                dK[j][hStart + k] += dScore * C.Q[i][hStart + k];
              }
            }
          }
        }
        headGradNorms.push(Math.sqrt(hNormSq));
      }

      // Backward de W_Q, W_K, W_V e LN1
      const dXIn = dResAfterAttn.map((v) => new Float64Array(v));
      const dAttnInNorm = new Array(T);

      for (let t = 0; t < T; t++) {
        const x1 = C.ln1Out[t];
        const dLn1 = new Float64Array(d_model);

        for (let r = 0; r < d_model; r++) {
          let acc = 0;
          const rowOff = r * d_model;
          const xr = x1[r];
          for (let c = 0; c < d_model; c++) {
            const dq = dQ[t][c];
            const dk = dK[t][c];
            const dv = dV[t][c];
            acc += dq * L.W_Q[rowOff + c] + dk * L.W_K[rowOff + c] + dv * L.W_V[rowOff + c];
            gL.W_Q[rowOff + c] += xr * dq;
            gL.W_K[rowOff + c] += xr * dk;
            gL.W_V[rowOff + c] += xr * dv;
          }
          dLn1[r] = acc;
        }

        const dFromLn1 = layerNormVecBackward(
          dLn1,
          C.ln1[t].xHat,
          L.ln1Gamma,
          C.ln1[t].invStd,
          gL.ln1Gamma,
          gL.ln1Beta
        );
        dAttnInNorm[t] = Math.sqrt(dFromLn1.reduce((s, a) => s + a * a, 0));
        for (let d = 0; d < d_model; d++) dXIn[t][d] += dFromLn1[d];
      }

      gradSnapshots.layers[l] = {
        mlpOutNorm: dMlpOutNorm,
        attnInNorm: dAttnInNorm,
        headGradNorms,
        dMlpActLast: toPlainArray(dMlpActLast),
        layerInNorm: dXIn.map((v) => Math.sqrt(v.reduce((s, a) => s + a * a, 0))),
      };

      dX = dXIn;
    }

    // 5. Backward para a matriz de Embeddings E (PE é fixa)
    for (let t = 0; t < T; t++) {
      const id = cache.ids[t] >= 0 && cache.ids[t] < vocabSize ? cache.ids[t] : SPECIAL_IDS.UNK;
      const off = id * d_model;
      for (let d = 0; d < d_model; d++) {
        grads.E[off + d] += dX[t][d];
      }
    }

    const totalLoss =
      mode === 'lm'
        ? lossLM
        : mode === 'intent'
          ? lossIntent
          : lossLM + intentWeight * lossIntent;

    return {
      totalLoss,
      lossLM,
      lossIntent,
      lmCount,
      gradSnapshots,
    };
  }

  /**
   * Calcula Logit Lens projetando estados intermediários (h0, h1, h2...) via LN_f e W_lm.
   */
  function computeLogitLens(cache, activeParams, topK = 5) {
    const lastPos = cache.T - 1;
    const stages = [
      { key: 'embed', label: 'h₀ · Embedding + PE', vec: cache.h0[lastPos] },
    ];
    for (let l = 0; l < n_layers; l++) {
      stages.push({
        key: `layer${l + 1}`,
        label: `h${l + 1} · Pós Camada ${l + 1}`,
        vec: cache.layerCaches[l].residualAfterMlp[lastPos],
      });
    }

    const result = {};
    for (const st of stages) {
      const normed = layerNormVec(st.vec, activeParams.lnFinalGamma, activeParams.lnFinalBeta, ln_eps).out;
      const logits = projectLmHead(normed, activeParams, vocabSize, d_model);
      const probs = softmax(logits, 1.0);
      const entropy = shannonEntropy(probs);
      const top = Array.from({ length: vocabSize }, (_, id) => ({
        id,
        logit: logits[id],
        prob: probs[id],
      }))
        .sort((a, b) => b.prob - a.prob)
        .slice(0, topK);

      result[st.key] = {
        label: st.label,
        vector: toPlainArray(st.vec),
        normedVector: toPlainArray(normed),
        entropy,
        top,
      };
    }
    return result;
  }

  /**
   * API pública principal: executa forward completo e retorna trace inspecionável.
   */
  function forward(tokenIds, options = {}) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const {
      temperature = 1.0,
      topK = 40,
      topP = 1.0,
      seed = 42,
      interventions = null,
    } = options;

    const activeParams = interventions?.weightPatches?.length
      ? applyWeightPatches(params, interventions.weightPatches)
      : params;

    const cache = forwardInternal(tokenIds, activeParams, interventions);
    const lastPos = cache.T - 1;
    const logitsLM = cache.lmLogitsAll[lastPos];
    const sampling = sampleDistribution(logitsLM, { temperature, topK, topP });

    const rng = createRng(seed + cache.T * 997);
    const sampledTokenId = sampleFromProbs(sampling.probs, rng);

    const probsIntent = softmax(cache.intentLogits, 1.0);
    const entropyLM = shannonEntropy(sampling.probs);
    const entropyLMBase = shannonEntropy(sampling.baseProbs);
    const entropyIntent = shannonEntropy(probsIntent);
    const logitLens = computeLogitLens(cache, activeParams, 5);
    const flops = countForwardFlops(config, vocabSize, cache.T);

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const durationMs = Math.max(0.01, t1 - t0);

    const trace = {
      tokenIds: cache.ids,
      seqLen: cache.T,
      embeddings: cache.embeddings.map(toPlainArray),
      positionalEncodings: cache.positionalEncodings.map(toPlainArray),
      h0: cache.h0.map(toPlainArray),
      layers: cache.layerCaches.map((C, l) => ({
        index: l,
        xIn: C.xIn.map(toPlainArray),
        ln1: C.ln1.map((r) => ({
          mean: r.mean,
          variance: r.variance,
          std: r.std,
          xHat: toPlainArray(r.xHat),
          out: toPlainArray(r.out),
          gamma: toPlainArray(activeParams.layers[l].ln1Gamma),
          beta: toPlainArray(activeParams.layers[l].ln1Beta),
        })),
        Q: C.Q.map(toPlainArray),
        K: C.K.map(toPlainArray),
        V: C.V.map(toPlainArray),
        scoresRaw: C.scoresRaw.map((h) => h.map(toPlainArray)),
        scoresScaled: C.scoresScaled.map((h) => h.map(toPlainArray)),
        scoresMasked: C.scoresMasked.map((h) => h.map((row) => Array.from(row))),
        attnWeights: C.attnWeights.map((h) => h.map(toPlainArray)),
        headsOut: C.headsOut.map((h) => h.map(toPlainArray)),
        concat: C.concat.map(toPlainArray),
        projOut: C.projOut.map(toPlainArray),
        residualAfterAttn: C.residualAfterAttn.map(toPlainArray),
        ln2: C.ln2.map((r) => ({
          mean: r.mean,
          variance: r.variance,
          std: r.std,
          xHat: toPlainArray(r.xHat),
          out: toPlainArray(r.out),
          gamma: toPlainArray(activeParams.layers[l].ln2Gamma),
          beta: toPlainArray(activeParams.layers[l].ln2Beta),
        })),
        mlpPreAct: C.mlpPreAct.map(toPlainArray),
        mlpAct: C.mlpAct.map(toPlainArray),
        mlpOut: C.mlpOut.map(toPlainArray),
        residualAfterMlp: C.residualAfterMlp.map(toPlainArray),
        ablatedMask: C.ablatedMask.map((r) => Array.from(r)),
      })),
      lnFinal: cache.lnFinal.map((r) => ({
        mean: r.mean,
        variance: r.variance,
        std: r.std,
        xHat: toPlainArray(r.xHat),
        out: toPlainArray(r.out),
        gamma: toPlainArray(activeParams.lnFinalGamma),
        beta: toPlainArray(activeParams.lnFinalBeta),
      })),
      logitLens,
      sampling: {
        baseProbs: toPlainArray(sampling.baseProbs),
        kept: Array.from(sampling.kept),
        keptByTopK: Array.from(sampling.keptByTopK),
        keptByTopP: Array.from(sampling.keptByTopP),
        cutoffRank: sampling.cutoffRank,
        ranked: sampling.ranked,
        temperature,
        topK,
        topP,
      },
      // Pesos usados nesta execução (úteis para hover termo a termo Q/K/V e MLP)
      activeWeightsMeta: {
        mutedHeads: interventions?.mutedHeads ? Array.from(interventions.mutedHeads) : [],
        ablatedNeurons: interventions?.ablatedNeurons ? Array.from(interventions.ablatedNeurons) : [],
        patchCount: interventions?.weightPatches?.length ?? 0,
      },
    };

    return {
      logitsLM: toPlainArray(logitsLM),
      probsLM: toPlainArray(sampling.probs),
      baseProbsLM: toPlainArray(sampling.baseProbs),
      sampledTokenId,
      logitsIntent: toPlainArray(cache.intentLogits),
      probsIntent: toPlainArray(probsIntent),
      entropyLM,
      entropyLMBase,
      entropyIntent,
      maxEntropyLM: Math.log2(vocabSize),
      maxEntropyIntent: Math.log2(n_classes),
      flops,
      durationMs,
      trace,
    };
  }

  /**
   * Calcula loss e gradientes sem alterar os pesos (usado em scripts/train.js e verify_grad.js).
   */
  function computeLossAndGrads(tokenIds, { lmTargets = null, intentTarget = null, intentWeight = 0.5, mode = 'both', customParams = null, interventions = null }) {
    const activeParams = customParams || params;
    const grads = zeroGrads(activeParams);
    const cache = forwardInternal(tokenIds, activeParams, interventions);
    const res = backwardFromCache(cache, activeParams, grads, { lmTargets, intentTarget, intentWeight, mode });
    return { ...res, grads };
  }

  /**
   * Executa um passo real de backpropagation + SGD com clipping e atualiza os pesos in-place.
   */
  function backwardStep(tokenIds, target, mode = 'intent', learningRate = 0.05, options = {}) {
    const lmTargets =
      mode === 'lm' || mode === 'both'
        ? tokenIds.map((_, idx) => (idx === tokenIds.length - 1 ? target.lmTargetId : null))
        : null;
    const intentTarget = mode === 'intent' || mode === 'both' ? target.intentTargetId : null;

    const beforeRes = computeLossAndGrads(tokenIds, {
      lmTargets,
      intentTarget,
      intentWeight: config.intentLossWeight,
      mode,
      interventions: options.interventions || null,
    });

    const gradNormRaw = computeGradNorm(beforeRes.grads, params);
    const maxNorm = options.maxNorm ?? 2.0;
    clipGradNorm(beforeRes.grads, params, maxNorm);

    // Aplica SGD e registra os maiores deltas de peso para exibição transparente
    const topDeltas = [];
    forEachParamGroup(params, beforeRes.grads, (key, pArr, gArr) => {
      for (let i = 0; i < pArr.length; i++) {
        const g = gArr[i];
        if (Math.abs(g) < 1e-12) continue;
        const delta = -learningRate * g;
        const oldVal = pArr[i];
        pArr[i] = oldVal + delta;
        topDeltas.push({
          key,
          index: i,
          before: oldVal,
          after: pArr[i],
          grad: g,
          delta,
          absDelta: Math.abs(delta),
        });
      }
    });
    topDeltas.sort((a, b) => b.absDelta - a.absDelta);

    // Avalia perda depois do passo
    const afterCache = forwardInternal(tokenIds, params, options.interventions || null);
    let lossAfterLM = 0;
    let lossAfterIntent = 0;
    if ((mode === 'lm' || mode === 'both') && target.lmTargetId !== undefined && target.lmTargetId !== null) {
      const pAfter = softmax(afterCache.lmLogitsAll[afterCache.T - 1], 1.0);
      lossAfterLM = -Math.log(Math.max(1e-12, pAfter[target.lmTargetId]));
    }
    if ((mode === 'intent' || mode === 'both') && intentTarget !== null) {
      const pAfterI = softmax(afterCache.intentLogits, 1.0);
      lossAfterIntent = -Math.log(Math.max(1e-12, pAfterI[intentTarget]));
    }
    const lossAfter =
      mode === 'lm'
        ? lossAfterLM
        : mode === 'intent'
          ? lossAfterIntent
          : lossAfterLM + config.intentLossWeight * lossAfterIntent;

    return {
      lossBefore: beforeRes.totalLoss,
      lossAfter,
      lossLM: beforeRes.lossLM,
      lossIntent: beforeRes.lossIntent,
      gradNorm: gradNormRaw,
      clipped: gradNormRaw > maxNorm,
      learningRate,
      mode,
      gradTrace: beforeRes.gradSnapshots,
      weightDeltas: topDeltas.slice(0, 18),
      totalWeightsUpdated: topDeltas.length,
    };
  }

  /**
   * Recalcula apenas distribuição LM/amostragem sem refazer atenção/MLP.
   */
  function resample(logitsLM, { temperature = 1.0, topK = 40, topP = 1.0, seed = 42, seqLen = 1 } = {}) {
    const arr = Float64Array.from(logitsLM);
    const sampling = sampleDistribution(arr, { temperature, topK, topP });
    const rng = createRng(seed + seqLen * 997);
    const sampledTokenId = sampleFromProbs(sampling.probs, rng);
    return {
      probsLM: toPlainArray(sampling.probs),
      baseProbsLM: toPlainArray(sampling.baseProbs),
      sampledTokenId,
      entropyLM: shannonEntropy(sampling.probs),
      entropyLMBase: shannonEntropy(sampling.baseProbs),
      sampling: {
        baseProbs: toPlainArray(sampling.baseProbs),
        kept: Array.from(sampling.kept),
        keptByTopK: Array.from(sampling.keptByTopK),
        keptByTopP: Array.from(sampling.keptByTopP),
        cutoffRank: sampling.cutoffRank,
        ranked: sampling.ranked,
        temperature,
        topK,
        topP,
      },
    };
  }

  return {
    config,
    vocabSize,
    paramCounts,
    peTable: peTable.map(toPlainArray),
    getParams: () => params,
    setParams: (newParams) => {
      params = cloneParams(newParams);
    },
    getParamValue: (key, index) => {
      const arr = getParamArrayByKey(params, key);
      return arr ? arr[index] : 0;
    },
    forward,
    resample,
    computeLossAndGrads,
    backwardStep,
  };
}
