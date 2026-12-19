import React, { useState, useRef, useEffect } from 'react';
import {
  Activity,
  BookOpen,
  Box,
  Compass,
  Download,
  FileJson,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';

export function Header({
  paramCount,
  config,
  viewMode,
  onViewModeChange,
  decimals,
  onDecimalsChange,
  soundEnabled,
  onToggleSound,
  onOpenAudit,
  onStartTour,
  onOpenTutorial,
  tutorialOpen,
  onExportJson,
  onExportPng,
  interventionCount,
  modelModified,
}) {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setExportOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="prisma-header-glass sticky top-0 z-40 w-full">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 lg:px-6">
        {/* Marca + Specs reais */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-white/20 bg-white/[0.06]"
              aria-hidden="true"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <polygon points="7,1.5 12.5,11.5 1.5,11.5" stroke="#F4F4F5" strokeWidth="1.2" />
                <line x1="7" y1="1.5" x2="7" y2="11.5" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.85" />
              </svg>
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-[#F4F4F5]">
              PRISMA
            </span>
          </div>

          <div className="hidden items-center gap-2 border-l border-white/10 pl-3 font-mono text-[11px] text-[#71717A] xl:flex tabular-nums">
            <span>{paramCount.toLocaleString('pt-BR')} params</span>
            <span aria-hidden="true">·</span>
            <span>{config.n_layers}L/{config.n_heads}H</span>
            <span aria-hidden="true">·</span>
            <span>d={config.d_model}</span>
            <span aria-hidden="true">·</span>
            <span>offline</span>
          </div>

          {interventionCount > 0 && (
            <span className="hidden items-center gap-1.5 rounded-[6px] border border-[#34D399]/35 bg-[#34D399]/10 px-2 py-0.5 font-mono text-[11px] text-[#34D399] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
              Cirurgia ativa ({interventionCount})
            </span>
          )}

          {modelModified && (
            <span className="hidden items-center gap-1.5 rounded-[6px] border border-[#C084FC]/35 bg-[#C084FC]/10 px-2 py-0.5 font-mono text-[11px] text-[#C084FC] md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC]" />
              Pesos alterados
            </span>
          )}
        </div>

        {/* Seletor de visualização central */}
        <div
          className="flex items-center rounded-[8px] border border-white/10 bg-white/[0.03] p-0.5"
          role="tablist"
          aria-label="Modo de visualização"
        >
          <button
            role="tab"
            aria-selected={viewMode === 'clinical'}
            onClick={() => onViewModeChange('clinical')}
            className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'clinical'
                ? 'bg-[#F4F4F5] text-[#060608]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">Pipeline clínico</span>
            <span className="sm:hidden">Pipeline</span>
          </button>
          <button
            role="tab"
            aria-selected={viewMode === 'xray'}
            onClick={() => onViewModeChange('xray')}
            className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'xray'
                ? 'bg-[#F4F4F5] text-[#060608]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Box className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">Raio-X isométrico</span>
            <span className="sm:hidden">Raio-X</span>
          </button>
        </div>

        {/* Controles compactos à direita */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenTutorial}
            className={`flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition-colors ${
              tutorialOpen
                ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#7DD3FC]'
                : 'border-white/10 bg-white/[0.03] text-[#E4E4E7] hover:border-white/25 hover:bg-white/[0.07]'
            }`}
            title="Abrir tutorial guiado passo a passo"
            aria-pressed={tutorialOpen}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={1.6} />
            <span className="hidden md:inline">Tutorial</span>
          </button>

          <button
            onClick={onStartTour}
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-white/25 hover:bg-white/[0.07]"
            title="Iniciar tour guiado de 60 segundos"
          >
            <Compass className="h-3.5 w-3.5 text-[#FBBF24]" strokeWidth={1.6} />
            <span className="hidden md:inline">Tour 60s</span>
          </button>

          <button
            onClick={onOpenAudit}
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-white/25 hover:bg-white/[0.07]"
            title="Abrir auditoria matemática do modelo"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={1.6} />
            <span className="hidden md:inline">Auditoria</span>
          </button>

          {/* Casas decimais */}
          <div
            className="hidden items-center rounded-[8px] border border-white/10 bg-white/[0.03] p-0.5 lg:flex"
            aria-label="Casas decimais"
          >
            {[2, 4, 6].map((d) => (
              <button
                key={d}
                onClick={() => onDecimalsChange(d)}
                className={`h-6 w-6 rounded-[5px] font-mono text-[11px] transition-colors tabular-nums ${
                  decimals === d
                    ? 'bg-white/15 text-[#F4F4F5]'
                    : 'text-[#71717A] hover:text-[#D4D4D8]'
                }`}
                title={`Exibir ${d} casas decimais`}
              >
                {d}
              </button>
            ))}
          </div>

          <button
            onClick={onToggleSound}
            className={`flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors ${
              soundEnabled
                ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                : 'border-white/10 bg-white/[0.03] text-[#71717A] hover:border-white/25 hover:text-[#E4E4E7]'
            }`}
            title={soundEnabled ? 'Silenciar sonificação procedural' : 'Ativar sonificação procedural (Web Audio)'}
            aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
          </button>

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setExportOpen((o) => !o)}
              className="flex h-8 items-center gap-1.5 rounded-[8px] border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-white/25 hover:bg-white/[0.07]"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
            >
              <Download className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
              <span className="hidden lg:inline">Exportar</span>
            </button>

            {exportOpen && (
              <div
                role="menu"
                className="prisma-dock-glass absolute right-0 mt-2 w-52 rounded-[10px] p-1 shadow-xl"
              >
                <button
                  role="menuitem"
                  onClick={() => {
                    onExportJson();
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-xs text-[#E4E4E7] transition-colors hover:bg-white/[0.08]"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={1.6} />
                  <div>
                    <div className="font-medium">Trace completo (.json)</div>
                    <div className="text-[11px] text-[#71717A]">Todos os tensores e métricas</div>
                  </div>
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    onExportPng();
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-xs text-[#E4E4E7] transition-colors hover:bg-white/[0.08]"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#FBBF24]" strokeWidth={1.6} />
                  <div>
                    <div className="font-medium">Snapshot editorial (.png)</div>
                    <div className="text-[11px] text-[#71717A]">Card 2× com heatmap e saída</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Micro barra de status só em mobile/tablet se houver intervenção */}
      {(interventionCount > 0 || modelModified) && (
        <div className="flex items-center gap-3 border-t border-white/[0.06] px-4 py-1 font-mono text-[11px] sm:hidden">
          <Activity className="h-3 w-3 text-[#34D399]" />
          {interventionCount > 0 && (
            <span className="text-[#34D399]">Cirurgia ({interventionCount})</span>
          )}
          {modelModified && (
            <span className="text-[#C084FC]">Pesos alterados</span>
          )}
        </div>
      )}
    </header>
  );
}
