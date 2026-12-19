import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';

export function Stage0Input({ encoding, maxSeqLen, isActive, isTutorialFocus, reverseMode, onSelect, onOpenFormula, onOpenTutorial }) {
  if (!encoding) return null;

  return (
    <StageFrame
      id="stage-0"
      index={0}
      title="Entrada e normalização Unicode"
      subtitle="Texto bruto convertido para NFC, minúsculas e espaços colapsados antes da tokenização."
      accentColor="#F4F4F5"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Normalização Unicode & UTF-8',
          latex: '\\text{norm}(s) = \\text{collapse}(\\text{lower}(\\text{NFC}(s)))',
          numeric: `Original   : "${encoding.rawText}"\nNormalizado: "${encoding.normalized}"\nBytes UTF-8: ${encoding.utf8Bytes.length} bytes\nTokens     : ${encoding.originalLength} / ${maxSeqLen} máx`,
          resultLabel: `${encoding.utf8Bytes.length} bytes`,
          note: 'Acentos do português (como "ã" em "não" = 0xC3 0xA3) ocupam 2 bytes em UTF-8 e são preservados na normalização NFC.',
        })
      }
      badge={`${encoding.utf8Bytes.length} bytes UTF-8`}
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3.5">
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
            String original
          </div>
          <div className="font-mono text-sm text-[#F4F4F5] break-words">
            {encoding.rawText || ' '}
          </div>
        </div>

        <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3.5">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
            <span>Normalizada (NFC · lowercase)</span>
            <span className="tabular-nums text-[#A1A1AA]">
              {encoding.normalized.length} chars
            </span>
          </div>
          <div className="font-mono text-sm text-[#38BDF8] break-words">
            {encoding.normalized || ' '}
          </div>
        </div>
      </div>

      {/* Bytes UTF-8 */}
      <div className="mt-3 rounded-[10px] border border-white/[0.08] bg-black/35 p-3">
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
          <span>Sequência real de bytes UTF-8 (hex)</span>
          <span className="tabular-nums">{encoding.utf8Bytes.length} bytes</span>
        </div>
        <div className="flex flex-wrap gap-1 font-mono text-[11px] tabular-nums">
          {encoding.utf8Bytes.map((b, i) => {
            const isMulti = b >= 128;
            return (
              <span
                key={i}
                className={`rounded-[4px] border px-1.5 py-0.5 ${
                  isMulti
                    ? 'border-[#FBBF24]/35 bg-[#FBBF24]/10 text-[#FBBF24]'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#A1A1AA]'
                }`}
                title={isMulti ? 'Byte multibyte UTF-8 (acento/Unicode)' : `ASCII '${String.fromCharCode(b)}'`}
              >
                {b.toString(16).toUpperCase().padStart(2, '0')}
              </span>
            );
          })}
        </div>
      </div>

      {encoding.truncated && (
        <div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3 py-2 text-xs text-[#FDE68A]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Sequência truncada: a frase gerou {encoding.originalLength} tokens e foi limitada a{' '}
            <strong className="font-mono tabular-nums">{maxSeqLen}</strong> (`maxSeqLen`).
          </span>
        </div>
      )}
    </StageFrame>
  );
}
