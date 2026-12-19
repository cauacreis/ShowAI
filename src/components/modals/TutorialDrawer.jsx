import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { MathFormula } from '../shared/MathFormula.jsx';
import { GLOSSARY } from '../../ai/tutorialContent.js';

/**
 * TutorialDrawer — Painel lateral dockável à direita (~380px em desktop)
 * e bottom sheet rolável em telas menores (<lg).
 * Nunca sobrepõe o ResidualBus à esquerda nem bloqueia o TimeTravelDock inferior.
 */
export function TutorialDrawer({
  open,
  lessons,
  lessonIdx,
  depth,
  onDepthChange,
  onSelectLesson,
  onClose,
  completedSet,
  onResetProgress,
  onOpenFormula,
  onRunExperiment,
  experimentFeedback,
  onFocusBackprop,
  hasActiveUndo,
  onUndoExperiment,
}) {
  const [activeGlossaryKey, setActiveGlossaryKey] = useState(null);
  const [checkAnswer, setCheckAnswer] = useState(null);

  useEffect(() => {
    setActiveGlossaryKey(null);
    setCheckAnswer(null);
  }, [lessonIdx]);

  if (!open || !lessons || lessons.length === 0) return null;

  const lesson = lessons[Math.min(lessonIdx, lessons.length - 1)];
  const total = lessons.length;
  const completedCount = completedSet ? completedSet.size : 0;
  const progressPct = Math.round((completedCount / total) * 100);
  const activeGlossary = activeGlossaryKey ? GLOSSARY[activeGlossaryKey] : null;

  return (
    <aside
      aria-label="Tutorial interativo passo a passo"
      className={[
        'prisma-dock-glass fixed z-40 flex flex-col overflow-hidden shadow-2xl transition-transform duration-200',
        // Mobile / Tablet: bottom sheet acima do dock
        'inset-x-2 bottom-[78px] max-h-[62dvh] rounded-[14px]',
        // Desktop (lg+): drawer lateral direito enxuto, sem sobrepor header nem dock
        'lg:inset-x-auto lg:bottom-[86px] lg:right-4 lg:top-[68px] lg:max-h-none lg:w-[372px] xl:w-[392px]',
      ].join(' ')}
    >
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-2 border-b border-white/[0.09] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#38BDF8]">
            <BookOpen className="h-3 w-3 shrink-0" strokeWidth={1.7} />
            <span>Tutorial · {lesson.index + 1}/{total}</span>
          </div>
          <h3 className="mt-0.5 truncate font-display text-sm font-medium text-[#F4F4F5]">
            {lesson.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-white/10 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#F4F4F5]"
          aria-label="Fechar tutorial"
          title="Fechar tutorial (Esc)"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Barra de progresso + seletor de profundidade */}
      <div className="space-y-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex rounded-[7px] border border-white/10 bg-black/40 p-0.5"
            role="tablist"
            aria-label="Nível de explicação"
          >
            {[
              { id: 'beginner', label: 'Iniciante' },
              { id: 'technical', label: 'Técnico' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={depth === opt.id}
                onClick={() => onDepthChange(opt.id)}
                className={`rounded-[5px] px-2.5 py-1 font-mono text-[10.5px] transition-colors ${
                  depth === opt.id
                    ? 'bg-[#F4F4F5] font-medium text-[#060608]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px] text-[#71717A] tabular-nums">
            <span>{progressPct}% visto</span>
            <button
              type="button"
              onClick={onResetProgress}
              className="rounded-[4px] p-1 text-[#71717A] transition-colors hover:bg-white/10 hover:text-[#E4E4E7]"
              title="Reiniciar progresso do tutorial"
              aria-label="Reiniciar progresso"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Trilha de progresso por lição */}
        <div className="flex gap-1" aria-label="Progresso das 11 lições">
          {lessons.map((l, i) => {
            const done = completedSet?.has(i);
            const active = i === lessonIdx;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLesson(i)}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  backgroundColor: active
                    ? lesson.accentColor
                    : done
                      ? 'rgba(52, 211, 153, 0.5)'
                      : 'rgba(255, 255, 255, 0.12)',
                }}
                title={`${i}. ${l.shortLabel}`}
                aria-label={`Ir para lição ${i}: ${l.shortLabel}`}
              />
            );
          })}
        </div>
      </div>

      {/* Corpo rolável com os 4 blocos fixos curtos */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
        {/* Bloco 1 — Em 1 frase */}
        <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-3">
          <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
            1 · Em 1 frase
          </div>
          <p className="font-display text-[13.5px] font-medium leading-snug text-[#F4F4F5]">
            {lesson.oneLiner}
          </p>
        </div>

        {/* Bloco 2 — O que acontece por dentro */}
        <div className="rounded-[10px] border border-white/[0.08] bg-black/35 p-3">
          <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
            2 · O que acontece por dentro
          </div>
          <p className="leading-relaxed text-[#D4D4D8]">
            {depth === 'technical' ? lesson.inside.technical : lesson.inside.beginner}
          </p>

          {depth === 'technical' && lesson.latex && (
            <div className="mt-2.5 rounded-[8px] border border-white/[0.07] bg-[#07070b] p-2">
              <div className="overflow-x-auto py-0.5 text-[11px] text-[#F4F4F5]">
                <MathFormula latex={lesson.latex} display />
              </div>
              {lesson.formulaPayload && (
                <button
                  type="button"
                  onClick={() => onOpenFormula?.(lesson.formulaPayload)}
                  className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] text-[#38BDF8] hover:underline"
                >
                  <Calculator className="h-3 w-3" />
                  <span>Abrir no Formula Drawer</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bloco 3 — Acontecendo agora no seu texto */}
        <div className="rounded-[10px] border border-white/[0.08] bg-black/35 p-3">
          <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#FBBF24]">
            3 · Acontecendo agora no seu texto
          </div>
          <div className="grid grid-cols-1 gap-1.5 font-mono text-[11px] tabular-nums">
            {lesson.liveMetrics.map((m, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-[6px] border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5"
              >
                <span className="truncate text-[#A1A1AA]">{m.label}</span>
                <span className="shrink-0 font-medium text-[#F4F4F5]">{m.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bloco 4 — Experimente você mesmo */}
        <div className="rounded-[10px] border border-[#34D399]/30 bg-[#34D399]/[0.06] p-3">
          <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#34D399]">
            <FlaskConical className="h-3 w-3" />
            <span>4 · Experimente você mesmo</span>
          </div>
          <p className="mb-2.5 text-[11.5px] leading-relaxed text-[#D1FAE5]">
            {lesson.experiment.hint}
          </p>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onRunExperiment?.(lesson.experiment.id)}
              className="flex h-8 items-center gap-1.5 rounded-[7px] bg-[#34D399] px-3 font-mono text-[11px] font-medium text-[#060608] transition-colors hover:bg-[#6EE7B7]"
            >
              <span>{lesson.experiment.label}</span>
            </button>

            {lesson.id === 'cirurgia_backprop' && (
              <button
                type="button"
                onClick={onFocusBackprop}
                className="flex h-8 items-center gap-1 rounded-[7px] border border-[#C084FC]/45 bg-[#C084FC]/15 px-2.5 font-mono text-[11px] text-[#E9D5FF] hover:bg-[#C084FC]/25"
              >
                <span>Ir ao Backprop</span>
              </button>
            )}

            {hasActiveUndo && (
              <button
                type="button"
                onClick={onUndoExperiment}
                className="flex h-8 items-center gap-1 rounded-[7px] border border-white/15 bg-white/[0.06] px-2.5 font-mono text-[11px] text-[#E4E4E7] hover:bg-white/[0.12]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Desfazer</span>
              </button>
            )}
          </div>

          {experimentFeedback && (
            <div className="mt-2 rounded-[6px] border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[10.5px] text-[#E4E4E7]">
              {experimentFeedback}
            </div>
          )}
        </div>

        {/* Mini-check opcional (1 clique, gerado dinamicamente do trace) */}
        {lesson.miniCheck && (
          <div className="rounded-[10px] border border-white/[0.08] bg-white/[0.02] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A1A1AA]">
              <HelpCircle className="h-3 w-3" />
              <span>Checagem rápida (opcional)</span>
            </div>
            <p className="mb-2 text-[11.5px] leading-relaxed text-[#E4E4E7]">
              {lesson.miniCheck.question}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {lesson.miniCheck.options.map((opt, idx) => {
                const picked = checkAnswer === idx;
                const style = picked
                  ? opt.correct
                    ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                    : 'border-[#FB7185] bg-[#FB7185]/15 text-[#FB7185]'
                  : 'border-white/10 bg-black/40 text-[#D4D4D8] hover:border-white/25';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCheckAnswer(idx)}
                    className={`rounded-[6px] border px-2.5 py-1 font-mono text-[11px] transition-colors ${style}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {checkAnswer !== null && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#A1A1AA]">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#34D399]" />
                <span>{lesson.miniCheck.explanation}</span>
              </p>
            )}
          </div>
        )}

        {/* Mini-glossário offline clicável */}
        {lesson.glossaryKeys && lesson.glossaryKeys.length > 0 && (
          <div className="border-t border-white/[0.07] pt-3">
            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
              Glossário rápido
            </div>
            <div className="flex flex-wrap gap-1.5">
              {lesson.glossaryKeys.map((key) => {
                const entry = GLOSSARY[key];
                if (!entry) return null;
                const isOpen = activeGlossaryKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveGlossaryKey(isOpen ? null : key)}
                    className={`rounded-[5px] border px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                      isOpen
                        ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#7DD3FC]'
                        : 'border-white/10 bg-white/[0.03] text-[#A1A1AA] hover:border-white/25 hover:text-[#F4F4F5]'
                    }`}
                  >
                    {entry.term}
                  </button>
                );
              })}
            </div>
            {activeGlossary && (
              <div className="mt-2 rounded-[8px] border border-[#38BDF8]/25 bg-[#38BDF8]/[0.06] px-2.5 py-2 text-[11px] leading-relaxed text-[#E0F2FE]">
                <strong className="font-medium text-[#7DD3FC]">{activeGlossary.term}:</strong>{' '}
                {activeGlossary.short}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navegação inferior */}
      <div className="flex items-center justify-between gap-2 border-t border-white/[0.09] px-4 py-2.5">
        <button
          type="button"
          onClick={() => onSelectLesson(Math.max(0, lessonIdx - 1))}
          disabled={lessonIdx <= 0}
          className="flex h-8 items-center gap-1 rounded-[7px] border border-white/10 bg-white/[0.04] px-2.5 font-mono text-[11px] text-[#E4E4E7] transition-colors hover:bg-white/[0.09] disabled:opacity-35"
          title="Lição anterior ([)"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Anterior</span>
        </button>

        <span className="hidden font-mono text-[10px] text-[#52525B] sm:inline">
          <span className="prisma-keycap">[</span> <span className="prisma-keycap">]</span>
        </span>

        <button
          type="button"
          onClick={() =>
            lessonIdx >= total - 1 ? onClose() : onSelectLesson(lessonIdx + 1)
          }
          className="flex h-8 items-center gap-1 rounded-[7px] bg-[#F4F4F5] px-3 font-mono text-[11px] font-medium text-[#060608] transition-colors hover:bg-white"
          title={lessonIdx >= total - 1 ? 'Fechar tutorial' : 'Próxima lição (])'}
        >
          <span>{lessonIdx >= total - 1 ? 'Concluir' : 'Próxima'}</span>
          {lessonIdx < total - 1 && <ChevronRight className="h-3.5 w-3.5" />}
        </button>
      </div>
    </aside>
  );
}
