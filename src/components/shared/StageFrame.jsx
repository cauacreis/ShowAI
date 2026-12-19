import React from 'react';
import { Calculator, HelpCircle } from 'lucide-react';

export function StageFrame({
  id,
  index,
  title,
  subtitle,
  accentColor = '#38BDF8',
  isActive,
  isTutorialFocus = false,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
  badge,
  children,
}) {
  return (
    <section
      id={id}
      onClick={onSelect}
      className={`prisma-panel scroll-mt-[72px] p-5 transition-[border-color,box-shadow] duration-200 lg:p-6 ${
        reverseMode
          ? 'border-[#C084FC]/30'
          : isTutorialFocus
            ? 'border-[#38BDF8]/65 ring-1 ring-[#38BDF8]/25'
            : isActive
              ? 'border-white/25'
              : 'border-white/[0.08]'
      }`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border font-mono text-xs font-medium tabular-nums"
            style={{
              borderColor: isActive ? `${accentColor}66` : 'rgba(255,255,255,0.12)',
              backgroundColor: isActive ? `${accentColor}1A` : 'rgba(255,255,255,0.03)',
              color: isActive ? accentColor : '#A1A1AA',
            }}
          >
            {index}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-medium tracking-tight text-[#F4F4F5]">
                {title}
              </h2>
              {badge && (
                <span className="rounded-[5px] border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenTutorial && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenTutorial();
              }}
              className="flex h-7 items-center gap-1 rounded-[7px] border border-white/10 bg-white/[0.02] px-2 font-mono text-[10.5px] text-[#71717A] transition-colors hover:border-[#38BDF8]/40 hover:text-[#7DD3FC]"
              title="Entender esta etapa no Tutorial"
            >
              <HelpCircle className="h-3 w-3" strokeWidth={1.6} />
              <span className="hidden sm:inline">Entender</span>
            </button>
          )}
          {onOpenFormula && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFormula();
              }}
              className="flex h-7 shrink-0 items-center gap-1.5 rounded-[7px] border border-white/10 bg-white/[0.03] px-2.5 font-mono text-[11px] text-[#A1A1AA] transition-colors hover:border-[#38BDF8]/40 hover:text-[#38BDF8]"
            >
              <Calculator className="h-3 w-3" strokeWidth={1.6} />
              <span>Equação</span>
            </button>
          )}
        </div>
      </div>

      {children}
    </section>
  );
}
