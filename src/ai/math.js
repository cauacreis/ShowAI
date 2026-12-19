/**
 * PRISMA — Biblioteca matemática pura em IEEE 754 Float64.
 * Zero dependências externas.
 */

export const SQRT_2_OVER_PI = Math.sqrt(2 / Math.PI);
export const GELU_COEFF = 0.044715;
export const LOG2_E = Math.LOG2E;

/**
 * PRNG determinístico Mulberry32.
 */
export function createRng(seed = 42) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Amostra gaussiana padrão via Box-Muller usando PRNG fornecido.
 */
export function randn(rng) {
  let u1 = rng();
  let u2 = rng();
  if (u1 < 1e-12) u1 = 1e-12;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Cria vetor/matriz inicializado em Float64Array ou array plano de números.
 * Usamos Float64Array para máxima estabilidade numérica e velocidade.
 */
export function zeros(n) {
  return new Float64Array(n);
}

export function cloneArr(a) {
  return new Float64Array(a);
}

export function toPlainArray(a) {
  return Array.from(a);
}

/**
 * Normalização LayerNorm em um único vetor x (length = d).
 * Retorna { out, xHat, mean, variance, invStd }.
 */
export function layerNormVec(x, gamma, beta, eps = 1e-5) {
  const d = x.length;
  let sum = 0;
  for (let i = 0; i < d; i++) sum += x[i];
  const mean = sum / d;

  let varSum = 0;
  for (let i = 0; i < d; i++) {
    const diff = x[i] - mean;
    varSum += diff * diff;
  }
  const variance = varSum / d;
  const invStd = 1 / Math.sqrt(variance + eps);

  const xHat = new Float64Array(d);
  const out = new Float64Array(d);
  for (let i = 0; i < d; i++) {
    xHat[i] = (x[i] - mean) * invStd;
    out[i] = gamma[i] * xHat[i] + beta[i];
  }
  return { out, xHat, mean, variance, std: Math.sqrt(variance + eps), invStd };
}

/**
 * Backward exato do LayerNorm para um único vetor.
 */
export function layerNormVecBackward(dOut, xHat, gamma, invStd, dGamma, dBeta) {
  const d = dOut.length;
  let sumDxHat = 0;
  let sumDxHatXHat = 0;
  const dxHat = new Float64Array(d);

  for (let i = 0; i < d; i++) {
    dGamma[i] += dOut[i] * xHat[i];
    dBeta[i] += dOut[i];
    const dxh = dOut[i] * gamma[i];
    dxHat[i] = dxh;
    sumDxHat += dxh;
    sumDxHatXHat += dxh * xHat[i];
  }

  const dIn = new Float64Array(d);
  const scale = invStd / d;
  for (let i = 0; i < d; i++) {
    dIn[i] = scale * (d * dxHat[i] - sumDxHat - xHat[i] * sumDxHatXHat);
  }
  return dIn;
}

/**
 * Multiplicação vetor (inDim) × matriz (inDim × outDim) + bias opcional.
 * W armazenado em row-major: W[r * outDim + c].
 */
export function linearVec(x, W, inDim, outDim, b = null) {
  const out = new Float64Array(outDim);
  for (let c = 0; c < outDim; c++) {
    let acc = b ? b[c] : 0;
    for (let r = 0; r < inDim; r++) {
      acc += x[r] * W[r * outDim + c];
    }
    out[c] = acc;
  }
  return out;
}

/**
 * Aproximação tanh exata do GELU (GPT-2):
 * GELU(z) = 0.5 * z * (1 + tanh(sqrt(2/pi) * (z + 0.044715 * z^3)))
 */
export function gelu(z) {
  const inner = SQRT_2_OVER_PI * (z + GELU_COEFF * z * z * z);
  return 0.5 * z * (1 + Math.tanh(inner));
}

/**
 * Derivada analítica exata da aproximação tanh do GELU.
 */
export function geluDeriv(z) {
  const z2 = z * z;
  const inner = SQRT_2_OVER_PI * (z + GELU_COEFF * z * z2);
  const t = Math.tanh(inner);
  const sech2 = 1 - t * t;
  const dInner = SQRT_2_OVER_PI * (1 + 3 * GELU_COEFF * z2);
  return 0.5 * (1 + t) + 0.5 * z * sech2 * dInner;
}

/**
 * Softmax numericamente estável com suporte a temperatura e valores -Infinity.
 */
export function softmax(logits, temperature = 1.0) {
  const n = logits.length;
  const temp = Math.max(1e-4, temperature);
  let maxVal = -Infinity;
  for (let i = 0; i < n; i++) {
    if (logits[i] > maxVal) maxVal = logits[i];
  }
  const exps = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(logits[i])) {
      exps[i] = 0;
    } else {
      const e = Math.exp((logits[i] - maxVal) / temp);
      exps[i] = e;
      sum += e;
    }
  }
  const out = new Float64Array(n);
  if (sum > 0) {
    for (let i = 0; i < n; i++) out[i] = exps[i] / sum;
  }
  return out;
}

/**
 * Entropia de Shannon em bits: H = -sum p_i * log2(p_i + eps)
 */
export function shannonEntropy(probs, eps = 1e-12) {
  let h = 0;
  for (let i = 0; i < probs.length; i++) {
    const p = probs[i];
    if (p > 0) {
      h -= p * Math.log2(p + eps);
    }
  }
  return Math.max(0, h);
}

/**
 * Aplica filtros Top-K e Top-P (nucleus) sobre logits com temperatura,
 * retornando probabilidades renormalizadas e quais índices foram mantidos.
 */
export function sampleDistribution(logits, { temperature = 1.0, topK = 0, topP = 1.0 } = {}) {
  const V = logits.length;
  const baseProbs = softmax(logits, temperature);

  const ranked = Array.from({ length: V }, (_, id) => ({
    id,
    logit: logits[id],
    baseProb: baseProbs[id],
  })).sort((a, b) => b.baseProb - a.baseProb);

  const kLimit = topK > 0 && topK < V ? topK : V;
  const kept = new Uint8Array(V);
  const keptByTopK = new Uint8Array(V);
  const keptByTopP = new Uint8Array(V);

  let cumProb = 0;
  let cutoffRank = 0;
  for (let r = 0; r < V; r++) {
    const item = ranked[r];
    const inK = r < kLimit;
    if (inK) keptByTopK[item.id] = 1;

    const inP = r === 0 || cumProb < topP;
    if (inK && inP) {
      kept[item.id] = 1;
      keptByTopP[item.id] = 1;
      cutoffRank = r + 1;
    }
    if (inK) cumProb += item.baseProb;
  }

  let sum = 0;
  const probs = new Float64Array(V);
  for (let i = 0; i < V; i++) {
    if (kept[i]) {
      probs[i] = baseProbs[i];
      sum += baseProbs[i];
    }
  }
  if (sum > 0) {
    for (let i = 0; i < V; i++) probs[i] /= sum;
  }

  return {
    baseProbs,
    probs,
    kept,
    keptByTopK,
    keptByTopP,
    cutoffRank,
    ranked,
  };
}

/**
 * Amostra um índice dado um vetor de probabilidades e PRNG.
 */
export function sampleFromProbs(probs, rng) {
  const r = rng();
  let acc = 0;
  let lastNonZero = 0;
  for (let i = 0; i < probs.length; i++) {
    if (probs[i] > 0) lastNonZero = i;
    acc += probs[i];
    if (r <= acc) return i;
  }
  return lastNonZero;
}

/**
 * Tabela senoidal fixa de Positional Encoding (maxSeqLen × d_model).
 */
export function buildPositionalEncoding(maxSeqLen, d_model, base = 100) {
  const pe = [];
  for (let pos = 0; pos < maxSeqLen; pos++) {
    const row = new Float64Array(d_model);
    for (let i = 0; i < d_model; i += 2) {
      const divTerm = Math.pow(base, i / d_model);
      row[i] = Math.sin(pos / divTerm);
      if (i + 1 < d_model) {
        row[i + 1] = Math.cos(pos / divTerm);
      }
    }
    pe.push(row);
  }
  return pe;
}

/**
 * PCA 2D determinístico via Power Iteration + Deflação sobre matriz row-major (N × D).
 * Usado no Estágio 2 para projetar os embeddings reais E[0..V-1].
 */
export function computePCA2D(matrix, rows, cols, iterations = 40) {
  const mean = new Float64Array(cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      mean[c] += matrix[r * cols + c];
    }
  }
  for (let c = 0; c < cols; c++) mean[c] /= rows;

  const centered = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      centered[r * cols + c] = matrix[r * cols + c] - mean[c];
    }
  }

  // Matriz de covariância D × D
  const cov = new Float64Array(cols * cols);
  for (let i = 0; i < cols; i++) {
    for (let j = i; j < cols; j++) {
      let s = 0;
      for (let r = 0; r < rows; r++) {
        s += centered[r * cols + i] * centered[r * cols + j];
      }
      const val = s / Math.max(1, rows - 1);
      cov[i * cols + j] = val;
      cov[j * cols + i] = val;
    }
  }

  const powerIter = (mat, initSeed) => {
    const v = new Float64Array(cols);
    const rng = createRng(initSeed);
    let norm = 0;
    for (let i = 0; i < cols; i++) {
      v[i] = randn(rng);
      norm += v[i] * v[i];
    }
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < cols; i++) v[i] /= norm;

    const next = new Float64Array(cols);
    let eigenvalue = 0;
    for (let it = 0; it < iterations; it++) {
      for (let i = 0; i < cols; i++) {
        let s = 0;
        for (let j = 0; j < cols; j++) s += mat[i * cols + j] * v[j];
        next[i] = s;
      }
      norm = 0;
      for (let i = 0; i < cols; i++) norm += next[i] * next[i];
      norm = Math.sqrt(norm) || 1;
      for (let i = 0; i < cols; i++) v[i] = next[i] / norm;
      eigenvalue = norm;
    }
    return { vec: v, eigenvalue };
  };

  const pc1 = powerIter(cov, 1337);

  // Deflação de Hotelling
  const cov2 = new Float64Array(cov);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < cols; j++) {
      cov2[i * cols + j] -= pc1.eigenvalue * pc1.vec[i] * pc1.vec[j];
    }
  }
  const pc2 = powerIter(cov2, 7331);

  let totalVar = 0;
  for (let i = 0; i < cols; i++) totalVar += cov[i * cols + i];
  totalVar = totalVar || 1;

  const coords = [];
  for (let r = 0; r < rows; r++) {
    let x = 0;
    let y = 0;
    for (let c = 0; c < cols; c++) {
      const val = centered[r * cols + c];
      x += val * pc1.vec[c];
      y += val * pc2.vec[c];
    }
    coords.push({ x, y });
  }

  return {
    coords,
    explainedVariance: [pc1.eigenvalue / totalVar, pc2.eigenvalue / totalVar],
    components: [Array.from(pc1.vec), Array.from(pc2.vec)],
    mean: Array.from(mean),
  };
}

/**
 * Produto escalar e norma L2.
 */
export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function l2Norm(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s);
}
