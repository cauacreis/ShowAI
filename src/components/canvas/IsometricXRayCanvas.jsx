import React, { useEffect, useRef, useState } from 'react';
import { attentionColor, divergingColor, maxAbsOf } from '../../utils/colorScale.js';
import { INTENT_LABELS } from '../../ai/config.js';

/**
 * Raio-X Isométrico — Vista panorâmica 3D-like (Canvas 2D DPR-aware a 60fps).
 * Empilha todas as camadas do Transformer como placas de vidro conectadas por feixes luminosos reais.
 * Clicar em qualquer placa abre o estágio correspondente no Pipeline Clínico.
 */
export function IsometricXRayCanvas({
  tokens,
  result,
  tokenizer,
  activeStage,
  reverseMode,
  isPlaying,
  onSelectStage,
}) {
  const canvasRef = useRef(null);
  const [hoveredPlate, setHoveredPlate] = useState(null);
  const plateBoxesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !result?.trace) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const trace = result.trace;
    const T = trace.seqLen;
    const dModel = trace.h0[0]?.length || 8;
    const topIntentIdx = result.probsIntent.indexOf(Math.max(...result.probsIntent));
    const topLm = trace.sampling.ranked[0];

    const plates = [
      { stage: 1, title: 'TOKENS BPE', sub: `${T} tokens`, color: '#A1A1AA', kind: 'tokens' },
      { stage: 2, title: 'EMBED + PE', sub: `h₀ (${T}×${dModel})`, color: '#38BDF8', kind: 'matrix', data: trace.h0 },
      {
        stage: 4,
        title: 'CAMADA 1 · ATENÇÃO',
        sub: `2 cabeças`,
        color: '#FBBF24',
        kind: 'attn',
        data: trace.layers[0]?.attnWeights[0],
      },
      {
        stage: 5,
        title: 'CAMADA 1 · MLP',
        sub: `GELU`,
        color: '#38BDF8',
        kind: 'matrix',
        data: trace.layers[0]?.mlpAct,
      },
      {
        stage: 4,
        title: 'CAMADA 2 · ATENÇÃO',
        sub: `2 cabeças`,
        color: '#FBBF24',
        kind: 'attn',
        data: trace.layers[1]?.attnWeights[0] || trace.layers[0]?.attnWeights[0],
      },
      {
        stage: 5,
        title: 'CAMADA 2 · MLP',
        sub: `GELU`,
        color: '#38BDF8',
        kind: 'matrix',
        data: trace.layers[1]?.mlpAct || trace.layers[0]?.mlpAct,
      },
      {
        stage: 7,
        title: 'SAÍDA DUAL-HEAD',
        sub: `${INTENT_LABELS[topIntentIdx]} · "${tokenizer.prettyToken(tokenizer.decodeToken(topLm.id))}"`,
        color: '#34D399',
        kind: 'output',
      },
    ];

    const render = (time) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const W = Math.max(400, rect.width);
      const H = Math.max(540, rect.height);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Grade sutil de fundo
      ctx.strokeStyle = 'rgba(255,255,255,0.025)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      const cx = W * 0.46;
      const plateW = Math.min(390, W * 0.56);
      const plateH = 54;
      const skewX = 48;
      const topY = 82;
      const stepY = (H - 150) / Math.max(1, plates.length - 1);

      const tWave = prefersReduced ? 0 : (time * 0.00055 * (isPlaying ? 1.5 : 0.7)) % 1;
      const boxes = [];

      // Desenha de baixo para cima para manter profundidade visual coerente
      for (let pIdx = plates.length - 1; pIdx >= 0; pIdx--) {
        const plate = plates[pIdx];
        const y = topY + pIdx * stepY;
        const x = cx - plateW / 2;

        // Sombra do plano isométrico
        const pts = [
          { x: x - skewX * 0.5, y: y + plateH * 0.5 },
          { x: x + plateW - skewX * 0.5, y: y + plateH * 0.5 },
          { x: x + plateW + skewX * 0.5, y: y - plateH * 0.5 },
          { x: x + skewX * 0.5, y: y - plateH * 0.5 },
        ];

        boxes[pIdx] = {
          stage: plate.stage,
          minX: pts[0].x - 10,
          maxX: pts[2].x + 10,
          minY: pts[3].y - 6,
          maxY: pts[0].y + 6,
        };

        // Conectores verticais (feixes do residual stream) para a placa acima
        if (pIdx > 0) {
          const prevY = topY + (pIdx - 1) * stepY;
          const beamCount = Math.min(dModel, 8);
          for (let b = 0; b < beamCount; b++) {
            const frac = (b + 0.5) / beamCount;
            const bx = x + frac * plateW;
            ctx.strokeStyle = reverseMode
              ? 'rgba(192,132,252,0.22)'
              : 'rgba(56,189,248,0.16)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx, prevY + 12);
            ctx.lineTo(bx, y - 12);
            ctx.stroke();

            // Pulso luminoso real viajando
            if (!prefersReduced) {
              const offset = (tWave + b * 0.11 + pIdx * 0.17) % 1;
              const py = reverseMode
                ? y - 10 - offset * (stepY - 20)
                : prevY + 10 + offset * (stepY - 20);
              ctx.fillStyle = reverseMode ? '#C084FC' : '#38BDF8';
              ctx.beginPath();
              ctx.arc(bx, py, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        const isActive = activeStage === plate.stage;
        const isHover = hoveredPlate === pIdx;

        // Polígono da placa de vidro
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach((pt) => ctx.lineTo(pt.x, pt.y));
        ctx.closePath();

        ctx.fillStyle = isHover
          ? 'rgba(24, 24, 32, 0.94)'
          : isActive
            ? 'rgba(18, 18, 26, 0.92)'
            : 'rgba(12, 12, 16, 0.86)';
        ctx.fill();

        ctx.strokeStyle = reverseMode
          ? 'rgba(192,132,252,0.5)'
          : isHover
            ? plate.color
            : isActive
              ? `${plate.color}AA`
              : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = isHover || isActive ? 1.8 : 1;
        ctx.stroke();

        // Conteúdo real dentro de cada placa (tokens / matriz / atenção / barras)
        const innerX = x + 16;
        const innerW = plateW - 32;

        if (plate.kind === 'tokens') {
          const step = innerW / Math.max(1, T);
          for (let t = 0; t < T; t++) {
            const tx = innerX + t * step;
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(tx + 2, y - 9, Math.max(8, step - 4), 18);
            if (T <= 10) {
              ctx.fillStyle = '#E4E4E7';
              ctx.font = '500 9.5px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(tokenizer.prettyToken(tokens[t]).slice(0, 5), tx + step / 2, y + 3.5);
            }
          }
        } else if (plate.kind === 'matrix' && plate.data) {
          const rows = plate.data.length;
          const cols = plate.data[0]?.length || 1;
          const mAbs = maxAbsOf(plate.data);
          const cw = innerW / cols;
          const ch = Math.min(28, plateH * 0.56) / Math.max(1, rows);
          const sy = y - (ch * rows) / 2;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              ctx.fillStyle = divergingColor(plate.data[r][c], mAbs, 0.9);
              ctx.fillRect(innerX + c * cw + 0.5, sy + r * ch + 0.5, Math.max(1.5, cw - 1), Math.max(1.5, ch - 1));
            }
          }
        } else if (plate.kind === 'attn' && plate.data) {
          const n = plate.data.length;
          const cellW = innerW / Math.max(1, n);
          const cellH = 30 / Math.max(1, n);
          const sy = y - 15;
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
              ctx.fillStyle = j > i ? 'rgba(0,0,0,0.65)' : attentionColor(plate.data[i][j]);
              ctx.fillRect(innerX + j * cellW + 0.5, sy + i * cellH + 0.5, Math.max(1.5, cellW - 1), Math.max(1.5, cellH - 1));
            }
          }
        } else if (plate.kind === 'output') {
          const barW = innerW / result.probsIntent.length;
          result.probsIntent.forEach((p, idx) => {
            const bh = Math.max(3, p * 32);
            ctx.fillStyle = idx === topIntentIdx ? '#34D399' : 'rgba(161,161,170,0.35)';
            ctx.fillRect(innerX + idx * barW + 4, y + 16 - bh, Math.max(6, barW - 8), bh);
          });
        }

        // Rótulo lateral direito
        const labelX = pts[2].x + 20;
        ctx.textAlign = 'left';
        ctx.fillStyle = isHover || isActive ? '#F4F4F5' : '#A1A1AA';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(plate.title, labelX, y - 3);
        ctx.fillStyle = plate.color;
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(plate.sub, labelX, y + 12);
      }

      plateBoxesRef.current = boxes;

      // Cabeçalho técnico no canto
      ctx.textAlign = 'left';
      ctx.fillStyle = '#71717A';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(
        reverseMode
          ? 'MODO REVERSO — Gradientes fluindo da perda até Embeddings'
          : 'Clique em qualquer placa para inspecionar os tensores no Pipeline Clínico',
        20,
        28
      );

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [tokens, result, tokenizer, activeStage, reverseMode, isPlaying, hoveredPlate]);

  const hitTest = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const boxes = plateBoxesRef.current;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b && mx >= b.minX && mx <= b.maxX && my >= b.minY && my <= b.maxY) {
        return i;
      }
    }
    return null;
  };

  return (
    <div className="prisma-panel overflow-hidden p-2">
      <canvas
        ref={canvasRef}
        className="h-[620px] w-full cursor-pointer rounded-[10px] bg-[#07070b]"
        onMouseMove={(e) => setHoveredPlate(hitTest(e))}
        onMouseLeave={() => setHoveredPlate(null)}
        onClick={(e) => {
          const hit = hitTest(e);
          if (hit !== null && plateBoxesRef.current[hit]) {
            onSelectStage?.(plateBoxesRef.current[hit].stage);
          }
        }}
        aria-label="Raio-X isométrico interativo do Micro-Transformer"
      />
    </div>
  );
}
