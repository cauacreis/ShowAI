import React, { useEffect, useRef, useState } from 'react';
import { divergingColor, maxAbsOf } from '../../utils/colorScale.js';

/**
 * Grafo Sináptico interativo da MLP (d_model -> d_ff -> d_model) em Canvas 2D DPR-aware.
 * Arestas pulsam na direção do fluxo real com cor pelo sinal (w_i * x_i) e brilho pela magnitude.
 */
export function NeuralGraphCanvas({
  inputVec,
  W1,
  hiddenPre,
  hiddenAct,
  W2,
  outputVec,
  ablatedSet,
  selectedNeuron,
  onSelectNeuron,
  reverseMode = false,
  dModel,
  dFf,
}) {
  const canvasRef = useRef(null);
  const [hoveredNeuron, setHoveredNeuron] = useState(null);
  const layoutRef = useRef({ inNodes: [], hNodes: [], outNodes: [] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !inputVec || !hiddenAct || !outputVec) return;

    const ctx = canvas.getContext('2d');
    let rafId = null;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const maxIn = maxAbsOf(inputVec);
    const maxH = maxAbsOf(hiddenAct);
    const maxOut = maxAbsOf(outputVec);

    let maxEdge1 = 0;
    for (let i = 0; i < dModel; i++) {
      for (let j = 0; j < dFf; j++) {
        const c = Math.abs(inputVec[i] * W1[i * dFf + j]);
        if (c > maxEdge1) maxEdge1 = c;
      }
    }
    maxEdge1 = maxEdge1 || 1e-5;

    let maxEdge2 = 0;
    for (let j = 0; j < dFf; j++) {
      for (let k = 0; k < dModel; k++) {
        const c = Math.abs(hiddenAct[j] * W2[j * dModel + k]);
        if (c > maxEdge2) maxEdge2 = c;
      }
    }
    maxEdge2 = maxEdge2 || 1e-5;

    const render = (time) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const W = Math.max(320, rect.width);
      const H = Math.max(300, rect.height);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const xIn = 54;
      const xH = W / 2;
      const xOut = W - 54;

      const buildY = (count, topPad = 36, botPad = 24) => {
        const span = H - topPad - botPad;
        return Array.from({ length: count }, (_, i) =>
          count === 1 ? topPad + span / 2 : topPad + (i / (count - 1)) * span
        );
      };

      const inYs = buildY(dModel, 44, 34);
      const hYs = buildY(dFf, 30, 18);
      const outYs = buildY(dModel, 44, 34);

      layoutRef.current = {
        inNodes: inYs.map((y, i) => ({ x: xIn, y, idx: i })),
        hNodes: hYs.map((y, j) => ({ x: xH, y, idx: j })),
        outNodes: outYs.map((y, k) => ({ x: xOut, y, idx: k })),
      };

      // Títulos das colunas
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#71717A';
      ctx.textAlign = 'center';
      ctx.fillText(`LN₂ (${dModel}d)`, xIn, 18);
      ctx.fillText(`OCULTA · GELU (${dFf}d)`, xH, 18);
      ctx.fillText(`MLP OUT (${dModel}d)`, xOut, 18);

      const focusNeuron = hoveredNeuron !== null ? hoveredNeuron : selectedNeuron;
      const phase = prefersReduced ? 0 : (time * 0.00075) % 1;

      // Arestas camada 1 (d_model -> d_ff)
      for (let i = 0; i < dModel; i++) {
        for (let j = 0; j < dFf; j++) {
          const contrib = inputVec[i] * W1[i * dFf + j];
          const mag = Math.abs(contrib) / maxEdge1;
          const isFocus = focusNeuron === null || focusNeuron === j;
          const isAbl = ablatedSet?.has(j);
          const alpha = isAbl ? 0.03 : isFocus ? 0.08 + mag * 0.52 : 0.025;
          ctx.strokeStyle = reverseMode
            ? `rgba(192,132,252,${alpha})`
            : divergingColor(contrib, maxEdge1, alpha);
          ctx.lineWidth = isFocus ? 0.6 + mag * 1.8 : 0.5;
          ctx.beginPath();
          ctx.moveTo(xIn, inYs[i]);
          ctx.lineTo(xH, hYs[j]);
          ctx.stroke();

          if (!prefersReduced && isFocus && !isAbl && mag > 0.52) {
            const t = reverseMode ? 1 - ((phase + (i * 0.13 + j * 0.07)) % 1) : (phase + (i * 0.13 + j * 0.07)) % 1;
            const px = xIn + (xH - xIn) * t;
            const py = inYs[i] + (hYs[j] - inYs[i]) * t;
            ctx.fillStyle = reverseMode ? '#E9D5FF' : contrib >= 0 ? '#7DD3FC' : '#FDA4AF';
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Arestas camada 2 (d_ff -> d_model)
      for (let j = 0; j < dFf; j++) {
        const isAbl = ablatedSet?.has(j);
        for (let k = 0; k < dModel; k++) {
          const contrib = hiddenAct[j] * W2[j * dModel + k];
          const mag = Math.abs(contrib) / maxEdge2;
          const isFocus = focusNeuron === null || focusNeuron === j;
          const alpha = isAbl ? 0.025 : isFocus ? 0.08 + mag * 0.55 : 0.025;
          ctx.strokeStyle = reverseMode
            ? `rgba(192,132,252,${alpha})`
            : divergingColor(contrib, maxEdge2, alpha);
          ctx.lineWidth = isFocus ? 0.6 + mag * 1.8 : 0.5;
          ctx.beginPath();
          ctx.moveTo(xH, hYs[j]);
          ctx.lineTo(xOut, outYs[k]);
          ctx.stroke();

          if (!prefersReduced && isFocus && !isAbl && mag > 0.52) {
            const t = reverseMode ? 1 - ((phase + (j * 0.09 + k * 0.11)) % 1) : (phase + (j * 0.09 + k * 0.11)) % 1;
            const px = xH + (xOut - xH) * t;
            const py = hYs[j] + (outYs[k] - hYs[j]) * t;
            ctx.fillStyle = reverseMode ? '#E9D5FF' : contrib >= 0 ? '#7DD3FC' : '#FDA4AF';
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Nós de entrada
      inYs.forEach((y, i) => {
        const val = inputVec[i];
        ctx.fillStyle = divergingColor(val, maxIn);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(xIn, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#A1A1AA';
        ctx.textAlign = 'right';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(`x${i}`, xIn - 12, y + 3.5);
      });

      // Nós ocultos (clicáveis)
      hYs.forEach((y, j) => {
        const val = hiddenAct[j];
        const isAbl = ablatedSet?.has(j);
        const isSel = selectedNeuron === j;
        const isHov = hoveredNeuron === j;

        ctx.fillStyle = isAbl ? '#111116' : divergingColor(val, maxH);
        ctx.strokeStyle = isAbl
          ? '#34D399'
          : isSel
            ? '#FBBF24'
            : isHov
              ? '#F4F4F5'
              : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = isSel || isHov || isAbl ? 2 : 1;
        ctx.beginPath();
        ctx.arc(xH, y, isSel || isHov ? 8.5 : 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (isAbl) {
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(xH - 3.5, y - 3.5);
          ctx.lineTo(xH + 3.5, y + 3.5);
          ctx.moveTo(xH + 3.5, y - 3.5);
          ctx.lineTo(xH - 3.5, y + 3.5);
          ctx.stroke();
        }

        ctx.fillStyle = isSel || isHov ? '#F4F4F5' : '#71717A';
        ctx.textAlign = 'left';
        ctx.font = '500 9.5px "JetBrains Mono", monospace';
        ctx.fillText(`H${j}`, xH + 12, y + 3);
      });

      // Nós de saída
      outYs.forEach((y, k) => {
        const val = outputVec[k];
        ctx.fillStyle = divergingColor(val, maxOut);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(xOut, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#A1A1AA';
        ctx.textAlign = 'left';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(`y${k}`, xOut + 12, y + 3.5);
      });

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [inputVec, W1, hiddenPre, hiddenAct, W2, outputVec, ablatedSet, selectedNeuron, hoveredNeuron, reverseMode, dModel, dFf]);

  const findHitNeuron = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    for (const node of layoutRef.current.hNodes) {
      const dist = Math.hypot(mx - node.x, my - node.y);
      if (dist <= 13) return node.idx;
    }
    return null;
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-[340px] w-full cursor-crosshair rounded-[10px] border border-white/[0.08] bg-[#07070a]"
      onMouseMove={(e) => setHoveredNeuron(findHitNeuron(e))}
      onMouseLeave={() => setHoveredNeuron(null)}
      onClick={(e) => {
        const hit = findHitNeuron(e);
        if (hit !== null) onSelectNeuron?.(hit);
      }}
      aria-label="Grafo sináptico da MLP"
    />
  );
}
