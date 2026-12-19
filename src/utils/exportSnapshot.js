/**
 * PRISMA — Exportação de trace em JSON e geração de card PNG de alta resolução via Canvas 2D.
 */

import { INTENT_LABELS } from '../ai/config.js';
import { attentionColor, INTENT_COLORS } from './colorScale.js';

export function exportTraceJson({ text, tokens, result, modelMeta, interventions }) {
  const payload = {
    exportedAt: new Date().toISOString(),
    generator: 'PRISMA Micro-Transformer Observatory',
    input: text,
    tokens,
    modelMeta: {
      params: modelMeta?.paramCounts?.total,
      config: modelMeta?.config,
      seed: modelMeta?.seed,
    },
    interventions,
    metrics: {
      durationMs: result.durationMs,
      flops: result.flops,
      entropyLM: result.entropyLM,
      entropyIntent: result.entropyIntent,
      sampledTokenId: result.sampledTokenId,
      topIntent: INTENT_LABELS[argmax(result.probsIntent)],
      probsIntent: result.probsIntent,
    },
    trace: result.trace,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `prisma-trace-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSnapshotPng({ text, tokens, result, tokenizer, paramCount, decimals = 2 }) {
  const W = 1200;
  const H = 680;
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // Fundo escuro com grade sutil
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Moldura técnica
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Cabeçalho
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '600 28px "Space Grotesk", sans-serif';
  ctx.fillText('PRISMA', 56, 78);

  ctx.fillStyle = '#71717A';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(`${paramCount.toLocaleString('pt-BR')} params · Micro-Transformer Decoder-Only · 100% local`, 178, 76);

  ctx.fillStyle = '#38BDF8';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(`H_LM ${result.entropyLM.toFixed(decimals)} bits  |  H_INT ${result.entropyIntent.toFixed(decimals)} bits  |  ${result.flops.total.toLocaleString('pt-BR')} FLOPs`, W - 455, 76);

  // Linha divisória
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(56, 100);
  ctx.lineTo(W - 56, 100);
  ctx.stroke();

  // Frase de entrada
  ctx.fillStyle = '#71717A';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('ENTRADA ANALISADA', 56, 134);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '500 32px "Space Grotesk", sans-serif';
  ctx.fillText(`"${text}"`, 56, 178);

  // Tokens
  let tx = 56;
  ctx.font = '500 12px "JetBrains Mono", monospace';
  tokens.slice(0, 12).forEach((tok) => {
    const label = tokenizer.prettyToken(tok);
    const w = Math.max(36, ctx.measureText(label).width + 18);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(tx, 198, w, 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeRect(tx, 198, w, 26);
    ctx.fillStyle = '#E4E4E7';
    ctx.fillText(label, tx + 9, 215);
    tx += w + 6;
  });

  // Mini Heatmap de Atenção (L2 · H1)
  const layerIdx = result.trace.layers.length - 1;
  const attn = result.trace.layers[layerIdx].attnWeights[0];
  const T = attn.length;
  const gridSize = Math.min(340, 340);
  const cell = gridSize / Math.max(1, T);
  const gx = 56;
  const gy = 278;

  ctx.fillStyle = '#FBBF24';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(`ATENÇÃO CAUSAL · L${layerIdx + 1} · H1`, gx, gy - 14);

  for (let i = 0; i < T; i++) {
    for (let j = 0; j < T; j++) {
      const cx = gx + j * cell;
      const cy = gy + i * cell;
      if (j > i) {
        ctx.fillStyle = '#0a0a0d';
      } else {
        ctx.fillStyle = attentionColor(attn[i][j]);
      }
      ctx.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeRect(gx, gy, gridSize, gridSize);

  // Coluna direita: Intenção
  const rx = 456;
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('CLASSIFICAÇÃO DE INTENÇÃO', rx, gy - 14);

  const sortedIntents = result.probsIntent
    .map((p, idx) => ({ idx, label: INTENT_LABELS[idx], p }))
    .sort((a, b) => b.p - a.p);

  sortedIntents.forEach((it, rIdx) => {
    const y = gy + rIdx * 36;
    ctx.fillStyle = rIdx === 0 ? '#F4F4F5' : '#A1A1AA';
    ctx.font = '500 14px "Inter", sans-serif';
    ctx.fillText(it.label, rx, y + 18);

    const barX = rx + 110;
    const barW = 480;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(barX, y + 6, barW, 14);

    ctx.fillStyle = INTENT_COLORS[it.idx];
    ctx.fillRect(barX, y + 6, Math.max(2, barW * it.p), 14);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(`${(it.p * 100).toFixed(1)}%`, barX + barW + 14, y + 18);
  });

  // Top-5 Próximo Token
  const ly = 516;
  ctx.fillStyle = '#38BDF8';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('TOP-5 PRÓXIMO TOKEN (LM HEAD · WEIGHT TYING)', rx, ly);

  const top5 = result.trace.sampling.ranked.slice(0, 5);
  top5.forEach((item, idx) => {
    const cx = rx + idx * 136;
    const cy = ly + 16;
    const tokLabel = tokenizer.prettyToken(tokenizer.decodeToken(item.id));
    ctx.fillStyle = idx === 0 ? 'rgba(56,189,248,0.14)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(cx, cy, 126, 72);
    ctx.strokeStyle = idx === 0 ? 'rgba(56,189,248,0.5)' : 'rgba(255,255,255,0.1)';
    ctx.strokeRect(cx, cy, 126, 72);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(tokLabel.slice(0, 9), cx + 10, cy + 30);

    ctx.fillStyle = idx === 0 ? '#38BDF8' : '#A1A1AA';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(`${(result.probsLM[item.id] * 100).toFixed(1)}%`, cx + 10, cy + 54);
  });

  // Rodapé
  ctx.fillStyle = '#52525B';
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText('Verdade matemática absoluta — zero mocks, zero APIs externas', 56, H - 40);
  ctx.fillText(new Date().toISOString().slice(0, 19).replace('T', ' '), W - 196, H - 40);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prisma-snapshot-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

function argmax(arr) {
  let best = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[best]) best = i;
  return best;
}
