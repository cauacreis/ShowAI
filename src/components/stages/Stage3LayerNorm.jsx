import React, { useState } from 'react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { fmtNum, maxAbsOf } from '../../utils/colorScale.js';

export function Stage3LayerNorm({
  trace,
  tokens,
  tokenizer,
  selectedTokenIdx,
  selectedLayer,
  onSelectLayer,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
}) {
  const [sublayer, setSublayer] = useState('ln1'); // ln1 | ln2 | lnFinal
  if (!trace) return null;

  const pos = Math.min(selectedTokenIdx, trace.seqLen - 1);
  const tokenLabel = tokenizer.prettyToken(tokens[pos] || '');
  const layer = trace.layers[Math.min(selectedLayer, trace.layers.length - 1)];

  const beforeVec =
    sublayer === 'ln1'
      ? layer.xIn[pos]
      : sublayer === 'ln2'
        ? layer.residualAfterAttn[pos]
        : trace.layers[trace.layers.length - 1].residualAfterMlp[pos];

  const lnObj =
    sublayer === 'ln1'
      ? layer.ln1[pos]
      : sublayer === 'ln2'
        ? layer.ln2[pos]
        : trace.lnFinal[pos];

  const afterVec = lnObj.out;
  const maxAbs = maxAbsOf([beforeVec, afterVec]);

  return (
    <StageFrame
      id="stage-3"
      index={3}
      title="Pre-LayerNorm e estatísticas"
      subtitle="Recentralização em média zero e variância unitária antes de aplicar os parâmetros aprendidos γ e β."
      accentColor="#38BDF8"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: `LayerNorm (${sublayer === 'lnFinal' ? 'LN_f' : `L${selectedLayer + 1}·${sublayer.toUpperCase()}`})`,
          latex: '\\hat{x} = \\frac{x - \\mu}{\\sqrt{\\sigma^2 + \\varepsilon}}, \\quad y = \\gamma \\odot \\hat{x} + \\beta',
          numeric: `Token: "${tokenLabel}" (pos=${pos})\nμ  = ${fmtNum(lnObj.mean, 6, true)}\nσ² = ${fmtNum(lnObj.variance, 6)}\nσ  = ${fmtNum(lnObj.std, 6)}\nγ  = [${lnObj.gamma.map((v) => fmtNum(v, 3, true)).join(', ')}]\nβ  = [${lnObj.beta.map((v) => fmtNum(v, 3, true)).join(', ')}]`,
          resultLabel: `μ=${fmtNum(lnObj.mean, decimals, true)} · σ=${fmtNum(lnObj.std, decimals)}`,
        })
      }
      badge={`μ=${fmtNum(lnObj.mean, decimals, true)} · σ²=${fmtNum(lnObj.variance, decimals)}`}
    >
      {/* Seletores */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-[8px] border border-white/10 bg-black/40 p-0.5">
          {trace.layers.map((_, lIdx) => (
            <button
              key={lIdx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLayer(lIdx);
                if (sublayer === 'lnFinal') setSublayer('ln1');
              }}
              className={`rounded-[6px] px-2.5 py-1 font-mono text-[11px] transition-colors ${
                selectedLayer === lIdx && sublayer !== 'lnFinal'
                  ? 'bg-[#F4F4F5] text-[#060608]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Camada {lIdx + 1}
            </button>
          ))}
        </div>

        <div className="flex rounded-[8px] border border-white/10 bg-black/40 p-0.5">
          {[
            { id: 'ln1', label: 'LN₁ (pré-atenção)' },
            { id: 'ln2', label: 'LN₂ (pré-MLP)' },
            { id: 'lnFinal', label: 'LN_f (final)' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSublayer(opt.id);
              }}
              className={`rounded-[6px] px-2.5 py-1 font-mono text-[11px] transition-colors ${
                sublayer === opt.id
                  ? 'bg-[#38BDF8] text-[#060608]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex gap-3 font-mono text-[11px] tabular-nums">
          <span className="text-[#71717A]">
            μ = <strong className="text-[#F4F4F5]">{fmtNum(lnObj.mean, decimals, true)}</strong>
          </span>
          <span className="text-[#71717A]">
            σ² = <strong className="text-[#F4F4F5]">{fmtNum(lnObj.variance, decimals)}</strong>
          </span>
          <span className="text-[#71717A]">
            σ = <strong className="text-[#38BDF8]">{fmtNum(lnObj.std, decimals)}</strong>
          </span>
        </div>
      </div>

      {/* Comparativo antes vs depois em todas as dimensões */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse font-mono text-[11px] tabular-nums">
          <thead>
            <tr className="border-b border-white/10 text-[#71717A]">
              <th className="py-2 text-left font-medium">Dim</th>
              <th className="py-2 text-right font-medium">Antes (x)</th>
              <th className="w-[34%] px-4 py-2 text-center font-medium">
                Recentralização (cinza = antes · ciano/coral = depois)
              </th>
              <th className="py-2 text-right font-medium">Normalizado (x̂)</th>
              <th className="py-2 text-right font-medium">γ</th>
              <th className="py-2 text-right font-medium">β</th>
              <th className="py-2 text-right font-medium">Saída (y)</th>
            </tr>
          </thead>
          <tbody>
            {beforeVec.map((val, d) => {
              const beforePct = (val / maxAbs) * 46;
              const afterPct = (afterVec[d] / maxAbs) * 46;
              return (
                <tr key={d} className="border-b border-white/[0.05] hover:bg-white/[0.02]">
                  <td className="py-2 text-[#71717A]">d{d}</td>
                  <td className="py-2 text-right text-[#A1A1AA]">{fmtNum(val, decimals, true)}</td>
                  <td className="px-4 py-2">
                    <div className="relative h-5 rounded-[4px] bg-black/50">
                      <div className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
                      {/* Barra antes (discreta) */}
                      <div
                        className="absolute top-1 h-1.5 rounded-full bg-white/30"
                        style={{
                          left: beforePct >= 0 ? '50%' : `${50 + beforePct}%`,
                          width: `${Math.abs(beforePct)}%`,
                        }}
                      />
                      {/* Barra depois (cor semântica) */}
                      <div
                        className="absolute bottom-1 h-1.5 rounded-full"
                        style={{
                          left: afterPct >= 0 ? '50%' : `${50 + afterPct}%`,
                          width: `${Math.abs(afterPct)}%`,
                          backgroundColor: afterVec[d] >= 0 ? '#38BDF8' : '#FB7185',
                        }}
                      />
                    </div>
                  </td>
                  <td className="py-2 text-right text-[#D4D4D8]">{fmtNum(lnObj.xHat[d], decimals, true)}</td>
                  <td className="py-2 text-right text-[#FBBF24]">{fmtNum(lnObj.gamma[d], decimals, true)}</td>
                  <td className="py-2 text-right text-[#A78BFA]">{fmtNum(lnObj.beta[d], decimals, true)}</td>
                  <td
                    className="py-2 text-right font-medium"
                    style={{ color: afterVec[d] >= 0 ? '#7DD3FC' : '#FDA4AF' }}
                  >
                    {fmtNum(afterVec[d], decimals, true)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </StageFrame>
  );
}
