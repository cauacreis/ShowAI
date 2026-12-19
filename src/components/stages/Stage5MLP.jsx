import React, { useEffect, useState } from 'react';
import { Scissors, SlidersHorizontal } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { NeuralGraphCanvas } from '../canvas/NeuralGraphCanvas.jsx';
import { gelu, geluDeriv } from '../../ai/math.js';
import { fmtNum } from '../../utils/colorScale.js';

export function Stage5MLP({
  trace,
  tokens,
  tokenizer,
  model,
  selectedLayer,
  onSelectLayer,
  selectedTokenIdx,
  interventions,
  onToggleAblateNeuron,
  onEditWeight,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
  focusNeuronSignal = null,
}) {
  const [selectedNeuron, setSelectedNeuron] = useState(0);

  useEffect(() => {
    if (focusNeuronSignal && typeof focusNeuronSignal.idx === 'number') {
      setSelectedNeuron(focusNeuronSignal.idx);
    }
  }, [focusNeuronSignal]);
  if (!trace) return null;

  const layerIdx = Math.min(selectedLayer, trace.layers.length - 1);
  const layer = trace.layers[layerIdx];
  const pos = Math.min(selectedTokenIdx, trace.seqLen - 1);
  const dModel = model.config.d_model;
  const dFf = model.config.d_ff;
  const tokenLabel = tokenizer.prettyToken(tokens[pos] || '');

  const layerWeights = model.getParams().layers[layerIdx];
  const inVec = layer.ln2[pos].out;
  const preVec = layer.mlpPreAct[pos];
  const actVec = layer.mlpAct[pos];
  const outVec = layer.mlpOut[pos];

  const ablatedSet = new Set(
    (interventions?.ablatedNeurons || [])
      .filter((k) => k.startsWith(`${layerIdx}:`))
      .map((k) => Number(k.split(':')[1]))
  );

  const nIdx = Math.min(selectedNeuron, dFf - 1);
  const isAblated = ablatedSet.has(nIdx);
  const zVal = preVec[nIdx];
  const gVal = isAblated ? 0 : gelu(zVal);
  const gDeriv = isAblated ? 0 : geluDeriv(zVal);
  const b1Val = layerWeights.b1[nIdx];

  // Gráfico SVG da curva GELU + tangente no ponto exato (z, GELU(z))
  const svgW = 320;
  const svgH = 164;
  const xMin = -3.5;
  const xMax = 3.5;
  const yMin = -0.8;
  const yMax = 3.6;
  const mx = (x) => 28 + ((x - xMin) / (xMax - xMin)) * (svgW - 44);
  const my = (y) => svgH - 22 - ((y - yMin) / (yMax - yMin)) * (svgH - 34);

  const curvePoints = [];
  for (let i = 0; i <= 70; i++) {
    const x = xMin + (i / 70) * (xMax - xMin);
    curvePoints.push(`${mx(x)},${my(gelu(x))}`);
  }
  const clampedZ = Math.max(xMin, Math.min(xMax, zVal));
  const tangY = gelu(clampedZ);
  const tangX1 = Math.max(xMin, clampedZ - 1.0);
  const tangX2 = Math.min(xMax, clampedZ + 1.0);
  const tangD = geluDeriv(clampedZ);

  return (
    <StageFrame
      id="stage-5"
      index={5}
      title="Bloco Feed-Forward (MLP) + GELU"
      subtitle={`Grafo sináptico completo (${dModel}→${dFf}→${dModel}). Clique em qualquer neurônio para inspecionar pesos, curva GELU e ablação causal.`}
      accentColor="#38BDF8"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: `MLP L${layerIdx + 1} · Neurônio H${nIdx}`,
          latex: '\\text{GELU}(z) = 0.5z\\left(1 + \\tanh\\!\\left(\\sqrt{\\frac{2}{\\pi}}(z + 0.044715 z^3)\\right)\\right)',
          numeric:
            `Token: "${tokenLabel}" (pos=${pos})\n` +
            `z (pré-ativação) = ${fmtNum(zVal, 6, true)}\n` +
            `GELU(z)          = ${fmtNum(gVal, 6, true)}\n` +
            `GELU'(z)         = ${fmtNum(gDeriv, 6, true)}\n` +
            `Bias b₁[${nIdx}]     = ${fmtNum(b1Val, 6, true)}` +
            (isAblated ? '\n[NEURÔNIO ABLADO -> saída forçada em 0]' : ''),
          resultLabel: fmtNum(gVal, decimals, true),
        })
      }
      badge={`L${layerIdx + 1} · ${dModel}→${dFf}→${dModel}`}
    >
      {/* Seletor de camada */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
              Camada {lIdx + 1}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1">
          {Array.from({ length: dFf }, (_, j) => {
            const abl = ablatedSet.has(j);
            const sel = j === nIdx;
            return (
              <button
                key={j}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNeuron(j);
                }}
                className={`h-6 min-w-[28px] rounded-[5px] border px-1 font-mono text-[10px] transition-colors tabular-nums ${
                  abl
                    ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399] line-through'
                    : sel
                      ? 'border-[#FBBF24] bg-[#FBBF24]/15 text-[#FDE68A]'
                      : 'border-white/10 bg-white/[0.02] text-[#71717A] hover:text-[#E4E4E7]'
                }`}
              >
                H{j}
              </button>
            );
          })}
        </div>
      </div>

      {/* Layout principal: Grafo à esquerda + Inspetor do neurônio à direita */}
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <NeuralGraphCanvas
            inputVec={inVec}
            W1={layerWeights.W1}
            hiddenPre={preVec}
            hiddenAct={actVec}
            W2={layerWeights.W2}
            outputVec={outVec}
            ablatedSet={ablatedSet}
            selectedNeuron={nIdx}
            onSelectNeuron={setSelectedNeuron}
            reverseMode={reverseMode}
            dModel={dModel}
            dFf={dFf}
          />
          <p className="mt-1.5 font-mono text-[10px] text-[#71717A]">
            Passe o mouse para isolar um neurônio. Ciano = contribuição positiva (wᵢ·xᵢ &gt; 0) · Coral = negativa · Verde = ablado.
          </p>
        </div>

        {/* Inspetor de Neurônio + Curva GELU */}
        <div className="flex flex-col gap-3 rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5 xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                Neurônio selecionado
              </div>
              <div className="font-display text-base font-medium text-[#F4F4F5]">
                L{layerIdx + 1} · H{nIdx}{' '}
                {isAblated && (
                  <span className="ml-1 font-mono text-[11px] text-[#34D399]">(ablado)</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAblateNeuron?.(layerIdx, nIdx);
              }}
              className={`flex h-8 items-center gap-1.5 rounded-[7px] border px-2.5 font-mono text-[11px] font-medium transition-colors ${
                isAblated
                  ? 'border-[#34D399] bg-[#34D399] text-[#060608]'
                  : 'border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399] hover:bg-[#34D399]/20'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>{isAblated ? 'Reativar' : 'Ablar (zerar)'}</span>
            </button>
          </div>

          {/* Curva GELU SVG com tangente local */}
          <div className="rounded-[8px] border border-white/[0.06] bg-[#07070b] p-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] tabular-nums">
              <span className="text-[#A1A1AA]">
                z = <strong className="text-[#F4F4F5]">{fmtNum(zVal, decimals, true)}</strong>
              </span>
              <span className="text-[#A1A1AA]">
                GELU(z) = <strong className="text-[#38BDF8]">{fmtNum(gVal, decimals, true)}</strong>
              </span>
              <span className="text-[#A1A1AA]">
                f′(z) = <strong className="text-[#C084FC]">{fmtNum(gDeriv, decimals, true)}</strong>
              </span>
            </div>
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-[150px] w-full">
              <line x1={mx(xMin)} y1={my(0)} x2={mx(xMax)} y2={my(0)} stroke="rgba(255,255,255,0.12)" />
              <line x1={mx(0)} y1={my(yMin)} x2={mx(0)} y2={my(yMax)} stroke="rgba(255,255,255,0.12)" />
              <polyline
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                points={curvePoints.join(' ')}
              />
              {/* Tangente local */}
              <line
                x1={mx(tangX1)}
                y1={my(tangY + tangD * (tangX1 - clampedZ))}
                x2={mx(tangX2)}
                y2={my(tangY + tangD * (tangX2 - clampedZ))}
                stroke="#C084FC"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              {/* Ponto exato */}
              <circle
                cx={mx(clampedZ)}
                cy={my(tangY)}
                r="5"
                fill={isAblated ? '#34D399' : '#FBBF24'}
                stroke="#060608"
                strokeWidth="1.5"
              />
            </svg>
          </div>

          {/* Tabela de entradas, pesos e edição causal de bias */}
          <div className="max-h-[168px] overflow-y-auto rounded-[8px] border border-white/[0.06]">
            <table className="w-full border-collapse font-mono text-[10px] tabular-nums">
              <thead className="sticky top-0 bg-[#101015] text-[#71717A]">
                <tr className="border-b border-white/[0.08]">
                  <th className="px-2 py-1.5 text-left font-medium">Entrada</th>
                  <th className="px-2 py-1.5 text-right font-medium">xᵢ</th>
                  <th className="px-2 py-1.5 text-right font-medium">wᵢ</th>
                  <th className="px-2 py-1.5 text-right font-medium">xᵢ·wᵢ</th>
                </tr>
              </thead>
              <tbody>
                {inVec.map((xVal, i) => {
                  const wIdx = i * dFf + nIdx;
                  const wVal = layerWeights.W1[wIdx];
                  const prod = xVal * wVal;
                  return (
                    <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.03]">
                      <td className="px-2 py-1 text-[#71717A]">x{i}</td>
                      <td className="px-2 py-1 text-right text-[#D4D4D8]">{fmtNum(xVal, 2, true)}</td>
                      <td className="px-2 py-1 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditWeight?.({
                              key: `L${layerIdx}.W1`,
                              index: wIdx,
                              label: `L${layerIdx + 1}.W1[${i},${nIdx}]`,
                              original: wVal,
                            });
                          }}
                          className="inline-flex items-center gap-1 text-[#FBBF24] underline decoration-dotted underline-offset-2 hover:text-[#FDE68A]"
                          title="Editar este peso (Cirurgia Causal)"
                        >
                          <SlidersHorizontal className="h-2.5 w-2.5" />
                          <span>{fmtNum(wVal, 2, true)}</span>
                        </button>
                      </td>
                      <td
                        className="px-2 py-1 text-right font-medium"
                        style={{ color: prod >= 0 ? '#7DD3FC' : '#FDA4AF' }}
                      >
                        {fmtNum(prod, 2, true)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-white/[0.03]">
                  <td className="px-2 py-1.5 text-[#A1A1AA]">bias b₁</td>
                  <td className="px-2 py-1.5 text-right text-[#52525B]">1.00</td>
                  <td className="px-2 py-1.5 text-right text-[#A78BFA]">{fmtNum(b1Val, 2, true)}</td>
                  <td className="px-2 py-1.5 text-right text-[#A78BFA]">{fmtNum(b1Val, 2, true)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </StageFrame>
  );
}
