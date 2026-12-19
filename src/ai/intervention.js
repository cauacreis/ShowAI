/**
 * PRISMA — Helpers de Cirurgia Causal (ablação, patches de pesos e Ghost Diff).
 */

export function createEmptyIntervention() {
  return {
    mutedHeads: [],      // ex: ["0:0", "1:1"]
    ablatedNeurons: [],  // ex: ["0:4", "1:11"]
    weightPatches: [],   // ex: [{ key: "L0.W_Q", index: 12, value: 0.5, original: 0.12 }]
  };
}

export function countInterventions(intervention) {
  if (!intervention) return 0;
  return (
    (intervention.mutedHeads?.length || 0) +
    (intervention.ablatedNeurons?.length || 0) +
    (intervention.weightPatches?.length || 0)
  );
}

export function toggleMutedHead(intervention, layerIdx, headIdx) {
  const key = `${layerIdx}:${headIdx}`;
  const set = new Set(intervention.mutedHeads || []);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  return { ...intervention, mutedHeads: Array.from(set).sort() };
}

export function toggleAblatedNeuron(intervention, layerIdx, neuronIdx) {
  const key = `${layerIdx}:${neuronIdx}`;
  const set = new Set(intervention.ablatedNeurons || []);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  return { ...intervention, ablatedNeurons: Array.from(set).sort() };
}

export function upsertWeightPatch(intervention, key, index, value, original) {
  const existing = (intervention.weightPatches || []).filter(
    (p) => !(p.key === key && p.index === index)
  );
  if (Math.abs(value - original) < 1e-6) {
    return { ...intervention, weightPatches: existing };
  }
  return {
    ...intervention,
    weightPatches: [...existing, { key, index, value, original }],
  };
}

/**
 * Calcula Ghost Diff exato entre execução baseline e execução com cirurgia causal.
 */
export function computeGhostDiff(baseline, current) {
  if (!baseline || !current) return null;

  const intentDeltas = baseline.probsIntent.map((pBase, idx) => ({
    idx,
    base: pBase,
    curr: current.probsIntent[idx],
    delta: current.probsIntent[idx] - pBase,
    logitBase: baseline.logitsIntent[idx],
    logitCurr: current.logitsIntent[idx],
    logitDelta: current.logitsIntent[idx] - baseline.logitsIntent[idx],
  }));

  const lmDeltas = baseline.probsLM.map((pBase, id) => ({
    id,
    base: pBase,
    curr: current.probsLM[id],
    delta: current.probsLM[id] - pBase,
    logitBase: baseline.logitsLM[id],
    logitCurr: current.logitsLM[id],
    logitDelta: current.logitsLM[id] - baseline.logitsLM[id],
  }));

  const topLmShifts = [...lmDeltas]
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 6);

  // Mudança média absoluta na atenção do último token
  const attnDeltas = baseline.trace.layers.map((bL, lIdx) => {
    const cL = current.trace.layers[lIdx];
    const last = bL.attnWeights[0].length - 1;
    return bL.attnWeights.map((bHead, hIdx) => {
      const cHead = cL.attnWeights[hIdx];
      let sumAbs = 0;
      for (let j = 0; j <= last; j++) {
        sumAbs += Math.abs(cHead[last][j] - bHead[last][j]);
      }
      return sumAbs;
    });
  });

  return {
    intentDeltas,
    lmDeltas,
    topLmShifts,
    entropyLMDelta: current.entropyLM - baseline.entropyLM,
    entropyIntentDelta: current.entropyIntent - baseline.entropyIntent,
    attnDeltas,
    baselineTopIntent: argmax(baseline.probsIntent),
    currentTopIntent: argmax(current.probsIntent),
    baselineTopLm: argmax(baseline.probsLM),
    currentTopLm: argmax(current.probsLM),
  };
}

function argmax(arr) {
  let best = 0;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > arr[best]) best = i;
  }
  return best;
}
