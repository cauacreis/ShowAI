/**
 * PRISMA — Narrativa determinística derivada diretamente do objeto trace real.
 * Zero textos genéricos pré-escritos: cada frase cita métricas reais da inferência.
 */

import { INTENT_LABELS } from './config.js';

export function generateNarrative({ tokens, result, tokenizer, decimals = 2 }) {
  if (!result || !result.trace || !tokens || tokens.length === 0) {
    return { headline: '', items: [], summary: '' };
  }

  const fmt = (n) => Number(n).toFixed(decimals);
  const pct = (n) => `${(n * 100).toFixed(1)}%`;
  const pretty = (tok) => tokenizer.prettyToken(tok);

  const T = result.trace.seqLen;
  const lastIdx = T - 1;
  const lastTokenLabel = pretty(tokens[lastIdx] || '');

  // 1. Maior atenção não-BOS (quando possível) em cada camada e cabeça
  let strongestAttn = { weight: -1, layer: 0, head: 0, from: 0, to: 0 };
  let strongestContentAttn = { weight: -1, layer: 0, head: 0, from: 0, to: 0 };

  result.trace.layers.forEach((layer, lIdx) => {
    layer.attnWeights.forEach((head, hIdx) => {
      const row = head[lastIdx];
      for (let j = 0; j <= lastIdx; j++) {
        if (row[j] > strongestAttn.weight) {
          strongestAttn = { weight: row[j], layer: lIdx, head: hIdx, from: lastIdx, to: j };
        }
        if (j > 0 && row[j] > strongestContentAttn.weight) {
          strongestContentAttn = { weight: row[j], layer: lIdx, head: hIdx, from: lastIdx, to: j };
        }
      }
    });
  });

  const attnPick = strongestContentAttn.weight > 0.12 ? strongestContentAttn : strongestAttn;

  // 2. Neurônio oculto mais ativo (em valor absoluto) na última camada
  const lastLayer = result.trace.layers[result.trace.layers.length - 1];
  const lastMlp = lastLayer.mlpAct[lastIdx];
  let topNeuron = { idx: 0, val: 0, absVal: -1 };
  lastMlp.forEach((v, idx) => {
    if (Math.abs(v) > topNeuron.absVal) {
      topNeuron = { idx, val: v, absVal: Math.abs(v) };
    }
  });

  // 3. Intenção vencedora e margem sobre a segunda colocada
  const sortedIntents = result.probsIntent
    .map((p, idx) => ({ idx, label: INTENT_LABELS[idx], p, logit: result.logitsIntent[idx] }))
    .sort((a, b) => b.p - a.p);
  const topIntent = sortedIntents[0];
  const secondIntent = sortedIntents[1];

  // 4. Próximo token vencedor
  const topLm = result.trace.sampling.ranked[0];
  const topLmLabel = pretty(tokenizer.decodeToken(topLm.id));

  // 5. Evolução no Logit Lens
  const lensEmbedTop = result.trace.logitLens.embed.top[0];
  const lensFinalKey = `layer${result.trace.layers.length}`;
  const lensFinalTop = result.trace.logitLens[lensFinalKey].top[0];
  const lensChanged = lensEmbedTop.id !== lensFinalTop.id;

  const headline = `A rede classificou a sequência como ${topIntent.label} (${pct(topIntent.p)}) e projeta "${topLmLabel}" como próximo token mais provável.`;

  const items = [
    {
      stage: 4,
      tag: 'Atenção dominante',
      text: `No último token (${lastTokenLabel}), a cabeça L${attnPick.layer + 1}·H${attnPick.head + 1} concentrou ${pct(attnPick.weight)} do peso em "${pretty(tokens[attnPick.to])}" (posição ${attnPick.to}).`,
    },
    {
      stage: 5,
      tag: 'Neurônio líder MLP',
      text: `Na camada L${result.trace.layers.length}, o neurônio H${topNeuron.idx} registrou a maior ativação pós-GELU (${fmt(topNeuron.val)}) após a expansão residual.`,
    },
    {
      stage: 6,
      tag: 'Logit Lens',
      text: lensChanged
        ? `Entre h₀ e h${result.trace.layers.length}, a hipótese principal mudou de "${pretty(tokenizer.decodeToken(lensEmbedTop.id))}" (${pct(lensEmbedTop.prob)}) para "${pretty(tokenizer.decodeToken(lensFinalTop.id))}" (${pct(lensFinalTop.prob)}).`
        : `A hipótese "${pretty(tokenizer.decodeToken(lensFinalTop.id))}" permaneceu líder desde h₀ (${pct(lensEmbedTop.prob)}) até h${result.trace.layers.length} (${pct(lensFinalTop.prob)}).`,
    },
    {
      stage: 7,
      tag: 'Incerteza & margem',
      text: `A entropia de intenção foi ${fmt(result.entropyIntent)} bits (máx. ${fmt(result.maxEntropyIntent)}), superando ${secondIntent.label} (${pct(secondIntent.p)}) por ${pct(topIntent.p - secondIntent.p)}. Para o próximo token, H = ${fmt(result.entropyLM)} bits.`,
    },
  ];

  // Verifica se há sinal de negação explícito na entrada
  const hasNegation = tokens.some((t) => {
    const clean = t.replace('▁', '');
    return clean === 'não' || clean === 'nao' || clean === 'nunca' || clean === 'nem';
  });

  if (hasNegation) {
    // Mede quanto a atenção olha para tokens de negação
    let negBest = { weight: 0, layer: 0, head: 0, tok: '' };
    tokens.forEach((tok, j) => {
      const clean = tok.replace('▁', '');
      if (['não', 'nao', 'nunca', 'nem'].includes(clean)) {
        result.trace.layers.forEach((layer, lIdx) => {
          layer.attnWeights.forEach((head, hIdx) => {
            const w = head[lastIdx][j];
            if (w > negBest.weight) {
              negBest = { weight: w, layer: lIdx, head: hIdx, tok: pretty(tok) };
            }
          });
        });
      }
    });
    if (negBest.weight > 0) {
      items.push({
        stage: 4,
        tag: 'Sinal de negação',
        text: `A negação "${negBest.tok}" recebeu atenção máxima de ${pct(negBest.weight)} na cabeça L${negBest.layer + 1}·H${negBest.head + 1} a partir do último token.`,
      });
    }
  }

  return {
    headline,
    items,
    topIntent,
    topLmLabel,
    summary: items.map((i) => i.text).join(' '),
  };
}
