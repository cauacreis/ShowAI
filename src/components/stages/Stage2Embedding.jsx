import React from 'react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { EmbeddingPCAPlot } from '../canvas/EmbeddingPCAPlot.jsx';
import { divergingColor, fmtNum, maxAbsOf } from '../../utils/colorScale.js';

function VectorBarRow({ label, vec, maxAbs, decimals, colorHint, onInspect }) {
  return (
    <div className="rounded-[10px] border border-white/[0.07] bg-black/40 p-3">
      <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
        <span style={{ color: colorHint }}>{label}</span>
        <span className="text-[#71717A] tabular-nums">dim={vec.length}</span>
      </div>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${vec.length}, minmax(0, 1fr))` }}
      >
        {vec.map((val, d) => {
          const pct = Math.min(100, (Math.abs(val) / maxAbs) * 100);
          return (
            <button
              key={d}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect?.(d, val);
              }}
              className="group flex flex-col items-center rounded-[5px] border border-white/[0.06] bg-white/[0.02] p-1 transition-colors hover:border-white/25"
              title={`d${d} = ${fmtNum(val, decimals, true)}`}
            >
              <div className="relative flex h-12 w-full items-center justify-center">
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
                <div
                  className="w-3 rounded-[2px] transition-opacity"
                  style={{
                    height: `${Math.max(3, pct * 0.46)}%`,
                    transform: val >= 0 ? 'translateY(-50%)' : 'translateY(50%)',
                    backgroundColor: divergingColor(val, maxAbs),
                  }}
                />
              </div>
              <span className="mt-1 font-mono text-[10px] text-[#E4E4E7] tabular-nums">
                {fmtNum(val, Math.min(decimals, 2), true)}
              </span>
              <span className="font-mono text-[9px] text-[#52525B] tabular-nums">d{d}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Stage2Embedding({
  trace,
  tokens,
  tokenizer,
  model,
  selectedTokenIdx,
  onSelectToken,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
}) {
  if (!trace || !trace.h0) return null;
  const pos = Math.min(selectedTokenIdx, trace.seqLen - 1);
  const tokenId = trace.tokenIds[pos];
  const tokenLabel = tokenizer.prettyToken(tokens[pos] || '');
  const emb = trace.embeddings[pos];
  const pe = trace.positionalEncodings[pos];
  const h0 = trace.h0[pos];
  const maxAbs = maxAbsOf([emb, pe, h0]);
  const dModel = model.config.d_model;

  return (
    <StageFrame
      id="stage-2"
      index={2}
      title="Embeddings + Positional Encoding"
      subtitle="Soma exata do vetor semântico aprendido E[id] com o sinal senoidal fixo PE[pos], formando h₀."
      accentColor="#38BDF8"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Embedding + Positional Encoding',
          latex: 'h_0^{(p)} = E[t_p] + PE[p], \\quad PE_{p,2i}=\\sin\\!\\left(\\frac{p}{100^{2i/d}}\\right)',
          numeric: `Token: "${tokenLabel}" (id=${tokenId}, pos=${pos})\nE  = [${emb.map((v) => fmtNum(v, decimals, true)).join(', ')}]\nPE = [${pe.map((v) => fmtNum(v, decimals, true)).join(', ')}]\nh0 = [${h0.map((v) => fmtNum(v, decimals, true)).join(', ')}]`,
          resultLabel: `h₀ (${dModel}d)`,
          note: `Base senoidal reduzida (pe_base=${model.config.pe_base}) para que todas as ${dModel} dimensões oscilem de forma distinta dentro de ${model.config.maxSeqLen} posições.`,
        })
      }
      badge={`pe_base=${model.config.pe_base} · pos=${pos}`}
    >
      {/* Seletor rápido de token */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {tokens.map((tok, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectToken?.(i);
            }}
            className={`rounded-[6px] border px-2 py-1 font-mono text-[11px] transition-colors ${
              i === pos
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#F4F4F5]'
                : 'border-white/10 bg-white/[0.03] text-[#A1A1AA] hover:border-white/25'
            }`}
          >
            <span className="mr-1 text-[#71717A] tabular-nums">{i}</span>
            {tokenizer.prettyToken(tok)}
          </button>
        ))}
      </div>

      {/* Três faixas bipolares com 100% das dimensões */}
      <div className="space-y-2.5">
        <VectorBarRow
          label={`E[${tokenId}] · "${tokenLabel}"`}
          vec={emb}
          maxAbs={maxAbs}
          decimals={decimals}
          colorHint="#38BDF8"
          onInspect={(d, val) =>
            onOpenFormula({
              title: `Embedding E[${tokenId}, d${d}]`,
              latex: `E[\\text{id}, d] = \\text{parâmetro treinável (weight tying com } W_{lm}\\text{)}`,
              numeric: `Token: "${tokenLabel}" (id=${tokenId})\nDimensão: d${d}\nE[${tokenId}][${d}] = ${fmtNum(val, 6, true)}\nPE[${pos}][${d}] = ${fmtNum(pe[d], 6, true)}\nh0[${pos}][${d}] = ${fmtNum(h0[d], 6, true)}`,
              resultLabel: fmtNum(val, decimals, true),
            })
          }
        />
        <VectorBarRow
          label={`PE[${pos}] · senoidal fixa`}
          vec={pe}
          maxAbs={maxAbs}
          decimals={decimals}
          colorHint="#FBBF24"
          onInspect={(d, val) =>
            onOpenFormula({
              title: `Positional Encoding PE[${pos}, d${d}]`,
              latex:
                d % 2 === 0
                  ? `PE_{p,${d}} = \\sin\\!\\left(\\frac{${pos}}{${model.config.pe_base}^{${d}/${dModel}}}\\right)`
                  : `PE_{p,${d}} = \\cos\\!\\left(\\frac{${pos}}{${model.config.pe_base}^{${d - 1}/${dModel}}}\\right)`,
              numeric: `pos = ${pos}\ndim = ${d} (${d % 2 === 0 ? 'seno' : 'cosseno'})\nPE[${pos}][${d}] = ${fmtNum(val, 6, true)}`,
              resultLabel: fmtNum(val, decimals, true),
            })
          }
        />
        <VectorBarRow
          label={`h₀[${pos}] = E[${tokenId}] + PE[${pos}]`}
          vec={h0}
          maxAbs={maxAbs}
          decimals={decimals}
          colorHint="#F4F4F5"
        />
      </div>

      {/* Ondas senoidais + Mapa PCA 2D lado a lado */}
      <div className="mt-4 grid gap-3 xl:grid-cols-2">
        <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-3">
          <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
            <span className="text-[#E4E4E7]">Curvas senoidais PE (todas as {dModel}d)</span>
            <span className="text-[#FBBF24] tabular-nums">pos = {pos}</span>
          </div>
          <svg viewBox="0 0 420 200" className="h-[240px] w-full rounded-[8px] border border-white/[0.06] bg-[#08080b]">
            <line x1="28" y1="100" x2="404" y2="100" stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
            {Array.from({ length: dModel }, (_, d) => {
              const pts = model.peTable.map((row, p) => {
                const x = 28 + (p / Math.max(1, model.config.maxSeqLen - 1)) * 376;
                const y = 100 - row[d] * 76;
                return `${x},${y}`;
              });
              const hueColor = d % 2 === 0 ? '#38BDF8' : '#FB7185';
              const opacity = 0.28 + (1 - d / dModel) * 0.65;
              return (
                <polyline
                  key={d}
                  fill="none"
                  stroke={hueColor}
                  strokeOpacity={opacity}
                  strokeWidth={d < 2 ? 1.8 : 1.1}
                  points={pts.join(' ')}
                />
              );
            })}
            {/* Linha vertical na posição atual */}
            {(() => {
              const x = 28 + (pos / Math.max(1, model.config.maxSeqLen - 1)) * 376;
              return (
                <g>
                  <line x1={x} y1="14" x2={x} y2="186" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x={x} y="12" fill="#FBBF24" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                    p{pos}
                  </text>
                </g>
              );
            })()}
          </svg>
        </div>

        <EmbeddingPCAPlot
          embeddingMatrix={model.getParams().E}
          vocabSize={model.vocabSize}
          dModel={dModel}
          tokenizer={tokenizer}
          activeTokenIds={trace.tokenIds}
        />
      </div>
    </StageFrame>
  );
}
