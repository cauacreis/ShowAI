import React, { useMemo, useState } from 'react';
import { GitCompare, X } from 'lucide-react';
import { INTENT_LABELS } from '../../ai/config.js';
import { fmtNum, INTENT_COLORS } from '../../utils/colorScale.js';

export function CompareModal({ open, onClose, model, tokenizer, initialA, temperature, topK, topP }) {
  const [textA, setTextA] = useState(initialA || 'esse app ficou muito bom');
  const [textB, setTextB] = useState('esse app não ficou bom');

  const compare = useMemo(() => {
    if (!open || !model || !tokenizer) return null;
    const encA = tokenizer.encodeWithTrace(textA, { addBos: true, addEos: false, maxSeqLen: model.config.maxSeqLen });
    const encB = tokenizer.encodeWithTrace(textB, { addBos: true, addEos: false, maxSeqLen: model.config.maxSeqLen });
    const resA = model.forward(encA.ids, { temperature, topK, topP, seed: 42 });
    const resB = model.forward(encB.ids, { temperature, topK, topP, seed: 42 });
    return { encA, encB, resA, resB };
  }, [open, model, tokenizer, textA, textB, temperature, topK, topP]);

  if (!open || !compare) return null;

  const { resA, resB } = compare;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Duelo de frases"
    >
      <div className="prisma-dock-glass flex max-h-[88dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-[16px] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <GitCompare className="h-4 w-4 text-[#FBBF24]" />
            <div>
              <h2 className="font-display text-base font-medium text-[#F4F4F5]">
                Duelo de probabilidades (A vs B)
              </h2>
              <p className="text-[11px] text-[#71717A]">
                Compare pares mínimos contrastivos para ver a inversão real de intenção e entropia.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-white/10 text-[#A1A1AA] hover:bg-white/10 hover:text-[#F4F4F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-[#38BDF8]">
                Frase A
              </label>
              <input
                value={textA}
                onChange={(e) => setTextA(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-[#38BDF8]/35 bg-black/50 px-3 font-mono text-xs text-[#F4F4F5]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-[#FB7185]">
                Frase B
              </label>
              <input
                value={textB}
                onChange={(e) => setTextB(e.target.value)}
                className="h-9 w-full rounded-[8px] border border-[#FB7185]/35 bg-black/50 px-3 font-mono text-xs text-[#F4F4F5]"
              />
            </div>
          </div>

          <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-4">
            <div className="mb-3 flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#F4F4F5]">Δ Probabilidade de Intenção (B − A)</span>
              <span className="text-[#71717A] tabular-nums">
                H(A)={fmtNum(resA.entropyIntent, 2)}b · H(B)={fmtNum(resB.entropyIntent, 2)}b
              </span>
            </div>

            <div className="space-y-3">
              {INTENT_LABELS.map((lbl, idx) => {
                const pA = resA.probsIntent[idx];
                const pB = resB.probsIntent[idx];
                const diff = pB - pA;
                return (
                  <div key={lbl} className="space-y-1 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[#E4E4E7]">{lbl}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-[#38BDF8]">A {(pA * 100).toFixed(1)}%</span>
                        <span className="text-[#FB7185]">B {(pB * 100).toFixed(1)}%</span>
                        <span
                          className="w-16 text-right font-medium"
                          style={{ color: diff >= 0 ? '#34D399' : '#FB7185' }}
                        >
                          {diff >= 0 ? '+' : ''}
                          {(diff * 100).toFixed(1)}pp
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-[#38BDF8]"
                          style={{ width: `${Math.max(1, pA * 100)}%` }}
                        />
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(1, pB * 100)}%`,
                            backgroundColor: INTENT_COLORS[idx],
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 font-mono text-[11px] md:grid-cols-2 tabular-nums">
            <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.02] p-3">
              <div className="mb-1 text-[10px] text-[#38BDF8]">TOP-3 PRÓXIMO TOKEN (A)</div>
              {resA.trace.sampling.ranked.slice(0, 3).map((it) => (
                <div key={it.id} className="flex justify-between py-0.5">
                  <span className="text-[#F4F4F5]">{tokenizer.prettyToken(tokenizer.decodeToken(it.id))}</span>
                  <span className="text-[#A1A1AA]">{(resA.probsLM[it.id] * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
            <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.02] p-3">
              <div className="mb-1 text-[10px] text-[#FB7185]">TOP-3 PRÓXIMO TOKEN (B)</div>
              {resB.trace.sampling.ranked.slice(0, 3).map((it) => (
                <div key={it.id} className="flex justify-between py-0.5">
                  <span className="text-[#F4F4F5]">{tokenizer.prettyToken(tokenizer.decodeToken(it.id))}</span>
                  <span className="text-[#A1A1AA]">{(resB.probsLM[it.id] * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
