/**
 * PRISMA — Configuração central do Micro-Transformer.
 * Única fonte de verdade lida dinamicamente tanto pelo motor quanto pela UI.
 */

export const INTENT_LABELS = [
  'Elogio',
  'Crítica',
  'Dúvida',
  'Urgência',
  'Técnico',
  'Neutro',
];

export const SPECIAL_TOKENS = {
  PAD: '<PAD>',
  BOS: '<BOS>',
  EOS: '<EOS>',
  UNK: '<UNK>',
};

export const SPECIAL_IDS = {
  PAD: 0,
  BOS: 1,
  EOS: 2,
  UNK: 3,
};

export const PRESETS = [
  {
    id: 'elogio',
    text: 'esse app ficou muito bom',
    expectedIntent: 'Elogio',
    short: 'Elogio',
  },
  {
    id: 'negacao',
    text: 'esse app não ficou bom',
    expectedIntent: 'Crítica',
    short: 'Negação',
  },
  {
    id: 'urgencia',
    text: 'socorro o servidor caiu agora',
    expectedIntent: 'Urgência',
    short: 'Urgência',
  },
  {
    id: 'duvida',
    text: 'como faço deploy do banco',
    expectedIntent: 'Dúvida',
    short: 'Dúvida',
  },
  {
    id: 'neutro',
    text: 'talvez eu teste isso amanhã',
    expectedIntent: 'Neutro',
    short: 'Neutro',
  },
];

export const DEFAULT_CONFIG = {
  maxSeqLen: 16,
  d_model: 8,
  n_layers: 2,
  n_heads: 2,
  d_head: 4,
  d_ff: 16,
  n_classes: INTENT_LABELS.length,
  pe_base: 100,
  ln_eps: 1e-5,
  targetVocabSize: 240,
  intentLossWeight: 0.5,
  weightTying: true,
  seed: 42,
};

/**
 * Calcula dinamicamente a contagem exata de parâmetros treináveis por grupo.
 */
export function countParameters(config, vocabSize) {
  const { d_model, n_layers, d_ff, n_classes } = config;
  const V = vocabSize;

  const embed = V * d_model;
  const perLayer = {
    ln1: 2 * d_model,
    W_Q: d_model * d_model,
    W_K: d_model * d_model,
    W_V: d_model * d_model,
    W_O: d_model * d_model,
    ln2: 2 * d_model,
    W1: d_model * d_ff,
    b1: d_ff,
    W2: d_ff * d_model,
    b2: d_model,
  };
  perLayer.total =
    perLayer.ln1 +
    perLayer.W_Q +
    perLayer.W_K +
    perLayer.W_V +
    perLayer.W_O +
    perLayer.ln2 +
    perLayer.W1 +
    perLayer.b1 +
    perLayer.W2 +
    perLayer.b2;

  const layersTotal = perLayer.total * n_layers;
  const lnFinal = 2 * d_model;
  const bLm = V;
  const W_intent = d_model * n_classes;
  const b_intent = n_classes;

  const total = embed + layersTotal + lnFinal + bLm + W_intent + b_intent;

  return {
    vocabSize: V,
    embed,
    perLayer,
    layersTotal,
    lnFinal,
    bLm,
    W_intent,
    b_intent,
    intentTotal: W_intent + b_intent,
    total,
  };
}
