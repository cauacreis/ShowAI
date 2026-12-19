import React, { useState, useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { fmtNum } from '../../utils/colorScale.js';

export function WeightPatchPopover({ target, currentValue, onApply, onClose }) {
  const [val, setVal] = useState(currentValue ?? 0);

  useEffect(() => {
    setVal(currentValue ?? 0);
  }, [target?.key, target?.index, currentValue]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="prisma-dock-glass w-full max-w-[340px] rounded-[14px] border-[#34D399]/40 p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#34D399]">
              Cirurgia causal · editar peso
            </div>
            <div className="font-mono text-sm font-medium text-[#F4F4F5]">{target.label}</div>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/10 text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between font-mono text-[11px] tabular-nums">
          <span className="text-[#71717A]">Original: {fmtNum(target.original, 4, true)}</span>
          <span className="font-medium text-[#34D399]">Novo: {fmtNum(val, 4, true)}</span>
        </div>

        <input
          type="range"
          min={-3.5}
          max={3.5}
          step={0.02}
          value={val}
          onChange={(e) => {
            const next = Number(e.target.value);
            setVal(next);
            onApply(target.key, target.index, next, target.original);
          }}
          className="prisma-slider mb-4 w-full"
        />

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setVal(0);
              onApply(target.key, target.index, 0, target.original);
            }}
            className="flex-1 rounded-[7px] border border-white/10 bg-white/[0.04] py-1.5 font-mono text-[11px] text-[#E4E4E7] hover:bg-white/[0.09]"
          >
            Zerar (0.00)
          </button>
          <button
            onClick={() => {
              setVal(target.original);
              onApply(target.key, target.index, target.original, target.original);
            }}
            className="flex items-center justify-center gap-1 rounded-[7px] border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Original</span>
          </button>
        </div>
      </div>
    </div>
  );
}
