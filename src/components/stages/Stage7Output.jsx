import React from 'react';
import { GitCompare } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { INTENT_LABELS } from '../../ai/config.js';
import { fmtNum, INTENT_COLORS } from '../../utils/colorScale.js';

function EntropyGauge({ label, value, maxValue, color, decimals }) {
  const ratio = maxValue > 0 ? Math.min(1, value / maxValue) : 0;
  const radius = 28;
  const circ = 2 * Math.PI * radius;
  const dash = circ * ratio;
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-white/[0.08] bg-black/40 p-3">
      <svg width="70" height="70" viewBox="0 0 70 70" className="shrink-0 -rotate-90">
        <circle cx="35" cy="35" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
        <circle
          cx="35"
          cy="35"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="min-w-0 font-mono tabular-nums">
        <div className="text-[10px] uppercase tracking-[0.12em] text-[#71717A]">{label}</div>
        <div className="text-base font-semibold text-[#F4F4F5]">
          {fmtNum(value, decimals)} <span className="text-[11px] font-normal text-[#71717A]">bits</span>
        </div>
        <div className="text-[10px] text-[#71717A]">
          máx {fmtNum(maxValue, 2)} bits ({(ratio * 100).toFixed(0)}%)
        </div>
      </div>
    </div>
  );
}

export function Stage7Output({
  result,
  baselineResult,
  tokenizer,
  temperature,
  topK,
  topP,
  onTemperatureChange,
  onTopKChange,
  onTopPChange,
  onOpenCompare,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
}) {
  if (!result?.trace?.sampling) return null;

  const { ranked, kept, cutoffRank } = result.trace.sampling;
  const top12 = ranked.slice(0, 12);
  const vocabSize = result.probsLM.length;
  const hasGhost = Boolean(baselineResult);

  return (
    <StageFrame
      id="stage-7"
      index={7}
      title="Logits, amostragem e intenção"
      subtitle="Distribuição completa do vocabulário, controles Temp/Top-K/Top-P em tempo real, intenção (6 classes) e entropia de Shannon."
      accentColor="#38BDF8"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Softmax com Temperatura & Entropia',
          latex: 'p_i = \\frac{e^{(z_i - z_{\\max})/T}}{\\sum_j e^{(z_j - z_{\\max})/T}}, \\quad H = -\\sum_i p_i \\log_2(p_i + \\varepsilon)',
          numeric:
            `Temperatura T = ${fmtNum(temperature, 2)}\n` +
            `Top-K         = ${topK}\n` +
            `Top-P         = ${fmtNum(topP, 2)} (cutoff rank: #${cutoffRank})\n` +
            `H(LM)         = ${fmtNum(result.entropyLM, decimals)} / ${fmtNum(result.maxEntropyLM, 2)} bits\n` +
            `H(Intenção)   = ${fmtNum(result.entropyIntent, decimals)} / ${fmtNum(result.maxEntropyIntent, 2)} bits`,
          resultLabel: `H=${fmtNum(result.entropyLM, decimals)} bits`,
        })
      }
      badge={`V=${vocabSize} · cutoff #${cutoffRank}`}
    >
      {/* Controles de decodificação em tempo real */}
      <div className="mb-4 grid gap-3 rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5 md:grid-cols-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#A1A1AA]">Temperatura (T)</span>
            <strong className="text-[#38BDF8]">{fmtNum(temperature, 2)}</strong>
          </div>
          <input
            type="range"
            min={0.05}
            max={2.5}
            step={0.05}
            value={temperature}
            onChange={(e) => onTemperatureChange(Number(e.target.value))}
            className="prisma-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#A1A1AA]">Top-K</span>
            <strong className="text-[#FBBF24]">{topK}</strong>
          </div>
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            value={topK}
            onChange={(e) => onTopKChange(Number(e.target.value))}
            className="prisma-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
            <span className="text-[#A1A1AA]">Top-P (Nucleus)</span>
            <strong className="text-[#34D399]">{fmtNum(topP, 2)}</strong>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.02}
            value={topP}
            onChange={(e) => onTopPChange(Number(e.target.value))}
            className="prisma-slider w-full"
          />
        </div>
      </div>

      {/* Espectro completo do vocabulário (~240 barras finas) */}
      <div className="mb-4 rounded-[10px] border border-white/[0.08] bg-[#07070b] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span className="uppercase tracking-[0.12em] text-[#71717A]">
            Espectro completo do vocabulário ({vocabSize} tokens)
          </span>
          <span className="text-[#A1A1AA] tabular-nums">
            Token amostrado (seed atual):{' '}
            <strong className="text-[#34D399]">
              "{tokenizer.prettyToken(tokenizer.decodeToken(result.sampledTokenId))}"
            </strong>
          </span>
        </div>
        <div className="flex h-11 items-end gap-[1px] overflow-hidden">
          {result.baseProbsLM.map((p, id) => {
            const isKept = kept[id] === 1;
            const isSampled = id === result.sampledTokenId;
            const hPct = Math.max(3, Math.min(100, Math.pow(p, 0.45) * 100));
            return (
              <div
                key={id}
                className="flex-1 rounded-t-[1px]"
                style={{
                  height: `${hPct}%`,
                  backgroundColor: isSampled ? '#34D399' : isKept ? '#38BDF8' : 'rgba(113,113,122,0.3)',
                }}
                title={`${tokenizer.prettyToken(tokenizer.decodeToken(id))} (#${id}): ${(p * 100).toFixed(2)}%`}
              />
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* Top-12 LM Head */}
        <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between font-mono text-[11px]">
            <span className="font-medium text-[#F4F4F5]">Top-12 próximo token (LM Head · W_lm = Eᵀ)</span>
            <span className="text-[#71717A] tabular-nums">Corte Top-P: #{cutoffRank}</span>
          </div>
          <div className="space-y-1.5">
            {top12.map((item, rank) => {
              const isKept = kept[item.id] === 1;
              const isSampled = item.id === result.sampledTokenId;
              const renormP = result.probsLM[item.id];
              const baseP = baselineResult ? baselineResult.probsLM[item.id] : null;
              const deltaP = baseP !== null ? renormP - baseP : null;
              const showCutoffLine = rank === cutoffRank - 1 && cutoffRank < 12;
              return (
                <React.Fragment key={item.id}>
                  <div className={`flex items-center gap-2.5 font-mono text-[11px] tabular-nums ${isKept ? '' : 'opacity-45'}`}>
                    <span className="w-5 text-right text-[#52525B]">{rank + 1}</span>
                    <span
                      className={`w-24 truncate rounded-[4px] border px-1.5 py-0.5 ${
                        isSampled
                          ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]'
                          : isKept
                            ? 'border-white/10 bg-white/[0.04] text-[#F4F4F5]'
                            : 'border-white/[0.06] bg-white/[0.02] text-[#71717A] line-through'
                      }`}
                    >
                      {tokenizer.prettyToken(tokenizer.decodeToken(item.id))}
                    </span>

                    <div className="relative h-3 flex-1 overflow-hidden rounded-[3px] bg-white/[0.05]">
                      {hasGhost && baseP > 0 && (
                        <div
                          className="absolute inset-y-0 left-0 border-r border-dashed border-[#34D399]/70 bg-white/10"
                          style={{ width: `${Math.max(1, baseP * 100)}%` }}
                        />
                      )}
                      <div
                        className="relative h-full rounded-[3px] transition-[width] duration-200"
                        style={{
                          width: `${Math.max(isKept ? 1.5 : 0.8, (isKept ? renormP : item.baseProb) * 100)}%`,
                          backgroundColor: isSampled ? '#34D399' : isKept ? '#38BDF8' : '#52525B',
                        }}
                      />
                    </div>

                    <span className="w-16 text-right text-[#71717A]">
                      z={fmtNum(item.logit, 2, true)}
                    </span>
                    <span className="w-14 text-right text-[#E4E4E7]">
                      {isKept ? `${(renormP * 100).toFixed(1)}%` : 'cortado'}
                    </span>
                    {hasGhost && deltaP !== null && Math.abs(deltaP) > 0.002 && (
                      <span className="w-12 text-right text-[10px] text-[#34D399]">
                        {deltaP > 0 ? '+' : ''}
                        {(deltaP * 100).toFixed(1)}
                      </span>
                    )}
                  </div>
                  {showCutoffLine && (
                    <div className="flex items-center gap-2 py-0.5 font-mono text-[9.5px] text-[#34D399]">
                      <div className="h-px flex-1 border-t border-dashed border-[#34D399]/50" />
                      <span>Linha de corte Top-P / Top-K</span>
                      <div className="h-px flex-1 border-t border-dashed border-[#34D399]/50" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Intent Head + Gauges de Entropia */}
        <div className="flex flex-col gap-3 xl:col-span-5">
          <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium text-[#F4F4F5]">
                Cabeça de Intenção (6 classes)
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCompare?.();
                }}
                className="flex h-7 items-center gap-1.5 rounded-[6px] border border-white/10 bg-white/[0.04] px-2 font-mono text-[10.5px] text-[#E4E4E7] transition-colors hover:border-[#FBBF24]/50 hover:text-[#FBBF24]"
              >
                <GitCompare className="h-3 w-3" />
                <span>Comparar frase</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {INTENT_LABELS.map((label, idx) => {
                const p = result.probsIntent[idx];
                const logit = result.logitsIntent[idx];
                const baseP = baselineResult ? baselineResult.probsIntent[idx] : null;
                const delta = baseP !== null ? p - baseP : null;
                const isWinner = p === Math.max(...result.probsIntent);
                return (
                  <div key={label} className="space-y-1 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className={isWinner ? 'font-medium text-[#F4F4F5]' : 'text-[#A1A1AA]'}>
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#52525B]">z={fmtNum(logit, 2, true)}</span>
                        <span className={isWinner ? 'font-medium text-[#F4F4F5]' : 'text-[#A1A1AA]'}>
                          {(p * 100).toFixed(1)}%
                        </span>
                        {hasGhost && delta !== null && Math.abs(delta) > 0.002 && (
                          <span className="text-[10px] text-[#34D399]">
                            {delta > 0 ? '+' : ''}
                            {(delta * 100).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      {hasGhost && (
                        <div
                          className="absolute inset-y-0 left-0 border-r border-dashed border-[#34D399]"
                          style={{ width: `${Math.max(1, baseP * 100)}%` }}
                        />
                      )}
                      <div
                        className="relative h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.max(1.2, p * 100)}%`,
                          backgroundColor: INTENT_COLORS[idx],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <EntropyGauge
              label="Entropia próximo token"
              value={result.entropyLM}
              maxValue={result.maxEntropyLM}
              color="#38BDF8"
              decimals={decimals}
            />
            <EntropyGauge
              label="Entropia intenção"
              value={result.entropyIntent}
              maxValue={result.maxEntropyIntent}
              color="#FBBF24"
              decimals={decimals}
            />
          </div>
        </div>
      </div>
    </StageFrame>
  );
}
