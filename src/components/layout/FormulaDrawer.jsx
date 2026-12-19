import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import { MathFormula } from '../shared/MathFormula.jsx';

export function FormulaDrawer({ entry, onClose, onNavigateStage }) {
  const [copiedMode, setCopiedMode] = useState(null);

  if (!entry) return null;

  const copyText = (text, mode) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 1500);
  };

  return (
    <aside
      aria-label="Inspetor matemático"
      className="prisma-dock-glass fixed right-3 top-[68px] z-50 flex max-h-[calc(100dvh-152px)] w-[min(390px,calc(100vw-24px))] flex-col overflow-hidden rounded-[14px] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/[0.09] px-4 py-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#38BDF8]">
            Inspetor matemático
          </div>
          <h3 className="font-display text-sm font-medium text-[#F4F4F5]">
            {entry.title}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/10 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#F4F4F5]"
          aria-label="Fechar inspetor matemático"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {/* Equação simbólica via KaTeX local */}
        {entry.latex && (
          <div className="rounded-[10px] border border-white/[0.08] bg-black/50 p-3">
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
              Fórmula simbólica
            </div>
            <div className="overflow-x-auto py-1 text-[#F4F4F5]">
              <MathFormula latex={entry.latex} display />
            </div>
          </div>
        )}

        {/* Substituição numérica exata */}
        {entry.numeric && (
          <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.03] p-3">
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
              Substituição exata
            </div>
            <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-[#E4E4E7] tabular-nums">
              {entry.numeric}
            </pre>
          </div>
        )}

        {/* Resultado escalar destacado */}
        {entry.resultLabel !== undefined && (
          <div className="flex items-center justify-between rounded-[10px] border border-[#38BDF8]/25 bg-[#38BDF8]/[0.07] px-3 py-2.5">
            <span className="font-mono text-[11px] text-[#7DD3FC]">Resultado</span>
            <span className="font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
              {entry.resultLabel}
            </span>
          </div>
        )}

        {/* Links para tensores de origem */}
        {entry.links && entry.links.length > 0 && (
          <div>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
              Tensores de origem
            </div>
            <div className="flex flex-wrap gap-1.5">
              {entry.links.map((link, idx) => (
                <button
                  key={idx}
                  onClick={() => onNavigateStage?.(link.stage)}
                  className="inline-flex items-center gap-1 rounded-[6px] border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-[#D4D4D8] transition-colors hover:border-[#38BDF8]/40 hover:text-[#38BDF8]"
                >
                  <span>{link.label}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          </div>
        )}

        {entry.note && (
          <p className="leading-relaxed text-[#A1A1AA]">{entry.note}</p>
        )}
      </div>

      {/* Ações de cópia */}
      <div className="flex items-center gap-2 border-t border-white/[0.09] px-4 py-2.5">
        <button
          onClick={() => copyText(entry.latex || entry.numeric || '', 'latex')}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-white/10 bg-white/[0.04] py-1.5 font-mono text-[11px] text-[#E4E4E7] transition-colors hover:bg-white/[0.09]"
        >
          {copiedMode === 'latex' ? (
            <Check className="h-3.5 w-3.5 text-[#34D399]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#71717A]" />
          )}
          <span>{copiedMode === 'latex' ? 'Copiado' : 'Copiar LaTeX'}</span>
        </button>
        <button
          onClick={() =>
            copyText(
              JSON.stringify(
                { title: entry.title, latex: entry.latex, numeric: entry.numeric, result: entry.resultLabel },
                null,
                2
              ),
              'json'
            )
          }
          className="flex flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-white/10 bg-white/[0.04] py-1.5 font-mono text-[11px] text-[#E4E4E7] transition-colors hover:bg-white/[0.09]"
        >
          {copiedMode === 'json' ? (
            <Check className="h-3.5 w-3.5 text-[#34D399]" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[#71717A]" />
          )}
          <span>{copiedMode === 'json' ? 'Copiado' : 'Copiar JSON'}</span>
        </button>
      </div>
    </aside>
  );
}
