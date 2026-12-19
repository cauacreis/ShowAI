import React from 'react';
import { ArrowRight } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { fmtNum } from '../../utils/colorScale.js';

export function Stage6LogitLens({
  trace,
  tokenizer,
  decimals,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
}) {
  if (!trace?.logitLens) return null;

  const entries = Object.entries(trace.logitLens);
  const firstTopId = entries[0]?.[1]?.top?.[0]?.id;
  const lastTopId = entries[entries.length - 1]?.[1]?.top?.[0]?.id;
  const changed = firstTopId !== lastTopId;

  return (
    <StageFrame
      id="stage-6"
      index={6}
      title="Logit Lens — evolução por profundidade"
      subtitle="Projeção antecipada do estado residual intermediário (h₀, h₁, h₂) através de LN_f e W_lm = Eᵀ para revelar a mudança de hipótese."
      accentColor="#FBBF24"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Logit Lens',
          latex: '\\text{Lens}(h_\\ell) = \\text{softmax}\\!\\left(\\text{LN}_f(h_\\ell) \\cdot E^\\top + b_{lm}\\right)',
          numeric: entries
            .map(([k, st]) => {
              const t0 = st.top[0];
              return `${k.padEnd(7)} → "${tokenizer.prettyToken(tokenizer.decodeToken(t0.id))}" (${(t0.prob * 100).toFixed(1)}%, H=${fmtNum(st.entropy, decimals)} bits)`;
            })
            .join('\n'),
          resultLabel: changed ? 'Hipótese refinada' : 'Hipótese estável',
        })
      }
      badge={changed ? 'Mudança de hipótese detectada' : 'Hipótese consistente'}
    >
      <div className="grid gap-3 md:grid-cols-3">
        {entries.map(([key, st], idx) => (
          <div key={key} className="relative flex flex-col rounded-[12px] border border-white/[0.08] bg-black/40 p-3.5">
            <div className="mb-3 flex items-center justify-between border-b border-white/[0.07] pb-2">
              <span className="font-mono text-xs font-medium text-[#F4F4F5]">{st.label}</span>
              <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                H = {fmtNum(st.entropy, decimals)} b
              </span>
            </div>

            <div className="space-y-2">
              {st.top.map((item, rank) => {
                const tokLabel = tokenizer.prettyToken(tokenizer.decodeToken(item.id));
                const pct = item.prob * 100;
                const isWinner = rank === 0;
                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="text-[#52525B]">#{rank + 1}</span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 ${
                            isWinner
                              ? 'border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FDE68A]'
                              : 'border-white/[0.08] bg-white/[0.03] text-[#E4E4E7]'
                          }`}
                        >
                          {tokLabel}
                        </span>
                      </div>
                      <span className={isWinner ? 'font-medium text-[#F4F4F5]' : 'text-[#A1A1AA]'}>
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${Math.max(1.5, pct)}%`,
                          backgroundColor: isWinner ? '#FBBF24' : '#38BDF8',
                          opacity: isWinner ? 1 : 0.45,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {idx < entries.length - 1 && (
              <div className="pointer-events-none absolute -right-2.5 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0e0e12] text-[#71717A] md:flex">
                <ArrowRight className="h-3 w-3" />
              </div>
            )}
          </div>
        ))}
      </div>
    </StageFrame>
  );
}
