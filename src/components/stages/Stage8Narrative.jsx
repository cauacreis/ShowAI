import React, { useMemo, useState } from 'react';
import { ArrowUpRight, FastForward, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { generateNarrative } from '../../ai/narrative.js';
import { INTENT_LABELS } from '../../ai/config.js';
import { fmtNum } from '../../utils/colorScale.js';

export function Stage8Narrative({
  tokens,
  result,
  tokenizer,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenTutorial,
  onNavigateStage,
  onGenerateOne,
  onAutoComplete,
  generatedHistory,
  onInspectHistoryStep,
  activeHistoryIdx,
  onRunBackprop,
  backpropHistory,
  modelModified,
  onRestorePretrained,
}) {
  const [bpMode, setBpMode] = useState('intent');
  const [bpTargetIntent, setBpTargetIntent] = useState(1);
  const [bpLr, setBpLr] = useState(0.08);

  const narrative = useMemo(
    () => generateNarrative({ tokens, result, tokenizer, decimals }),
    [tokens, result, tokenizer, decimals]
  );

  if (!result) return null;

  const topLmId = result.trace.sampling.ranked[0]?.id ?? 0;

  return (
    <StageFrame
      id="stage-8"
      index={8}
      title="Narrativa, geração autorregressiva e fluxo reverso"
      subtitle="Explicação determinística gerada a partir do trace real, continuação token a token e Backpropagation ao vivo."
      accentColor={reverseMode ? '#C084FC' : '#34D399'}
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      badge={reverseMode ? 'Backprop ativo' : 'Autoregressivo real'}
    >
      {/* Narrativa derivada dos dados reais */}
      <div className="mb-4 rounded-[12px] border border-white/[0.08] bg-black/40 p-4">
        <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
          Síntese auditável da inferência
        </div>
        <p className="font-display text-base font-medium leading-snug text-[#F4F4F5]">
          {narrative.headline}
        </p>

        <div className="mt-3 grid gap-2.5 md:grid-cols-2">
          {narrative.items.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateStage?.(item.stage);
              }}
              className="group flex flex-col rounded-[9px] border border-white/[0.07] bg-white/[0.02] p-3 text-left transition-colors hover:border-[#38BDF8]/40"
            >
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#38BDF8]">
                <span>{item.tag}</span>
                <ArrowUpRight className="h-3 w-3 opacity-60 transition-opacity group-hover:opacity-100" />
              </div>
              <p className="text-xs leading-relaxed text-[#D4D4D8]">{item.text}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Geração Autorregressiva */}
        <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs font-medium text-[#F4F4F5]">
              Geração autorregressiva (loop real)
            </span>
            <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
              {tokens.length} tokens ativos
            </span>
          </div>
          <p className="mb-3 text-xs text-[#A1A1AA]">
            Usa exatamente os sliders ativos de Temperatura, Top-K e Top-P para sortear o próximo token e anexá-lo ao contexto.
          </p>

          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onGenerateOne?.();
              }}
              className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[#F4F4F5] px-3 text-xs font-medium text-[#060608] transition-colors hover:bg-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Gerar próximo token</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAutoComplete?.();
              }}
              className="flex h-8 items-center gap-1.5 rounded-[7px] border border-white/15 bg-white/[0.05] px-3 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-white/[0.1]"
            >
              <FastForward className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Auto-completar até &lt;EOS&gt;</span>
            </button>
          </div>

          {generatedHistory.length > 0 && (
            <div className="rounded-[8px] border border-white/[0.07] bg-[#07070b] p-2.5">
              <div className="mb-1.5 font-mono text-[10px] text-[#71717A]">
                Histórico da geração (clique para abrir o trace exato)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {generatedHistory.map((step, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectHistoryStep?.(i);
                    }}
                    className={`rounded-[5px] border px-2 py-1 font-mono text-[11px] transition-colors ${
                      activeHistoryIdx === i
                        ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                        : 'border-white/10 bg-white/[0.03] text-[#E4E4E7] hover:border-white/25'
                    }`}
                  >
                    +{tokenizer.prettyToken(tokenizer.decodeToken(step.tokenId))}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Fluxo Reverso (Backpropagation ao vivo) */}
        <div
          className={`rounded-[12px] border p-4 transition-colors ${
            reverseMode ? 'border-[#C084FC]/50 bg-[#C084FC]/[0.06]' : 'border-white/[0.08] bg-black/40'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-[#C084FC]">
              Fluxo reverso (Backpropagation ao vivo)
            </span>
            {modelModified && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRestorePretrained?.();
                }}
                className="flex h-6 items-center gap-1 rounded-[5px] border border-white/15 bg-white/[0.05] px-2 font-mono text-[10px] text-[#E4E4E7] hover:bg-white/[0.1]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restaurar pesos</span>
              </button>
            )}
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select
              value={bpMode}
              onChange={(e) => setBpMode(e.target.value)}
              className="h-8 rounded-[7px] border border-white/15 bg-[#0c0c11] px-2 font-mono text-[11px] text-[#F4F4F5]"
            >
              <option value="intent">Alvo: Intenção</option>
              <option value="lm">Alvo: Próximo token</option>
              <option value="both">Ambos (Loss combinada)</option>
            </select>

            {(bpMode === 'intent' || bpMode === 'both') && (
              <select
                value={bpTargetIntent}
                onChange={(e) => setBpTargetIntent(Number(e.target.value))}
                className="h-8 rounded-[7px] border border-white/15 bg-[#0c0c11] px-2 font-mono text-[11px] text-[#F4F4F5]"
              >
                {INTENT_LABELS.map((lbl, idx) => (
                  <option key={lbl} value={idx}>
                    {lbl}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA] tabular-nums">
              <span>η={bpLr.toFixed(2)}</span>
              <input
                type="range"
                min={0.01}
                max={0.25}
                step={0.01}
                value={bpLr}
                onChange={(e) => setBpLr(Number(e.target.value))}
                className="prisma-slider w-20"
              />
            </div>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRunBackprop?.({
                  steps: 1,
                  mode: bpMode,
                  intentTargetId: bpTargetIntent,
                  lmTargetId: topLmId,
                  lr: bpLr,
                });
              }}
              className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[#C084FC] px-3 text-xs font-medium text-[#060608] transition-colors hover:bg-[#D8B4FE]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Backprop: 1 passo</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRunBackprop?.({
                  steps: 10,
                  mode: bpMode,
                  intentTargetId: bpTargetIntent,
                  lmTargetId: topLmId,
                  lr: bpLr,
                });
              }}
              className="flex h-8 items-center gap-1.5 rounded-[7px] border border-[#C084FC]/45 bg-[#C084FC]/15 px-3 text-xs font-medium text-[#E9D5FF] transition-colors hover:bg-[#C084FC]/25"
            >
              <span>10 passos</span>
            </button>
          </div>

          {/* Telemetria do último backprop + sparkline SVG de Loss */}
          {backpropHistory.length > 0 && (
            <div className="space-y-2 rounded-[8px] border border-[#C084FC]/25 bg-[#09080d] p-2.5 font-mono text-[10.5px] tabular-nums">
              {(() => {
                const last = backpropHistory[backpropHistory.length - 1];
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#E9D5FF]">
                      <span>
                        Loss: {fmtNum(last.lossBefore, 4)} →{' '}
                        <strong className="text-[#34D399]">{fmtNum(last.lossAfter, 4)}</strong>
                      </span>
                      <span>
                        ||∇||₂ = <strong>{fmtNum(last.gradNorm, 4)}</strong>
                        {last.clipped ? ' (clipped)' : ''}
                      </span>
                    </div>

                    {/* Sparkline Loss */}
                    <svg viewBox="0 0 300 44" className="h-10 w-full">
                      {(() => {
                        const vals = backpropHistory.map((h) => h.lossAfter);
                        const minV = Math.min(...vals) * 0.9;
                        const maxV = Math.max(...vals, minV + 0.05) * 1.05;
                        const pts = vals
                          .map((v, i) => {
                            const x = vals.length === 1 ? 150 : 8 + (i / (vals.length - 1)) * 284;
                            const y = 38 - ((v - minV) / (maxV - minV)) * 32;
                            return `${x},${y}`;
                          })
                          .join(' ');
                        return <polyline fill="none" stroke="#C084FC" strokeWidth="2" points={pts} />;
                      })()}
                    </svg>

                    {/* Top-4 pesos mais alterados */}
                    <div className="space-y-0.5 text-[10px] text-[#A1A1AA]">
                      {last.weightDeltas.slice(0, 4).map((wd, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-[#E4E4E7]">
                            {wd.key}[{wd.index}]
                          </span>
                          <span>
                            {fmtNum(wd.before, 3, true)} → {fmtNum(wd.after, 3, true)}{' '}
                            <span className="text-[#C084FC]">
                              (∇={fmtNum(wd.grad, 3, true)})
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </StageFrame>
  );
}
