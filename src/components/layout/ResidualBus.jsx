import React from 'react';
import { divergingColor, maxAbsOf, fmtNum } from '../../utils/colorScale.js';

const STAGE_ANCHORS = [
  { idx: 0, label: '0 · Entrada' },
  { idx: 1, label: '1 · BPE' },
  { idx: 2, label: '2 · h₀ Embed' },
  { idx: 3, label: '3 · LayerNorm' },
  { idx: 4, label: '4 · Atenção' },
  { idx: 5, label: '5 · MLP' },
  { idx: 6, label: '6 · Logit Lens' },
  { idx: 7, label: '7 · Softmax' },
  { idx: 8, label: '8 · Narrativa' },
];

/**
 * Residual Stream Bus — Fio vertical lateral esquerdo mostrando as d_model dimensões
 * reais do token selecionado mudando de cor e espessura a cada adição residual.
 */
export function ResidualBus({ trace, selectedTokenIdx, activeStage, onJumpStage, reverseMode, decimals = 2 }) {
  if (!trace || !trace.h0 || trace.h0.length === 0) return null;

  const tIdx = Math.min(selectedTokenIdx, trace.seqLen - 1);
  const dModel = trace.h0[0].length;
  const h0 = trace.h0[tIdx];
  const l0Attn = trace.layers[0]?.residualAfterAttn[tIdx] || h0;
  const l0Mlp = trace.layers[0]?.residualAfterMlp[tIdx] || l0Attn;
  const lastLayer = trace.layers[trace.layers.length - 1];
  const lLastMlp = lastLayer?.residualAfterMlp[tIdx] || l0Mlp;
  const lnFinal = trace.lnFinal[tIdx]?.out || lLastMlp;

  const activeVec =
    activeStage <= 2
      ? h0
      : activeStage === 3 || activeStage === 4
        ? l0Attn
        : activeStage === 5
          ? l0Mlp
          : activeStage === 6
            ? lLastMlp
            : lnFinal;

  const maxAbs = maxAbsOf([h0, l0Attn, l0Mlp, lLastMlp, lnFinal]);

  return (
    <aside
      aria-label="Residual Stream Bus"
      className="sticky top-[72px] hidden h-[calc(100dvh-160px)] w-[164px] shrink-0 flex-col justify-between rounded-[14px] border border-white/[0.08] bg-[#0b0b0f]/90 p-3 lg:flex"
    >
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#71717A]">
            Residual Bus
          </span>
          <span className="font-mono text-[10px] text-[#A1A1AA] tabular-nums">
            {dModel}d
          </span>
        </div>

        {/* Os d_model fios contínuos representando o vetor no estágio atual */}
        <div className="relative mb-3 flex h-24 items-stretch justify-between gap-1 rounded-[8px] border border-white/[0.06] bg-black/40 p-2">
          {activeVec.map((val, d) => {
            const ratio = Math.min(1, Math.abs(val) / maxAbs);
            const widthPx = 2 + ratio * 5;
            const color = reverseMode ? '#C084FC' : divergingColor(val, maxAbs);
            return (
              <div
                key={d}
                className="flex flex-1 flex-col items-center justify-end gap-1"
                title={`d${d}: ${fmtNum(val, decimals, true)}`}
              >
                <div className="relative flex w-full flex-1 items-center justify-center">
                  <div
                    className="h-full rounded-full transition-[width,background-color] duration-300"
                    style={{
                      width: `${widthPx}px`,
                      backgroundColor: color,
                      opacity: 0.35 + ratio * 0.65,
                    }}
                  />
                </div>
                <span className="font-mono text-[9px] text-[#52525B] tabular-nums">
                  {d}
                </span>
              </div>
            );
          })}
        </div>

        {/* Valores compactos do vetor ativo (100% visíveis, zero reticências) */}
        <div className="mb-3 grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-2 py-1.5 font-mono text-[10px] tabular-nums">
          {activeVec.map((val, d) => (
            <div key={d} className="flex items-center justify-between">
              <span className="text-[#52525B]">d{d}</span>
              <span style={{ color: val >= 0 ? '#7DD3FC' : '#FDA4AF' }}>
                {fmtNum(val, Math.min(decimals, 2), true)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Navegação dos 9 estágios */}
      <nav className="flex flex-col gap-0.5" aria-label="Estágios do pipeline">
        {STAGE_ANCHORS.map((st) => {
          const isActive = activeStage === st.idx;
          return (
            <button
              key={st.idx}
              onClick={() => onJumpStage(st.idx)}
              className={`flex items-center justify-between rounded-[6px] px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                isActive
                  ? reverseMode
                    ? 'bg-[#C084FC]/15 text-[#E9D5FF]'
                    : 'bg-white/[0.09] text-[#F4F4F5]'
                  : 'text-[#71717A] hover:bg-white/[0.04] hover:text-[#D4D4D8]'
              }`}
            >
              <span className="truncate">{st.label}</span>
              {isActive && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: reverseMode ? '#C084FC' : '#38BDF8' }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Legenda compacta */}
      <div className="mt-2 border-t border-white/[0.07] pt-2 font-mono text-[10px] text-[#71717A]">
        <div className="flex items-center justify-between">
          <span>Token pos</span>
          <span className="text-[#F4F4F5] tabular-nums">#{tIdx}</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <span className="inline-block h-1.5 w-3 rounded-sm bg-[#38BDF8]" />
          <span>(+)</span>
          <span className="inline-block h-1.5 w-3 rounded-sm bg-[#FB7185]" />
          <span>(−)</span>
        </div>
      </div>
    </aside>
  );
}
