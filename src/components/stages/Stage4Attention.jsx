import React, { useState } from 'react';
import { Lock, Volume2, VolumeX } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { attentionColor, divergingColor, fmtNum, maxAbsOf } from '../../utils/colorScale.js';
import { sonifier } from '../../audio/sonifier.js';

const SUBSTEPS = [
  { id: 'raw', label: '1. Q·Kᵀ' },
  { id: 'scaled', label: '2. ÷√d_h' },
  { id: 'masked', label: '3. Máscara −∞' },
  { id: 'weights', label: '4. Softmax' },
];

export function Stage4Attention({
  trace,
  tokens,
  tokenizer,
  model,
  selectedLayer,
  onSelectLayer,
  selectedTokenIdx,
  onSelectToken,
  interventions,
  onToggleMuteHead,
  baselineTrace,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
}) {
  const [headView, setHeadView] = useState('0'); // '0' | '1' | 'both'
  const [subStep, setSubStep] = useState('weights');
  const [hoveredCell, setHoveredCell] = useState(null); // { h, i, j }

  if (!trace) return null;

  const layerIdx = Math.min(selectedLayer, trace.layers.length - 1);
  const layer = trace.layers[layerIdx];
  const baseLayer = baselineTrace?.layers?.[layerIdx];
  const T = trace.seqLen;
  const dHead = model.config.d_head;
  const dModel = model.config.d_model;
  const sqrtDH = Math.sqrt(dHead);
  const mutedSet = new Set(interventions?.mutedHeads || []);
  const pos = Math.min(selectedTokenIdx, T - 1);

  const getMatrixForHead = (h) => {
    if (subStep === 'raw') return layer.scoresRaw[h];
    if (subStep === 'scaled') return layer.scoresScaled[h];
    if (subStep === 'masked') return layer.scoresMasked[h];
    return layer.attnWeights[h];
  };

  const inspectCell = (h, i, j) => {
    const hStart = h * dHead;
    const qSlice = layer.Q[i].slice(hStart, hStart + dHead);
    const kSlice = layer.K[j].slice(hStart, hStart + dHead);
    const terms = qSlice.map((qv, k) => `(${fmtNum(qv, decimals, true)} · ${fmtNum(kSlice[k], decimals, true)})`);
    const dotVal = layer.scoresRaw[h][i][j];
    const scaledVal = layer.scoresScaled[h][i][j];
    const maskedVal = layer.scoresMasked[h][i][j];
    const probVal = layer.attnWeights[h][i][j];
    const tokI = tokenizer.prettyToken(tokens[i]);
    const tokJ = tokenizer.prettyToken(tokens[j]);

    onOpenFormula({
      title: `Atenção L${layerIdx + 1}·H${h + 1} — "${tokI}" → "${tokJ}"`,
      latex: 'A_{i,j} = \\text{softmax}\\!\\left(\\frac{Q_i \\cdot K_j^\\top}{\\sqrt{d_{\\text{head}}}} + M_{i,j}\\right)',
      numeric:
        `Q_${i} · K_${j} =\n  ${terms.join(' +\n  ')}\n= ${fmtNum(dotVal, 5, true)}\n` +
        `÷ √${dHead} (${fmtNum(sqrtDH, 2)}) = ${fmtNum(scaledVal, 5, true)}\n` +
        `Após máscara = ${maskedVal === -Infinity ? '-∞ (bloqueado)' : fmtNum(maskedVal, 5, true)}\n` +
        `Softmax A[${i},${j}] = ${(probVal * 100).toFixed(2)}%`,
      resultLabel: j > i ? '0% (causal)' : `${(probVal * 100).toFixed(2)}%`,
      links: [
        { label: 'Estágio 3 · LN₁', stage: 3 },
        { label: 'Estágio 5 · MLP', stage: 5 },
      ],
    });
  };

  const renderHeadCard = (h) => {
    const isMuted = mutedSet.has(`${layerIdx}:${h}`);
    const mat = getMatrixForHead(h);
    const mAbs = subStep === 'weights' ? 1 : maxAbsOf(mat);
    const arcRowIdx = hoveredCell?.h === h ? hoveredCell.i : pos;
    const arcWeights = layer.attnWeights[h][arcRowIdx] || [];
    const svgW = Math.max(420, T * 62);
    const slotW = svgW / Math.max(1, T);

    return (
      <div
        key={h}
        className={`rounded-[12px] border bg-black/40 p-3.5 transition-colors ${
          isMuted ? 'border-[#34D399]/40' : 'border-white/[0.08]'
        }`}
      >
        {/* Cabeçalho da cabeça + botão silenciar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-[#FBBF24]">
              Cabeça L{layerIdx + 1}·H{h + 1}
            </span>
            <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
              dims [{h * dHead}..{h * dHead + dHead - 1}]
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMuteHead?.(layerIdx, h);
            }}
            className={`flex h-7 items-center gap-1.5 rounded-[6px] border px-2 font-mono text-[11px] transition-colors ${
              isMuted
                ? 'border-[#34D399] bg-[#34D399] font-medium text-[#060608]'
                : 'border-white/10 bg-white/[0.04] text-[#A1A1AA] hover:border-[#34D399]/50 hover:text-[#34D399]'
            }`}
            title="Cirurgia causal: zerar saída desta cabeça de atenção"
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{isMuted ? 'Silenciada' : 'Silenciar'}</span>
          </button>
        </div>

        {/* Arcos Bézier de atenção para a linha selecionada */}
        <div className="mb-3 overflow-x-auto rounded-[8px] border border-white/[0.06] bg-[#07070b] p-2">
          <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#71717A]">
            <span>
              Arcos saindo de <strong className="text-[#F4F4F5]">"{tokenizer.prettyToken(tokens[arcRowIdx])}"</strong> (p{arcRowIdx})
            </span>
            <span>Espessura = peso Softmax</span>
          </div>
          <svg viewBox={`0 0 ${svgW} 118`} className="h-[112px] w-full min-w-[340px]">
            {Array.from({ length: T }, (_, j) => {
              if (j > arcRowIdx) return null;
              const w = arcWeights[j] || 0;
              if (w < 0.01) return null;
              const x1 = (arcRowIdx + 0.5) * slotW;
              const x2 = (j + 0.5) * slotW;
              const dist = Math.abs(x1 - x2);
              const cy = Math.max(10, 82 - dist * 0.24);
              const cx = (x1 + x2) / 2;
              const isSelf = j === arcRowIdx;
              return isSelf ? (
                <circle
                  key={j}
                  cx={x1}
                  cy={74}
                  r={6 + w * 10}
                  fill="none"
                  stroke="#FBBF24"
                  strokeOpacity={Math.min(1, 0.2 + w * 0.9)}
                  strokeWidth={1 + w * 4}
                />
              ) : (
                <path
                  key={j}
                  d={`M ${x1} 84 Q ${cx} ${cy} ${x2} 84`}
                  fill="none"
                  stroke={reverseMode ? '#C084FC' : '#FBBF24'}
                  strokeOpacity={Math.min(1, 0.16 + w * 0.92)}
                  strokeWidth={1 + w * 5}
                  strokeLinecap="round"
                />
              );
            })}

            {tokens.map((tok, idx) => {
              const x = (idx + 0.5) * slotW;
              const isSrc = idx === arcRowIdx;
              const w = idx <= arcRowIdx ? arcWeights[idx] || 0 : 0;
              return (
                <g key={idx}>
                  <circle
                    cx={x}
                    cy={84}
                    r={isSrc ? 4.5 : 3}
                    fill={isSrc ? '#38BDF8' : w > 0.15 ? '#FBBF24' : '#3F3F46'}
                  />
                  <text
                    x={x}
                    y={104}
                    textAnchor="middle"
                    fill={isSrc ? '#F4F4F5' : idx <= arcRowIdx ? '#A1A1AA' : '#3F3F46'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tokenizer.prettyToken(tok).slice(0, 7)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Matriz Heatmap interativa */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[10px] tabular-nums">
            <thead>
              <tr>
                <th className="p-1 text-left text-[#52525B]">q \ k</th>
                {tokens.map((tok, j) => (
                  <th
                    key={j}
                    className={`p-1 text-center font-normal ${
                      hoveredCell?.h === h && hoveredCell?.j === j ? 'text-[#FBBF24]' : 'text-[#71717A]'
                    }`}
                  >
                    {tokenizer.prettyToken(tok).slice(0, 5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tokens.map((tokI, i) => (
                <tr key={i}>
                  <td
                    className={`whitespace-nowrap pr-2 text-right ${
                      hoveredCell?.h === h && hoveredCell?.i === i ? 'text-[#38BDF8]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {tokenizer.prettyToken(tokI).slice(0, 6)}
                  </td>
                  {tokens.map((_, j) => {
                    const maskedOut = j > i && (subStep === 'masked' || subStep === 'weights');
                    const val = mat[i][j];
                    const bg = maskedOut
                      ? '#0a0a0d'
                      : subStep === 'weights'
                        ? attentionColor(val, isMuted ? 0.25 : 1)
                        : divergingColor(val, mAbs, 0.85);
                    const isFocused = hoveredCell?.h === h && hoveredCell?.i === i && hoveredCell?.j === j;
                    return (
                      <td key={j} className="p-[1.5px]">
                        <button
                          type="button"
                          onMouseEnter={() => {
                            setHoveredCell({ h, i, j });
                            if (subStep === 'weights' && j <= i && val > 0.2) {
                              sonifier.playAttentionChime(val);
                            }
                          }}
                          onMouseLeave={() => setHoveredCell(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            inspectCell(h, i, j);
                          }}
                          className={`flex h-7 w-full min-w-[34px] items-center justify-center rounded-[4px] border transition-colors ${
                            isFocused ? 'border-white' : 'border-white/[0.04]'
                          }`}
                          style={{
                            backgroundColor: bg,
                            color: maskedOut
                              ? '#3F3F46'
                              : subStep === 'weights' && val > 0.58
                                ? '#060608'
                                : '#E4E4E7',
                          }}
                        >
                          {maskedOut ? (
                            <Lock className="h-2.5 w-2.5 opacity-60" />
                          ) : subStep === 'weights' ? (
                            `${Math.round(val * 100)}`
                          ) : (
                            fmtNum(val, 1)
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Soma termo a termo instantânea no hover */}
        <div className="mt-2.5 min-h-[34px] rounded-[7px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
          {hoveredCell?.h === h ? (
            (() => {
              const { i, j } = hoveredCell;
              const hs = h * dHead;
              const parts = [];
              for (let k = 0; k < dHead; k++) {
                parts.push(
                  `(${fmtNum(layer.Q[i][hs + k], 2, true)}·${fmtNum(layer.K[j][hs + k], 2, true)})`
                );
              }
              return (
                <span>
                  <strong className="text-[#F4F4F5]">
                    {tokenizer.prettyToken(tokens[i])}→{tokenizer.prettyToken(tokens[j])}:
                  </strong>{' '}
                  {parts.join(' + ')} ={' '}
                  <strong className="text-[#38BDF8]">{fmtNum(layer.scoresRaw[h][i][j], 3, true)}</strong>{' '}
                  → ÷{fmtNum(sqrtDH, 2)} →{' '}
                  <strong className="text-[#FBBF24]">
                    {j > i ? '-∞' : `${(layer.attnWeights[h][i][j] * 100).toFixed(1)}%`}
                  </strong>
                </span>
              );
            })()
          ) : (
            <span>Passe o mouse sobre qualquer célula para abrir o produto escalar Q·Kᵀ termo a termo. Clique para fixar no inspetor.</span>
          )}
        </div>
      </div>
    );
  };

  // Magnitudes residual vs atualização de atenção no token selecionado
  const xInVec = layer.xIn[pos];
  const projVec = layer.projOut[pos];
  const xMidVec = layer.residualAfterAttn[pos];
  const resNorm = Math.sqrt(xInVec.reduce((s, v) => s + v * v, 0));
  const updNorm = Math.sqrt(projVec.reduce((s, v) => s + v * v, 0));
  const baseMid = baseLayer?.residualAfterAttn?.[pos];

  return (
    <StageFrame
      id="stage-4"
      index={4}
      title="Multi-Head Causal Self-Attention"
      subtitle="Comparação direta das cabeças de atenção, máscara causal triangular e soma residual."
      accentColor="#FBBF24"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Multi-Head Causal Attention',
          latex: '\\text{MHA}(X) = [Z_0, Z_1] W_O, \\quad Z_h = \\text{softmax}\\!\\left(\\frac{Q_h K_h^\\top}{\\sqrt{d_h}} + M\\right) V_h',
          numeric: `Camada: L${layerIdx + 1}\nd_model = ${dModel}, n_heads = ${model.config.n_heads}, d_head = ${dHead}\n||x_in||₂   = ${fmtNum(resNorm, 4)}\n||Z·W_O||₂ = ${fmtNum(updNorm, 4)}`,
          resultLabel: `||upd||/||res|| = ${(updNorm / Math.max(1e-6, resNorm)).toFixed(2)}×`,
        })
      }
      badge={`L${layerIdx + 1} · ${model.config.n_heads} cabeças · d_h=${dHead}`}
    >
      {/* Controles: Camada, Cabeça, Sub-passo */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-[8px] border border-white/10 bg-black/40 p-0.5">
          {trace.layers.map((_, lIdx) => (
            <button
              key={lIdx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLayer(lIdx);
              }}
              className={`rounded-[6px] px-2.5 py-1 font-mono text-[11px] transition-colors ${
                layerIdx === lIdx ? 'bg-[#F4F4F5] text-[#060608]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              L{lIdx + 1}
            </button>
          ))}
        </div>

        <div className="flex rounded-[8px] border border-white/10 bg-black/40 p-0.5">
          {[
            { id: '0', label: 'H1' },
            { id: '1', label: 'H2' },
            { id: 'both', label: 'Lado a lado' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setHeadView(opt.id);
              }}
              className={`rounded-[6px] px-2.5 py-1 font-mono text-[11px] transition-colors ${
                headView === opt.id ? 'bg-[#FBBF24] text-[#060608]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap rounded-[8px] border border-white/10 bg-black/40 p-0.5">
          {SUBSTEPS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSubStep(st.id);
              }}
              className={`rounded-[6px] px-2 py-1 font-mono text-[11px] transition-colors ${
                subStep === st.id ? 'bg-white/15 text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#E4E4E7]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cabeças */}
      <div className={`grid gap-3 ${headView === 'both' ? 'xl:grid-cols-2' : 'grid-cols-1'}`}>
        {headView === 'both'
          ? [0, 1].map((h) => renderHeadCard(h))
          : renderHeadCard(Number(headView))}
      </div>

      {/* Concatenação & Adição Residual */}
      <div className="mt-4 rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <span className="text-[#E4E4E7]">
            Conexão residual pós-atenção — token #{pos} ("{tokenizer.prettyToken(tokens[pos])}")
          </span>
          <span className="text-[#71717A] tabular-nums">
            ||x_in||₂ = {fmtNum(resNorm, decimals)} · ||Z·W_O||₂ = {fmtNum(updNorm, decimals)}
          </span>
        </div>
        <div
          className="grid gap-1.5 font-mono text-[10px] tabular-nums"
          style={{ gridTemplateColumns: `repeat(${dModel}, minmax(0, 1fr))` }}
        >
          {xMidVec.map((val, d) => {
            const delta = baseMid ? val - baseMid[d] : null;
            return (
              <div
                key={d}
                className="rounded-[6px] border border-white/[0.07] bg-white/[0.02] p-1.5 text-center"
              >
                <div className="text-[9px] text-[#52525B]">d{d}</div>
                <div className="text-[#A1A1AA]">{fmtNum(xInVec[d], 2, true)}</div>
                <div className="text-[#FBBF24]">+{fmtNum(projVec[d], 2, true)}</div>
                <div
                  className="mt-0.5 border-t border-white/[0.07] pt-0.5 font-medium"
                  style={{ color: val >= 0 ? '#7DD3FC' : '#FDA4AF' }}
                >
                  {fmtNum(val, 2, true)}
                </div>
                {delta !== null && Math.abs(delta) > 1e-4 && (
                  <div className="text-[9px] text-[#34D399]">Δ{fmtNum(delta, 2, true)}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </StageFrame>
  );
}
