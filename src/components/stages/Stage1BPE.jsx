import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { StageFrame } from '../shared/StageFrame.jsx';
import { sonifier } from '../../audio/sonifier.js';

export function Stage1BPE({
  encoding,
  tokenizer,
  selectedTokenIdx,
  onSelectToken,
  isActive,
  isTutorialFocus,
  reverseMode,
  onSelect,
  onOpenFormula,
  onOpenTutorial,
  replaySignal = 0,
}) {
  const mergeSteps = encoding?.mergeSteps || [];
  const maxStep = Math.max(0, mergeSteps.length - 1);
  const [stepIdx, setStepIdx] = useState(maxStep);
  const [playing, setPlaying] = useState(false);

  // Sempre que a frase mudar, posiciona no passo final para mostrar os tokens prontos
  useEffect(() => {
    setPlaying(false);
    setStepIdx(Math.max(0, (encoding?.mergeSteps?.length || 1) - 1));
  }, [encoding?.normalized, encoding?.mergeSteps?.length]);

  // Permite que o Tutorial dispare a reprodução dos merges BPE
  useEffect(() => {
    if (replaySignal > 0 && maxStep > 0) {
      setStepIdx(0);
      setPlaying(true);
    }
  }, [replaySignal, maxStep]);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= maxStep) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      const next = stepIdx + 1;
      setStepIdx(next);
      sonifier.playMergeClick(mergeSteps[next]?.rank || 0);
    }, 480);
    return () => clearTimeout(timer);
  }, [playing, stepIdx, maxStep, mergeSteps]);

  if (!encoding) return null;
  const curr = mergeSteps[Math.min(stepIdx, maxStep)] || mergeSteps[0];

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else {
      if (stepIdx >= maxStep) setStepIdx(0);
      setPlaying(true);
    }
  };

  return (
    <StageFrame
      id="stage-1"
      index={1}
      title="Tokenização BPE passo a passo"
      subtitle="Byte-Pair Encoding local aplicando fusões por prioridade (menor rank) diretamente da tabela treinada."
      accentColor="#FBBF24"
      isActive={isActive}
      isTutorialFocus={isTutorialFocus}
      reverseMode={reverseMode}
      onSelect={onSelect}
      onOpenTutorial={onOpenTutorial}
      onOpenFormula={() =>
        onOpenFormula({
          title: 'Algoritmo BPE (Merge por Rank)',
          latex: '(a^*, b^*) = \\arg\\min_{(a,b) \\in \\text{pares}(w)} \\text{rank}(a, b)',
          numeric: `Vocabulário V   : ${tokenizer.vocabSize} tokens\nMerges no modelo: ${tokenizer.merges.length}\nFusões na frase : ${maxStep}\nTokens finais   : ${encoding.tokens.length} (${encoding.tokens.map((t) => tokenizer.prettyToken(t)).join(' | ')})`,
          resultLabel: `${encoding.tokens.length} tokens`,
          note: 'O símbolo ␣ representa o marcador de início de palavra (▁).',
        })
      }
      badge={`V=${tokenizer.vocabSize} · ${maxStep} merges`}
    >
      {/* Controles de animação dos merges */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[10px] border border-white/[0.08] bg-black/40 p-2.5">
        <button
          type="button"
          onClick={handleTogglePlay}
          className="flex h-7 items-center gap-1.5 rounded-[6px] bg-[#FBBF24] px-2.5 text-xs font-medium text-[#060608] transition-colors hover:bg-[#FCD34D]"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{playing ? 'Pausar fusões' : 'Ver sequência de merges'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStepIdx((s) => Math.max(0, s - 1));
          }}
          disabled={stepIdx <= 0}
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/10 text-[#E4E4E7] disabled:opacity-35"
          aria-label="Fusão anterior"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={maxStep}
          value={stepIdx}
          onChange={(e) => {
            setPlaying(false);
            setStepIdx(Number(e.target.value));
          }}
          className="prisma-slider min-w-[120px] flex-1"
          aria-label="Passo de merge BPE"
        />

        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStepIdx((s) => Math.min(maxStep, s + 1));
          }}
          disabled={stepIdx >= maxStep}
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/10 text-[#E4E4E7] disabled:opacity-35"
          aria-label="Próxima fusão"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
          Passo {stepIdx}/{maxStep}
        </span>
      </div>

      {/* Info da fusão atual */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-3 py-2 font-mono text-[11px]">
        {curr?.pair ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#71717A]">Merge aplicado:</span>
            <span className="rounded-[4px] border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-1.5 py-0.5 text-[#FBBF24]">
              {tokenizer.prettyToken(curr.pair[0])}
            </span>
            <span className="text-[#71717A]">+</span>
            <span className="rounded-[4px] border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-1.5 py-0.5 text-[#FBBF24]">
              {tokenizer.prettyToken(curr.pair[1])}
            </span>
            <span className="text-[#71717A]">→</span>
            <span className="rounded-[4px] border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-1.5 py-0.5 font-medium text-[#7DD3FC]">
              {tokenizer.prettyToken(curr.merged)}
            </span>
          </div>
        ) : (
          <span className="text-[#71717A]">
            Estado inicial: caracteres isolados com prefixo de palavra ␣ (▁)
          </span>
        )}
        {curr?.rank !== null && (
          <span className="text-[#A1A1AA] tabular-nums">
            Rank #{curr.rank}
            {curr.freq ? ` · freq corpus ${curr.freq}` : ''}
          </span>
        )}
      </div>

      {/* Tokens em fusão */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {curr?.tokens?.map((tok, i) => {
          const isJustMerged = curr.mergedPositions?.includes(i);
          return (
            <span
              key={`${stepIdx}-${i}`}
              className={`rounded-[6px] border px-2 py-1 font-mono text-xs transition-colors ${
                isJustMerged
                  ? 'border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#FDE68A]'
                  : 'border-white/[0.1] bg-white/[0.03] text-[#E4E4E7]'
              }`}
            >
              {tokenizer.prettyToken(tok)}
            </span>
          );
        })}
      </div>

      {/* Sequência final enviada ao modelo (clicável para selecionar o token no pipeline inteiro) */}
      <div>
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
          <span>Tokens finais + IDs (clique para inspecionar)</span>
          <span className="tabular-nums">{encoding.tokens.length} posições</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {encoding.tokens.map((tok, pos) => {
            const id = encoding.ids[pos];
            const isSel = pos === selectedTokenIdx;
            const isSpecial = id <= 3;
            return (
              <button
                key={pos}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectToken?.(pos);
                }}
                className={`flex flex-col items-start rounded-[8px] border px-2.5 py-1.5 text-left font-mono transition-colors ${
                  isSel
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#F4F4F5]'
                    : isSpecial
                      ? 'border-white/15 bg-white/[0.05] text-[#A1A1AA] hover:border-white/30'
                      : 'border-white/10 bg-black/40 text-[#E4E4E7] hover:border-white/25'
                }`}
              >
                <span className="text-xs font-medium">{tokenizer.prettyToken(tok)}</span>
                <span className="text-[10px] text-[#71717A] tabular-nums">
                  p{pos} · #{id}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </StageFrame>
  );
}
