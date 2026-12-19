import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export const TOUR_STOPS = [
  {
    stage: 1,
    title: '1. Tokenização BPE em ação',
    body: 'Veja os caracteres da frase se fundindo passo a passo segundo o rank aprendido localmente sobre o corpus em português.',
  },
  {
    stage: 4,
    title: '2. Negação na atenção causal',
    body: 'Na frase "esse app não ficou bom", observe os arcos âmbar conectando o último token até "não" e "bom" através da máscara causal.',
  },
  {
    stage: 4,
    title: '3. Cabeça 1 vs Cabeça 2',
    body: 'Alterne para "Lado a lado" e teste silenciar uma cabeça para medir o efeito causal imediato com Ghost Diff.',
  },
  {
    stage: 6,
    title: '4. Logit Lens por camada',
    body: 'Projete h₀, h₁ e h₂ diretamente no vocabulário para ver como a previsão amadurece camada a camada.',
  },
  {
    stage: 7,
    title: '5. Corte Top-P e Entropia',
    body: 'Arraste Temperatura, Top-K e Top-P para ver os tokens eliminados em tempo real e a mudança da entropia de Shannon em bits.',
  },
  {
    stage: 8,
    title: '6. Backpropagation ao vivo',
    body: 'Escolha o alvo desejado e dispare 1 ou 10 passos de Backprop para ver os gradientes reais percorrendo a rede no sentido inverso.',
  },
];

export function TourOverlay({ active, step, onPrev, onNext, onClose }) {
  if (!active) return null;
  const current = TOUR_STOPS[step] || TOUR_STOPS[0];

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-50 w-[min(360px,calc(100vw-32px))]">
      <div className="prisma-dock-glass pointer-events-auto rounded-[14px] border-[#FBBF24]/40 p-4 shadow-2xl">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FBBF24]">
            Tour guiado · {step + 1}/{TOUR_STOPS.length}
          </span>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#71717A] hover:bg-white/10 hover:text-[#F4F4F5]"
            aria-label="Fechar tour"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="font-display text-sm font-medium text-[#F4F4F5]">{current.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{current.body}</p>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1">
            {TOUR_STOPS.map((_, i) => (
              <span
                key={i}
                className="h-1 w-4 rounded-full transition-colors"
                style={{ backgroundColor: i === step ? '#FBBF24' : 'rgba(255,255,255,0.14)' }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onPrev}
              disabled={step <= 0}
              className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/10 text-[#E4E4E7] disabled:opacity-30"
              aria-label="Parada anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={step >= TOUR_STOPS.length - 1 ? onClose : onNext}
              className="flex h-7 items-center gap-1 rounded-[6px] bg-[#FBBF24] px-2.5 text-xs font-medium text-[#060608] hover:bg-[#FCD34D]"
            >
              <span>{step >= TOUR_STOPS.length - 1 ? 'Concluir' : 'Próximo'}</span>
              {step < TOUR_STOPS.length - 1 && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
