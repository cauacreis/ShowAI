import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';

const SPEEDS = [
  { label: '0.25x', value: 0.25, ms: 3200 },
  { label: '0.5x', value: 0.5, ms: 1800 },
  { label: '1x', value: 1, ms: 1100 },
  { label: '2x', value: 2, ms: 550 },
  { label: 'Instantâneo', value: 0, ms: 120 },
];

export function TimeTravelDock({
  activeStage,
  maxStage = 8,
  onStageChange,
  isPlaying,
  onTogglePlay,
  speed,
  onSpeedChange,
  flops,
  durationMs,
  reverseMode,
  onExitReverseMode,
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3">
      <div
        className={`prisma-dock-glass pointer-events-auto flex w-full max-w-[960px] flex-wrap items-center gap-3 rounded-[12px] px-3 py-2 shadow-2xl sm:flex-nowrap ${
          reverseMode ? 'border-[#C084FC]/45' : ''
        }`}
      >
        {/* Controles de reprodução */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => onStageChange(Math.max(0, activeStage - 1))}
            disabled={activeStage <= 0}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-white/10 bg-white/[0.04] text-[#E4E4E7] transition-colors hover:bg-white/[0.1] disabled:opacity-35"
            title="Estágio anterior (←)"
            aria-label="Estágio anterior"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
          </button>

          <button
            onClick={onTogglePlay}
            className={`flex h-8 items-center gap-1.5 rounded-[7px] px-3 text-xs font-medium transition-colors ${
              reverseMode
                ? 'bg-[#C084FC] text-[#060608] hover:bg-[#D8B4FE]'
                : 'bg-[#F4F4F5] text-[#060608] hover:bg-white'
            }`}
            title="Reproduzir / Pausar (Espaço)"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={2} />
            ) : (
              <Play className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            <span className="hidden sm:inline">{isPlaying ? 'Pausar' : 'Play'}</span>
          </button>

          <button
            onClick={() => onStageChange(Math.min(maxStage, activeStage + 1))}
            disabled={activeStage >= maxStage}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-white/10 bg-white/[0.04] text-[#E4E4E7] transition-colors hover:bg-white/[0.1] disabled:opacity-35"
            title="Próximo estágio (→)"
            aria-label="Próximo estágio"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Scrubber */}
        <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
          <span className="font-mono text-[11px] font-medium text-[#F4F4F5] tabular-nums whitespace-nowrap">
            {reverseMode ? 'REV ' : ''}E{activeStage}/{maxStage}
          </span>
          <input
            type="range"
            min={0}
            max={maxStage}
            step={1}
            value={activeStage}
            onChange={(e) => onStageChange(Number(e.target.value))}
            className="prisma-slider flex-1"
            aria-label="Linha do tempo dos estágios"
          />
        </div>

        {/* Velocidade */}
        <div className="hidden items-center gap-1 rounded-[7px] border border-white/10 bg-white/[0.03] p-0.5 md:flex">
          {SPEEDS.map((sp) => (
            <button
              key={sp.label}
              onClick={() => onSpeedChange(sp.value)}
              className={`rounded-[5px] px-1.5 py-1 font-mono text-[10px] transition-colors tabular-nums ${
                speed === sp.value
                  ? 'bg-white/15 text-[#F4F4F5]'
                  : 'text-[#71717A] hover:text-[#E4E4E7]'
              }`}
            >
              {sp.label === 'Instantâneo' ? 'Inst' : sp.label}
            </button>
          ))}
        </div>

        {/* Telemetria real */}
        <div className="hidden items-center gap-2.5 border-l border-white/10 pl-3 font-mono text-[11px] text-[#71717A] lg:flex tabular-nums">
          <span>
            <strong className="font-medium text-[#E4E4E7]">
              {(flops?.total ?? 0).toLocaleString('pt-BR')}
            </strong>{' '}
            FLOPs
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-medium text-[#38BDF8]">
              {(durationMs ?? 0).toFixed(2)}
            </strong>{' '}
            ms
          </span>
        </div>

        {reverseMode && (
          <button
            onClick={onExitReverseMode}
            className="flex h-7 items-center gap-1 rounded-[6px] border border-[#C084FC]/40 bg-[#C084FC]/15 px-2 font-mono text-[11px] text-[#E9D5FF] transition-colors hover:bg-[#C084FC]/25"
            title="Sair do modo reverso"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Forward</span>
          </button>
        )}
      </div>
    </div>
  );
}

export { SPEEDS };
