import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Undo2,
} from 'lucide-react';
import tokenizerData from './ai/tokenizer_data.json';
import pretrainedData from './ai/pretrained_weights.json';
import { createTokenizer } from './ai/bpe.js';
import {
  createPrismaModel,
  deserializeParams,
  serializeParams,
} from './ai/model.js';
import {
  INTENT_LABELS,
  PRESETS,
  SPECIAL_IDS,
} from './ai/config.js';
import {
  computeGhostDiff,
  countInterventions,
  createEmptyIntervention,
  toggleAblatedNeuron,
  toggleMutedHead,
  upsertWeightPatch,
} from './ai/intervention.js';
import { sonifier } from './audio/sonifier.js';
import { exportSnapshotPng, exportTraceJson } from './utils/exportSnapshot.js';
import { fmtNum, INTENT_COLORS } from './utils/colorScale.js';

import { Header } from './components/layout/Header.jsx';
import { ResidualBus } from './components/layout/ResidualBus.jsx';
import { TimeTravelDock, SPEEDS } from './components/layout/TimeTravelDock.jsx';
import { FormulaDrawer } from './components/layout/FormulaDrawer.jsx';
import { IsometricXRayCanvas } from './components/canvas/IsometricXRayCanvas.jsx';

import { Stage0Input } from './components/stages/Stage0Input.jsx';
import { Stage1BPE } from './components/stages/Stage1BPE.jsx';
import { Stage2Embedding } from './components/stages/Stage2Embedding.jsx';
import { Stage3LayerNorm } from './components/stages/Stage3LayerNorm.jsx';
import { Stage4Attention } from './components/stages/Stage4Attention.jsx';
import { Stage5MLP } from './components/stages/Stage5MLP.jsx';
import { Stage6LogitLens } from './components/stages/Stage6LogitLens.jsx';
import { Stage7Output } from './components/stages/Stage7Output.jsx';
import { Stage8Narrative } from './components/stages/Stage8Narrative.jsx';

import { AuditModal } from './components/modals/AuditModal.jsx';
import { CompareModal } from './components/modals/CompareModal.jsx';
import { TOUR_STOPS, TourOverlay } from './components/modals/TourOverlay.jsx';
import { TutorialDrawer } from './components/modals/TutorialDrawer.jsx';
import { WeightPatchPopover } from './components/modals/WeightPatchPopover.jsx';
import { buildTutorialLessons, STAGE_TO_LESSON } from './ai/tutorialContent.js';

const LS_KEY_CHECKPOINT = 'prisma_finetuned_checkpoint_v1';
const LS_KEY_PREFS = 'prisma_prefs_v1';
const LS_KEY_TUTORIAL = 'prisma_tutorial_progress_v1';

function loadTutorialProgress() {
  try {
    const raw = localStorage.getItem(LS_KEY_TUTORIAL);
    if (!raw) return { completed: [0], depth: 'beginner' };
    const parsed = JSON.parse(raw);
    return {
      completed: Array.isArray(parsed.completed) ? parsed.completed : [0],
      depth: parsed.depth === 'technical' ? 'technical' : 'beginner',
    };
  } catch {
    return { completed: [0], depth: 'beginner' };
  }
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(LS_KEY_PREFS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);

  // Instâncias persistentes do tokenizador e do modelo real
  const tokenizer = useMemo(() => createTokenizer(tokenizerData), []);
  const modelRef = useRef(null);
  const [weightsVersion, setWeightsVersion] = useState(0);
  const [modelModified, setModelModified] = useState(false);

  if (!modelRef.current) {
    let startParams = deserializeParams(pretrainedData.weights);
    try {
      const saved = localStorage.getItem(LS_KEY_CHECKPOINT);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.weights && parsed?.config?.d_model === pretrainedData.config.d_model) {
          startParams = deserializeParams(parsed.weights);
          // Marca via flag lazy
          Promise.resolve().then(() => setModelModified(true));
        }
      }
    } catch {
      // ignora erro de localStorage
    }
    modelRef.current = createPrismaModel(
      pretrainedData.config,
      tokenizer.vocabSize,
      startParams
    );
  }
  const model = modelRef.current;

  // Estado principal (abre imediatamente com o preset contrastivo de negação)
  const [inputText, setInputText] = useState(PRESETS[1].text);
  const [activeText, setActiveText] = useState(PRESETS[1].text);
  const [customTokenIds, setCustomTokenIds] = useState(null); // usado após gerar tokens autorregressivamente
  const [viewMode, setViewMode] = useState('clinical'); // 'clinical' | 'xray'
  const [activeStage, setActiveStage] = useState(4);
  const [selectedLayer, setSelectedLayer] = useState(1);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);

  // Decodificação
  const [temperature, setTemperature] = useState(0.85);
  const [topK, setTopK] = useState(12);
  const [topP, setTopP] = useState(0.92);
  const [seed, setSeed] = useState(42);

  // Preferências
  const [decimals, setDecimals] = useState(initialPrefs.decimals ?? 2);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Playback
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [reverseMode, setReverseMode] = useState(false);

  // Cirurgia Causal
  const [interventions, setInterventions] = useState(createEmptyIntervention);
  const [weightEditTarget, setWeightEditTarget] = useState(null);

  // Backprop & geração autorregressiva
  const [backpropHistory, setBackpropHistory] = useState([]);
  const [generatedHistory, setGeneratedHistory] = useState([]);
  const [activeHistoryIdx, setActiveHistoryIdx] = useState(null);

  // Modais / gavetas
  const [formulaEntry, setFormulaEntry] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Tutorial interativo (11 lições)
  const initialTutorial = useMemo(() => loadTutorialProgress(), []);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialLessonIdx, setTutorialLessonIdx] = useState(0);
  const [tutorialDepth, setTutorialDepth] = useState(initialTutorial.depth);
  const [tutorialCompleted, setTutorialCompleted] = useState(
    () => new Set(initialTutorial.completed)
  );
  const [tutorialFeedback, setTutorialFeedback] = useState('');
  const [tutorialUndo, setTutorialUndo] = useState(null);
  const [bpeReplaySignal, setBpeReplaySignal] = useState(0);
  const [mlpFocusSignal, setMlpFocusSignal] = useState(null);
  const inputRef = useRef(null);

  // Persiste progresso do tutorial
  useEffect(() => {
    try {
      localStorage.setItem(
        LS_KEY_TUTORIAL,
        JSON.stringify({
          completed: Array.from(tutorialCompleted),
          depth: tutorialDepth,
        })
      );
    } catch {
      // ignora
    }
  }, [tutorialCompleted, tutorialDepth]);

  // Persiste preferências
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY_PREFS, JSON.stringify({ decimals }));
    } catch {
      // ignora
    }
  }, [decimals]);

  // Tokenização passo a passo da frase ativa
  const encoding = useMemo(() => {
    return tokenizer.encodeWithTrace(activeText, {
      addBos: true,
      addEos: false,
      maxSeqLen: model.config.maxSeqLen,
    });
  }, [tokenizer, activeText, model.config.maxSeqLen]);

  // Tokens ativos (permite estender com tokens gerados autorregressivamente)
  const effectiveTokenIds = useMemo(() => {
    if (customTokenIds && customTokenIds.length > 0) {
      return customTokenIds.slice(0, model.config.maxSeqLen);
    }
    return encoding.ids;
  }, [customTokenIds, encoding.ids, model.config.maxSeqLen]);

  const effectiveTokens = useMemo(
    () => effectiveTokenIds.map((id) => tokenizer.decodeToken(id)),
    [effectiveTokenIds, tokenizer]
  );

  // Mantém o token selecionado apontando para o último token quando a frase muda
  useEffect(() => {
    setSelectedTokenIdx(Math.max(0, effectiveTokenIds.length - 1));
  }, [activeText, effectiveTokenIds.length]);

  const interventionCount = countInterventions(interventions);

  // Execução BASELINE (sem intervenções) — base matemática para Ghost Diff
  const baselineCore = useMemo(() => {
    return model.forward(effectiveTokenIds, {
      temperature: 1.0,
      topK: model.vocabSize,
      topP: 1.0,
      seed,
      interventions: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, effectiveTokenIds, seed, weightsVersion]);

  // Execução ATIVA (com intervenções causais)
  const activeCore = useMemo(() => {
    if (interventionCount === 0) return baselineCore;
    return model.forward(effectiveTokenIds, {
      temperature: 1.0,
      topK: model.vocabSize,
      topP: 1.0,
      seed,
      interventions,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, effectiveTokenIds, seed, interventions, interventionCount, baselineCore, weightsVersion]);

  // Reamostragem instantânea de Temp / Top-K / Top-P sem reexecutar atenção/MLP
  const result = useMemo(() => {
    const resampled = model.resample(activeCore.logitsLM, {
      temperature,
      topK,
      topP,
      seed,
      seqLen: activeCore.trace.seqLen,
    });
    return {
      ...activeCore,
      ...resampled,
      trace: {
        ...activeCore.trace,
        sampling: resampled.sampling,
      },
    };
  }, [model, activeCore, temperature, topK, topP, seed]);

  const baselineForGhost = useMemo(() => {
    if (interventionCount === 0) return null;
    const resampled = model.resample(baselineCore.logitsLM, {
      temperature,
      topK,
      topP,
      seed,
      seqLen: baselineCore.trace.seqLen,
    });
    return { ...baselineCore, ...resampled };
  }, [model, baselineCore, interventionCount, temperature, topK, topP, seed]);

  const ghostDiff = useMemo(
    () => (baselineForGhost ? computeGhostDiff(baselineForGhost, result) : null),
    [baselineForGhost, result]
  );

  // Lições do Tutorial calculadas dinamicamente do trace atual
  const tutorialLessons = useMemo(
    () =>
      buildTutorialLessons({
        encoding,
        tokens: effectiveTokens,
        result,
        tokenizer,
        config: model.config,
        paramCounts: model.paramCounts,
        meta: pretrainedData.meta,
        decimals,
        selectedLayer,
      }),
    [encoding, effectiveTokens, result, tokenizer, model, decimals, selectedLayer]
  );

  const focusedTutorialStage =
    tutorialOpen && tutorialLessons[tutorialLessonIdx]
      ? tutorialLessons[tutorialLessonIdx].stage
      : null;

  const navigateStage = useCallback(
    (stageIdx, switchToClinical = false) => {
      const clamped = Math.max(0, Math.min(8, stageIdx));
      setActiveStage(clamped);
      if (switchToClinical) setViewMode('clinical');
      sonifier.playStepTick(clamped);
      setTimeout(() => {
        const el = document.getElementById(`stage-${clamped}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, switchToClinical ? 60 : 0);
    },
    []
  );

  // Reprodução automática (forward ou reverso)
  useEffect(() => {
    if (!isPlaying) return;
    const speedObj = SPEEDS.find((s) => s.value === speed) || SPEEDS[2];
    const timer = setTimeout(() => {
      if (reverseMode) {
        if (activeStage <= 0) {
          setIsPlaying(false);
        } else {
          navigateStage(activeStage - 1);
        }
      } else {
        if (activeStage >= 8) {
          setIsPlaying(false);
          sonifier.playSoftmaxResolve();
        } else {
          navigateStage(activeStage + 1);
        }
      }
    }, speedObj.ms);
    return () => clearTimeout(timer);
  }, [isPlaying, activeStage, speed, reverseMode, navigateStage]);

  // Executar texto digitado
  const runInput = useCallback((text) => {
    const clean = text.trim();
    if (!clean) return;
    setCustomTokenIds(null);
    setGeneratedHistory([]);
    setActiveHistoryIdx(null);
    setActiveText(clean);
    setInputText(clean);
    setReverseMode(false);
    sonifier.playStepTick(0);
  }, []);

  // Geração autorregressiva real (+1 token)
  const handleGenerateOne = useCallback(() => {
    if (effectiveTokenIds.length >= model.config.maxSeqLen) return;
    const nextId = result.sampledTokenId;
    const nextIds = [...effectiveTokenIds, nextId];
    setCustomTokenIds(nextIds);
    const stepRecord = {
      tokenId: nextId,
      idsBefore: effectiveTokenIds,
      idsAfter: nextIds,
      entropy: result.entropyLM,
    };
    setGeneratedHistory((prev) => {
      const updated = [...prev, stepRecord];
      setActiveHistoryIdx(updated.length - 1);
      return updated;
    });
    setSeed((s) => s + 1);
    sonifier.playSoftmaxResolve();
    navigateStage(7);
  }, [effectiveTokenIds, model.config.maxSeqLen, result, navigateStage]);

  // Auto-completar até <EOS> ou maxSeqLen
  const handleAutoComplete = useCallback(() => {
    let currIds = [...effectiveTokenIds];
    let localSeed = seed;
    const steps = [];
    while (currIds.length < model.config.maxSeqLen) {
      const fwd = model.forward(currIds, {
        temperature,
        topK,
        topP,
        seed: localSeed,
        interventions: interventionCount > 0 ? interventions : null,
      });
      const nextId = fwd.sampledTokenId;
      const nextIds = [...currIds, nextId];
      steps.push({
        tokenId: nextId,
        idsBefore: currIds,
        idsAfter: nextIds,
        entropy: fwd.entropyLM,
      });
      currIds = nextIds;
      localSeed += 1;
      if (nextId === SPECIAL_IDS.EOS) break;
    }
    if (steps.length > 0) {
      setCustomTokenIds(currIds);
      setGeneratedHistory((prev) => {
        const updated = [...prev, ...steps];
        setActiveHistoryIdx(updated.length - 1);
        return updated;
      });
      setSeed(localSeed);
      sonifier.playSoftmaxResolve();
    }
  }, [effectiveTokenIds, model, temperature, topK, topP, seed, interventions, interventionCount]);

  // Backpropagation ao vivo
  const handleRunBackprop = useCallback(
    ({ steps = 1, mode = 'intent', intentTargetId = 1, lmTargetId = 2, lr = 0.08 }) => {
      const newEntries = [];
      for (let i = 0; i < steps; i++) {
        const res = model.backwardStep(
          effectiveTokenIds,
          { intentTargetId, lmTargetId },
          mode,
          lr,
          { interventions: interventionCount > 0 ? interventions : null }
        );
        newEntries.push(res);
      }
      setBackpropHistory((prev) => [...prev, ...newEntries].slice(-40));
      setWeightsVersion((v) => v + 1);
      setModelModified(true);
      setReverseMode(true);
      setActiveStage(8);
      setIsPlaying(true);
      sonifier.playBackpropSweep();

      try {
        localStorage.setItem(
          LS_KEY_CHECKPOINT,
          JSON.stringify({
            savedAt: new Date().toISOString(),
            config: model.config,
            weights: serializeParams(model.getParams(), 6),
          })
        );
      } catch {
        // ignora limite de armazenamento
      }
    },
    [model, effectiveTokenIds, interventions, interventionCount]
  );

  const handleRestorePretrained = useCallback(() => {
    model.setParams(deserializeParams(pretrainedData.weights));
    try {
      localStorage.removeItem(LS_KEY_CHECKPOINT);
    } catch {
      // ignora
    }
    setWeightsVersion((v) => v + 1);
    setModelModified(false);
    setBackpropHistory([]);
    setReverseMode(false);
  }, [model]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sonifier.setEnabled(next);
    if (next) sonifier.playStepTick(4);
  };

  const selectTutorialLesson = useCallback(
    (idx) => {
      const clamped = Math.max(0, Math.min(tutorialLessons.length - 1, idx));
      setTutorialLessonIdx(clamped);
      setTutorialFeedback('');
      setTutorialCompleted((prev) => {
        const next = new Set(prev);
        next.add(clamped);
        return next;
      });
      const lesson = tutorialLessons[clamped];
      if (lesson && lesson.stage !== null && lesson.stage !== undefined) {
        setIsPlaying(false);
        navigateStage(lesson.stage, viewMode !== 'clinical');
      } else {
        sonifier.playStepTick(0);
      }
    },
    [tutorialLessons, navigateStage, viewMode]
  );

  const openTutorialAtStage = useCallback(
    (stageIdx) => {
      const lIdx = STAGE_TO_LESSON[stageIdx] ?? 0;
      setTourActive(false);
      setFormulaEntry(null);
      setTutorialOpen(true);
      selectTutorialLesson(lIdx);
    },
    [selectTutorialLesson]
  );

  const handleRunTutorialExperiment = useCallback(
    (experimentId) => {
      setTutorialFeedback('');
      switch (experimentId) {
        case 'open_audit':
          setAuditOpen(true);
          setTutorialFeedback('Auditoria aberta com métricas reais do treino.');
          break;
        case 'focus_input':
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => inputRef.current?.focus(), 200);
          setTutorialFeedback('Campo de entrada focado — teste acentos ou maiúsculas.');
          break;
        case 'replay_bpe':
          navigateStage(1, viewMode !== 'clinical');
          setBpeReplaySignal((s) => s + 1);
          sonifier.playMergeClick(3);
          setTutorialFeedback('Reproduzindo as fusões BPE na ordem exata do rank.');
          break;
        case 'highlight_embedding': {
          const last = Math.max(0, effectiveTokenIds.length - 1);
          setSelectedTokenIdx(last);
          navigateStage(2, viewMode !== 'clinical');
          setTutorialFeedback(`Focado no último token (pos #${last}) em h₀ e no mapa PCA 2D.`);
          break;
        }
        case 'toggle_layer': {
          const nextLayer = selectedLayer === 0 ? 1 : 0;
          setSelectedLayer(nextLayer);
          navigateStage(3, viewMode !== 'clinical');
          setTutorialFeedback(`Alternado para Camada ${nextLayer + 1} (compare μ e σ).`);
          break;
        }
        case 'compare_negation':
          setCompareOpen(true);
          setTutorialFeedback('Duelo aberto: compare o impacto do "não" nas probabilidades.');
          break;
        case 'focus_mlp_neuron': {
          const lastPos = Math.max(0, result.trace.seqLen - 1);
          const acts = result.trace.layers[Math.min(selectedLayer, result.trace.layers.length - 1)].mlpAct[lastPos];
          let topIdx = 0;
          let maxA = -1;
          acts.forEach((v, i) => {
            if (Math.abs(v) > maxA) {
              maxA = Math.abs(v);
              topIdx = i;
            }
          });
          setMlpFocusSignal({ idx: topIdx, nonce: Date.now() });
          navigateStage(5, viewMode !== 'clinical');
          setTutorialFeedback(`Neurônio H${topIdx} selecionado (maior ativação |GELU|=${maxA.toFixed(decimals)}).`);
          break;
        }
        case 'jump_logit_lens':
          navigateStage(6, viewMode !== 'clinical');
          setTutorialFeedback('Logit Lens em foco: compare o Top-1 entre h₀, h₁ e h₂.');
          break;
        case 'toggle_temp': {
          if (!tutorialUndo || tutorialUndo.kind !== 'temp') {
            setTutorialUndo({ kind: 'temp', prevTemp: temperature });
          }
          const nextTemp = temperature < 1.0 ? 1.8 : 0.2;
          setTemperature(nextTemp);
          navigateStage(7, viewMode !== 'clinical');
          setTutorialFeedback(
            nextTemp < 1
              ? 'Modo focado (T=0.20): probabilidade concentrada no líder.'
              : 'Modo criativo (T=1.80): distribuição espalhada e entropia maior.'
          );
          break;
        }
        case 'generate_one':
          handleGenerateOne();
          setTutorialFeedback('Novo token amostrado e anexado ao contexto real.');
          break;
        case 'toggle_mute_head': {
          const hadMuted = interventions.mutedHeads.includes('1:0');
          setInterventions((prev) => toggleMutedHead(prev, 1, 0));
          if (!hadMuted) {
            setTutorialUndo({ kind: 'mute_head', layer: 1, head: 0 });
            setTutorialFeedback('Cabeça L2·H1 silenciada — confira o Ghost Diff verde no topo e no estágio 7.');
          } else {
            setTutorialUndo(null);
            setTutorialFeedback('Cabeça L2·H1 reativada.');
          }
          break;
        }
        default:
          break;
      }
    },
    [
      navigateStage,
      viewMode,
      effectiveTokenIds.length,
      selectedLayer,
      result,
      decimals,
      tutorialUndo,
      temperature,
      handleGenerateOne,
      interventions.mutedHeads,
    ]
  );

  const handleUndoTutorialExperiment = useCallback(() => {
    if (!tutorialUndo) return;
    if (tutorialUndo.kind === 'temp') {
      setTemperature(tutorialUndo.prevTemp);
      setTutorialFeedback(`Temperatura restaurada para ${tutorialUndo.prevTemp.toFixed(2)}.`);
    } else if (tutorialUndo.kind === 'mute_head') {
      setInterventions((prev) => {
        if (!prev.mutedHeads.includes(`${tutorialUndo.layer}:${tutorialUndo.head}`)) return prev;
        return toggleMutedHead(prev, tutorialUndo.layer, tutorialUndo.head);
      });
      setTutorialFeedback('Cabeça L2·H1 restaurada ao baseline.');
    }
    setTutorialUndo(null);
  }, [tutorialUndo]);

  // Atalhos de teclado globais
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateStage(activeStage + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateStage(activeStage - 1);
      } else if (tutorialOpen && e.key === '[') {
        e.preventDefault();
        selectTutorialLesson(tutorialLessonIdx - 1);
      } else if (tutorialOpen && e.key === ']') {
        e.preventDefault();
        selectTutorialLesson(tutorialLessonIdx + 1);
      } else if (e.key === 'Escape') {
        setFormulaEntry(null);
        setAuditOpen(false);
        setCompareOpen(false);
        setTourActive(false);
        setTutorialOpen(false);
        setWeightEditTarget(null);
      } else if (e.key.toLowerCase() === 'r') {
        setInterventions(createEmptyIntervention());
        setReverseMode(false);
        setCustomTokenIds(null);
        setGeneratedHistory([]);
        setTutorialUndo(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStage, navigateStage, tutorialOpen, tutorialLessonIdx, selectTutorialLesson]);

  const topIntentIdx = result.probsIntent.indexOf(Math.max(...result.probsIntent));

  const currentWeightPatchVal = weightEditTarget
    ? (interventions.weightPatches || []).find(
        (p) => p.key === weightEditTarget.key && p.index === weightEditTarget.index
      )?.value ?? weightEditTarget.original
    : 0;

  return (
    <div className={`min-h-[100dvh] pb-28 ${reverseMode ? 'selection:bg-[#C084FC]/30' : ''}`}>
      <Header
        paramCount={model.paramCounts.total}
        config={model.config}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        decimals={decimals}
        onDecimalsChange={setDecimals}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenAudit={() => setAuditOpen(true)}
        onOpenTutorial={() => {
          setTourActive(false);
          setFormulaEntry(null);
          setTutorialOpen((open) => {
            const next = !open;
            if (next) {
              setTutorialCompleted((prev) => new Set(prev).add(tutorialLessonIdx));
            }
            return next;
          });
        }}
        tutorialOpen={tutorialOpen}
        onStartTour={() => {
          setTutorialOpen(false);
          setTourActive(true);
          setTourStep(0);
          navigateStage(TOUR_STOPS[0].stage, true);
        }}
        onExportJson={() =>
          exportTraceJson({
            text: activeText,
            tokens: effectiveTokens,
            result,
            modelMeta: pretrainedData.meta,
            interventions,
          })
        }
        onExportPng={() =>
          exportSnapshotPng({
            text: activeText,
            tokens: effectiveTokens,
            result,
            tokenizer,
            paramCount: model.paramCounts.total,
            decimals,
          })
        }
        interventionCount={interventionCount}
        modelModified={modelModified}
      />

      <main
        className={`mx-auto max-w-[1600px] px-4 pt-5 transition-[padding] duration-200 lg:px-6 ${
          tutorialOpen ? 'lg:pr-[396px] xl:pr-[416px]' : ''
        }`}
      >
        {/* HERO STAGE — Input tipográfico editorial + 5 presets contrastivos + telemetria real */}
        <section className="prisma-panel mb-5 p-4 lg:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                Observatório local · Português
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 font-mono text-[11px] font-medium"
                style={{
                  borderColor: `${INTENT_COLORS[topIntentIdx]}55`,
                  backgroundColor: `${INTENT_COLORS[topIntentIdx]}15`,
                  color: INTENT_COLORS[topIntentIdx],
                }}
              >
                {INTENT_LABELS[topIntentIdx]} · {(result.probsIntent[topIntentIdx] * 100).toFixed(1)}%
              </span>
            </div>

            <div className="hidden items-center gap-1.5 font-mono text-[10px] text-[#71717A] md:flex">
              <span className="prisma-keycap">Espaço</span> play
              <span className="prisma-keycap">←/→</span> estágios
              <span className="prisma-keycap">R</span> reset
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runInput(inputText);
            }}
            className="flex flex-col gap-3 md:flex-row md:items-center"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Digite uma frase curta em português..."
              className="h-12 flex-1 rounded-[10px] border border-white/15 bg-black/55 px-4 font-display text-lg font-medium text-[#F4F4F5] placeholder-[#52525B] focus:border-[#38BDF8]"
              aria-label="Frase de entrada para o Micro-Transformer"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="flex h-12 items-center gap-2 rounded-[10px] bg-[#F4F4F5] px-4 text-sm font-medium text-[#060608] transition-colors hover:bg-white"
              >
                <Play className="h-4 w-4" strokeWidth={2} />
                <span>Executar</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateOne}
                className="flex h-12 items-center gap-1.5 rounded-[10px] border border-white/15 bg-white/[0.04] px-3.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#34D399]/50 hover:text-[#34D399]"
                title="Gerar próximo token autorregressivo"
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.6} />
                <span>Gerar (+1)</span>
              </button>
              <button
                type="button"
                onClick={() => navigateStage(8, true)}
                className="flex h-12 items-center gap-1.5 rounded-[10px] border border-[#C084FC]/35 bg-[#C084FC]/10 px-3.5 text-sm font-medium text-[#E9D5FF] transition-colors hover:bg-[#C084FC]/20"
                title="Ir para Backpropagation ao vivo"
              >
                <Undo2 className="h-4 w-4" strokeWidth={1.6} />
                <span>Treinar</span>
              </button>
            </div>
          </form>

          {/* 5 presets contrastivos */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const active = activeText === p.text && !customTokenIds;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => runInput(p.text)}
                  className={`rounded-[7px] border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                    active
                      ? 'border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#FDE68A]'
                      : 'border-white/10 bg-white/[0.02] text-[#A1A1AA] hover:border-white/25 hover:text-[#F4F4F5]'
                  }`}
                >
                  <span className="mr-1.5 text-[10px] opacity-65">{p.short}</span>
                  <span>"{p.text}"</span>
                </button>
              );
            })}
          </div>

          {/* Telemetria real */}
          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.07] pt-3 font-mono text-[11px] text-[#71717A] tabular-nums">
            <span>
              Latência:{' '}
              <strong className="text-[#F4F4F5]">{result.durationMs.toFixed(2)} ms</strong>
            </span>
            <span>
              Operações:{' '}
              <strong className="text-[#F4F4F5]">
                {result.flops.total.toLocaleString('pt-BR')} FLOPs
              </strong>
            </span>
            <span>
              Seed: <strong className="text-[#F4F4F5]">#{seed}</strong>
            </span>
            <span>
              Entropia LM:{' '}
              <strong className="text-[#38BDF8]">
                {fmtNum(result.entropyLM, decimals)} bits
              </strong>
            </span>
            <span>
              Tokens:{' '}
              <strong className="text-[#F4F4F5]">
                {effectiveTokenIds.length}/{model.config.maxSeqLen}
              </strong>
            </span>
            {ghostDiff && (
              <span className="text-[#34D399]">
                Δ H_LM: {fmtNum(ghostDiff.entropyLMDelta, decimals, true)} bits
              </span>
            )}
          </div>
        </section>

        {/* Barra de aviso quando há cirurgia causal ativa */}
        {interventionCount > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#34D399]/40 bg-[#34D399]/10 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#D1FAE5]">
              <Scissors className="h-4 w-4 text-[#34D399]" />
              <span className="font-mono font-medium text-[#34D399]">
                CIRURGIA ATIVA ({interventionCount})
              </span>
              <span className="text-[#A7F3D0]">
                {interventions.mutedHeads.length > 0 &&
                  `Cabeças silenciadas: ${interventions.mutedHeads
                    .map((k) => {
                      const [l, h] = k.split(':');
                      return `L${Number(l) + 1}·H${Number(h) + 1}`;
                    })
                    .join(', ')}`}
                {interventions.mutedHeads.length > 0 && interventions.ablatedNeurons.length > 0 && ' · '}
                {interventions.ablatedNeurons.length > 0 &&
                  `Neurônios ablados: ${interventions.ablatedNeurons.length}`}
                {(interventions.mutedHeads.length > 0 || interventions.ablatedNeurons.length > 0) &&
                  interventions.weightPatches.length > 0 &&
                  ' · '}
                {interventions.weightPatches.length > 0 &&
                  `Pesos editados: ${interventions.weightPatches.length}`}
              </span>
            </div>
            <button
              onClick={() => setInterventions(createEmptyIntervention())}
              className="flex h-7 items-center gap-1.5 rounded-[6px] bg-[#34D399] px-2.5 font-mono text-[11px] font-medium text-[#060608] hover:bg-[#6EE7B7]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reverter cirurgia</span>
            </button>
          </div>
        )}

        {/* MODO 1: Raio-X Isométrico */}
        {viewMode === 'xray' ? (
          <IsometricXRayCanvas
            tokens={effectiveTokens}
            result={result}
            tokenizer={tokenizer}
            activeStage={activeStage}
            reverseMode={reverseMode}
            isPlaying={isPlaying}
            onSelectStage={(stage) => navigateStage(stage, true)}
          />
        ) : (
          /* MODO 2: Pipeline Clínico (ResidualBus + 9 Estágios) */
          <div className="flex items-start gap-5">
            <ResidualBus
              trace={result.trace}
              selectedTokenIdx={selectedTokenIdx}
              activeStage={activeStage}
              onJumpStage={(s) => navigateStage(s)}
              reverseMode={reverseMode}
              decimals={decimals}
            />

            <div className="min-w-0 flex-1 space-y-4">
              <Stage0Input
                encoding={encoding}
                maxSeqLen={model.config.maxSeqLen}
                isActive={activeStage === 0}
                isTutorialFocus={focusedTutorialStage === 0}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(0)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(0)}
              />

              <Stage1BPE
                encoding={encoding}
                tokenizer={tokenizer}
                selectedTokenIdx={selectedTokenIdx}
                onSelectToken={setSelectedTokenIdx}
                isActive={activeStage === 1}
                isTutorialFocus={focusedTutorialStage === 1}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(1)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(1)}
                replaySignal={bpeReplaySignal}
              />

              <Stage2Embedding
                trace={result.trace}
                tokens={effectiveTokens}
                tokenizer={tokenizer}
                model={model}
                selectedTokenIdx={selectedTokenIdx}
                onSelectToken={setSelectedTokenIdx}
                decimals={decimals}
                isActive={activeStage === 2}
                isTutorialFocus={focusedTutorialStage === 2}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(2)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(2)}
              />

              <Stage3LayerNorm
                trace={result.trace}
                tokens={effectiveTokens}
                tokenizer={tokenizer}
                selectedTokenIdx={selectedTokenIdx}
                selectedLayer={selectedLayer}
                onSelectLayer={setSelectedLayer}
                decimals={decimals}
                isActive={activeStage === 3}
                isTutorialFocus={focusedTutorialStage === 3}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(3)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(3)}
              />

              <Stage4Attention
                trace={result.trace}
                tokens={effectiveTokens}
                tokenizer={tokenizer}
                model={model}
                selectedLayer={selectedLayer}
                onSelectLayer={setSelectedLayer}
                selectedTokenIdx={selectedTokenIdx}
                onSelectToken={setSelectedTokenIdx}
                interventions={interventions}
                onToggleMuteHead={(l, h) =>
                  setInterventions((prev) => toggleMutedHead(prev, l, h))
                }
                baselineTrace={baselineForGhost?.trace || null}
                decimals={decimals}
                isActive={activeStage === 4}
                isTutorialFocus={focusedTutorialStage === 4}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(4)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(4)}
              />

              <Stage5MLP
                trace={result.trace}
                tokens={effectiveTokens}
                tokenizer={tokenizer}
                model={model}
                selectedLayer={selectedLayer}
                onSelectLayer={setSelectedLayer}
                selectedTokenIdx={selectedTokenIdx}
                interventions={interventions}
                onToggleAblateNeuron={(l, n) =>
                  setInterventions((prev) => toggleAblatedNeuron(prev, l, n))
                }
                onEditWeight={setWeightEditTarget}
                decimals={decimals}
                isActive={activeStage === 5}
                isTutorialFocus={focusedTutorialStage === 5}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(5)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(5)}
                focusNeuronSignal={mlpFocusSignal}
              />

              <Stage6LogitLens
                trace={result.trace}
                tokenizer={tokenizer}
                decimals={decimals}
                isActive={activeStage === 6}
                isTutorialFocus={focusedTutorialStage === 6}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(6)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(6)}
              />

              <Stage7Output
                result={result}
                baselineResult={baselineForGhost}
                tokenizer={tokenizer}
                temperature={temperature}
                topK={topK}
                topP={topP}
                onTemperatureChange={setTemperature}
                onTopKChange={setTopK}
                onTopPChange={setTopP}
                onOpenCompare={() => setCompareOpen(true)}
                decimals={decimals}
                isActive={activeStage === 7}
                isTutorialFocus={focusedTutorialStage === 7}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(7)}
                onOpenFormula={setFormulaEntry}
                onOpenTutorial={() => openTutorialAtStage(7)}
              />

              <Stage8Narrative
                tokens={effectiveTokens}
                result={result}
                tokenizer={tokenizer}
                decimals={decimals}
                isActive={activeStage === 8}
                isTutorialFocus={focusedTutorialStage === 8}
                reverseMode={reverseMode}
                onSelect={() => setActiveStage(8)}
                onOpenTutorial={() => openTutorialAtStage(8)}
                onNavigateStage={(s) => navigateStage(s)}
                onGenerateOne={handleGenerateOne}
                onAutoComplete={handleAutoComplete}
                generatedHistory={generatedHistory}
                onInspectHistoryStep={(idx) => {
                  const rec = generatedHistory[idx];
                  if (rec) {
                    setActiveHistoryIdx(idx);
                    setCustomTokenIds(rec.idsAfter);
                  }
                }}
                activeHistoryIdx={activeHistoryIdx}
                onRunBackprop={handleRunBackprop}
                backpropHistory={backpropHistory}
                modelModified={modelModified}
                onRestorePretrained={handleRestorePretrained}
              />
            </div>
          </div>
        )}
      </main>

      {/* Dock flutuante inferior */}
      <TimeTravelDock
        activeStage={activeStage}
        maxStage={8}
        onStageChange={(s) => {
          setIsPlaying(false);
          navigateStage(s);
        }}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        speed={speed}
        onSpeedChange={setSpeed}
        flops={result.flops}
        durationMs={result.durationMs}
        reverseMode={reverseMode}
        onExitReverseMode={() => {
          setReverseMode(false);
          setIsPlaying(false);
        }}
      />

      {/* Tutorial Interativo (11 lições) */}
      <TutorialDrawer
        open={tutorialOpen}
        lessons={tutorialLessons}
        lessonIdx={tutorialLessonIdx}
        depth={tutorialDepth}
        onDepthChange={setTutorialDepth}
        onSelectLesson={selectTutorialLesson}
        onClose={() => setTutorialOpen(false)}
        completedSet={tutorialCompleted}
        onResetProgress={() => {
          setTutorialCompleted(new Set([0]));
          setTutorialLessonIdx(0);
          setTutorialFeedback('Progresso reiniciado.');
        }}
        onOpenFormula={setFormulaEntry}
        onRunExperiment={handleRunTutorialExperiment}
        experimentFeedback={tutorialFeedback}
        onFocusBackprop={() => navigateStage(8, true)}
        hasActiveUndo={Boolean(tutorialUndo)}
        onUndoExperiment={handleUndoTutorialExperiment}
      />

      {/* Gaveta de fórmulas matemáticas */}
      <FormulaDrawer
        entry={formulaEntry}
        onClose={() => setFormulaEntry(null)}
        onNavigateStage={(s) => navigateStage(s, true)}
      />

      {/* Modais */}
      <AuditModal
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        weightsMeta={pretrainedData.meta}
      />

      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        model={model}
        tokenizer={tokenizer}
        initialA={activeText}
        temperature={temperature}
        topK={topK}
        topP={topP}
      />

      <TourOverlay
        active={tourActive}
        step={tourStep}
        onPrev={() => {
          const next = Math.max(0, tourStep - 1);
          setTourStep(next);
          navigateStage(TOUR_STOPS[next].stage, true);
        }}
        onNext={() => {
          const next = Math.min(TOUR_STOPS.length - 1, tourStep + 1);
          setTourStep(next);
          navigateStage(TOUR_STOPS[next].stage, true);
        }}
        onClose={() => setTourActive(false)}
      />

      <WeightPatchPopover
        target={weightEditTarget}
        currentValue={currentWeightPatchVal}
        onApply={(key, idx, val, original) =>
          setInterventions((prev) => upsertWeightPatch(prev, key, idx, val, original))
        }
        onClose={() => setWeightEditTarget(null)}
      />
    </div>
  );
}
