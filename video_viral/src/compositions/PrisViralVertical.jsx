import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import viralData from '../data/prisma_viral_data.json';
import wordData from '../data/word_timestamps.json';
import envelopeData from '../data/voice_envelope.json';
import { DioramaStage } from '../components/DioramaStage.jsx';
import { PrisRig } from '../components/PrisRig.jsx';
import { ViralSubtitles } from '../components/ViralSubtitles.jsx';
import { SafeZoneGuide } from '../components/SafeZoneGuide.jsx';

const PAL = {
  bg: '#08090D',
  bone: '#F4F4F5',
  muted: '#A1A1AA',
  cyan: '#38BDF8',
  amber: '#FBBF24',
  coral: '#FB7185',
  green: '#34D399',
  violet: '#C084FC',
};

function LockBadge({ x, y }) {
  return (
    <svg width="34" height="38" viewBox="0 0 34 38" style={{ position: 'absolute', left: x, top: y }}>
      <path d="M9 16 V11 A8 8 0 0 1 25 11 V16" fill="none" stroke={PAL.amber} strokeWidth="4" />
      <rect x="4" y="16" width="26" height="20" rx="5" fill={PAL.amber} stroke="#08090D" strokeWidth="2" />
      <circle cx="17" cy="26" r="3" fill="#08090D" />
    </svg>
  );
}

/** Cena de conteúdo parametrizada para servir 9:16 (vertical=true) ou 16:9 (vertical=false) sem crop! */
function SceneContent({ scene, localFrame, globalFrame, vertical = true }) {
  const { meta, presets, bestSurgery, backpropSteps, pca } = viralData;
  const praise = presets.find((p) => p.id === 'elogio') || presets[0];
  const negation = presets.find((p) => p.id === 'negacao') || presets[1];
  const sid = scene.id;

  // Hook — Frame 1 já precisa parar o scroll!
  if (sid === 'hook') {
    return (
      <AbsoluteFill>
        <DioramaStage src="diorama_01_lab_desk.png" opacity={0.82} scaleStart={1.08} scaleEnd={1.2} tint="rgba(56,189,248,0.16)" />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 190 : 84,
            left: vertical ? 54 : 80,
            right: vertical ? 140 : 80,
            textAlign: vertical ? 'left' : 'center',
          }}
        >
          <div className="font-mono" style={{ fontSize: vertical ? 28 : 22, color: PAL.cyan, letterSpacing: '0.16em' }}>
            SEM CAIXA-PRETA
          </div>
          <div
            className="font-display"
            style={{
              fontSize: vertical ? 92 : 84,
              fontWeight: 600,
              lineHeight: 0.98,
              letterSpacing: '-0.03em',
              marginTop: 12,
              textShadow: '0 8px 30px rgba(0,0,0,0.85)',
            }}
          >
            ABRI UMA <span style={{ color: PAL.cyan }}>IA</span> POR DENTRO
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            left: vertical ? 44 : 160,
            right: vertical ? 130 : undefined,
            bottom: vertical ? 560 : 120,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="excited" color={PAL.cyan} gesture="wave" size={vertical ? 440 : 390} />
        </div>
      </AbsoluteFill>
    );
  }

  // Specs
  if (sid === 'specs') {
    const cards = [
      { v: `${meta.paramTotal.toLocaleString('pt-BR')}`, l: 'parâmetros reais', c: PAL.bone },
      { v: '0 NUVEM', l: '100% local · Float64', c: PAL.green },
      { v: `${meta.config.n_layers}L · ${meta.config.n_heads}H · d=${meta.config.d_model}`, l: 'tudo visível na tela', c: PAL.cyan },
    ];
    return (
      <AbsoluteFill>
        <DioramaStage src="diorama_01_lab_desk.png" opacity={0.42} blur={4} tint="rgba(56,189,248,0.12)" />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 180 : 100,
            left: vertical ? 52 : 660,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: vertical ? 24 : 26,
          }}
        >
          <div className="font-mono" style={{ fontSize: 26, color: PAL.cyan, letterSpacing: '0.16em' }}>
            ESSE É O PRISMA
          </div>
          {cards.map((it, idx) => {
            const appear = interpolate(localFrame, [idx * 22, idx * 22 + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
            return (
              <div
                key={it.l}
                style={{
                  background: 'rgba(12,14,20,0.88)',
                  border: `1px solid ${it.c}55`,
                  borderRadius: 20,
                  padding: vertical ? '28px 32px' : '30px 38px',
                  opacity: appear,
                  transform: `translateY(${(1 - appear) * 28}px)`,
                }}
              >
                <div className="font-mono" style={{ fontSize: vertical ? 68 : 64, fontWeight: 600, color: it.c, lineHeight: 1.05 }}>
                  {it.v}
                </div>
                <div className="font-mono" style={{ fontSize: 24, color: PAL.muted, marginTop: 8 }}>{it.l}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 550 : 150 }}>
          <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="proud" color={PAL.cyan} gesture="point_right" size={vertical ? 300 : 380} />
        </div>
      </AbsoluteFill>
    );
  }

  // BPE + Mapa Espacial PCA 2D
  if (sid === 'bpe') {
    const merges = negation.mergeSteps;
    const mIdx = Math.min(merges.length - 1, Math.floor(interpolate(localFrame, [15, 220], [0, merges.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
    const curr = merges[mIdx] || merges[0];
    const showPca = localFrame >= 200;
    const pts = pca.points;
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const activeIds = new Set(negation.tokenIds);

    return (
      <AbsoluteFill>
        <DioramaStage
          src={showPca ? 'diorama_03_galaxy_coords.png' : 'diorama_02_bpe_factory.png'}
          opacity={0.62}
          tint="rgba(251,191,36,0.14)"
        />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 180 : 100,
            left: vertical ? 52 : 640,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div className="font-mono" style={{ fontSize: 25, color: PAL.amber, letterSpacing: '0.16em' }}>
            {showPca ? `MAPA PCA 2D REAL (V=${meta.vocabSize})` : `FÁBRICA BPE · ${mIdx}/${merges.length - 1} MERGES`}
          </div>

          {!showPca ? (
            <div style={{ background: 'rgba(12,14,20,0.88)', border: `1px solid ${PAL.amber}55`, borderRadius: 20, padding: 30 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {curr.tokens.map((tok, i) => {
                  const j = curr.mergedPositions?.includes(i);
                  return (
                    <span
                      key={i}
                      className="font-mono"
                      style={{
                        fontSize: 34,
                        padding: '10px 18px',
                        borderRadius: 10,
                        background: j ? 'rgba(251,191,36,0.24)' : 'rgba(255,255,255,0.06)',
                        border: j ? `2px solid ${PAL.amber}` : '1px solid rgba(255,255,255,0.16)',
                        color: j ? '#FDE68A' : PAL.bone,
                      }}
                    >
                      {tok}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ background: 'rgba(10,12,18,0.88)', border: `1px solid ${PAL.cyan}55`, borderRadius: 20, padding: 20 }}>
              <svg viewBox="0 0 640 420" style={{ width: '100%', height: vertical ? 440 : 420 }}>
                {pts.map((p) => {
                  const cx = 36 + ((p.x - minX) / Math.max(0.01, maxX - minX)) * 568;
                  const cy = 384 - ((p.y - minY) / Math.max(0.01, maxY - minY)) * 348;
                  const hi = activeIds.has(p.id);
                  return (
                    <g key={p.id}>
                      <circle cx={cx} cy={cy} r={hi ? 10 : 3.5} fill={hi ? PAL.cyan : 'rgba(251,191,36,0.38)'} />
                      {hi && (
                        <text x={cx + 14} y={cy + 6} fill={PAL.bone} fontSize="22" fontFamily="JetBrains Mono, monospace">
                          {p.token}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 555 : 150 }}>
          <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="curious" color={PAL.amber} gesture="point_up" size={vertical ? 290 : 380} />
        </div>
      </AbsoluteFill>
    );
  }

  // Locks — Máscara Causal
  if (sid === 'locks') {
    const mat = negation.layers[1].attnWeights[0];
    const n = mat.length;
    const cell = vertical ? 74 : 68;
    return (
      <AbsoluteFill>
        <DioramaStage src="diorama_04_glass_tower_locks.png" opacity={0.58} tint="rgba(251,191,36,0.14)" />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 190 : 100,
            left: vertical ? 52 : 660,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
          }}
        >
          <div className="font-mono" style={{ fontSize: 25, color: PAL.amber, letterSpacing: '0.16em' }}>
            MÁSCARA CAUSAL (−∞)
          </div>
          <div className="font-display" style={{ fontSize: vertical ? 56 : 52, fontWeight: 600 }}>
            Proibido espiar o futuro.
          </div>
          <div style={{ position: 'relative', background: 'rgba(10,12,18,0.88)', border: `1px solid ${PAL.amber}55`, borderRadius: 20, padding: 24, width: 'fit-content' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, ${cell}px)`, gap: 6 }}>
              {mat.flatMap((row, i) =>
                row.map((val, j) => {
                  const locked = j > i;
                  return (
                    <div
                      key={`${i}-${j}`}
                      style={{
                        width: cell,
                        height: cell * 0.72,
                        borderRadius: 6,
                        background: locked ? 'rgba(251,191,36,0.08)' : `rgba(56,189,248,${0.16 + val * 0.84})`,
                        border: locked ? '1px dashed rgba(251,191,36,0.35)' : 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {locked && <span className="font-mono" style={{ fontSize: 18, color: PAL.amber }}>−∞</span>}
                    </div>
                  );
                })
              )}
            </div>
            {/* Cadeados sobre o triângulo futuro */}
            <LockBadge x={cell * 5.2} y={40} />
            <LockBadge x={cell * 6.5} y={108} />
          </div>
        </div>
        <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 550 : 150 }}>
          <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="clever" color={PAL.amber} gesture="no" size={vertical ? 290 : 380} />
        </div>
      </AbsoluteFill>
    );
  }

  // Plot Twist da Negação
  if (sid === 'duel') {
    const flip = localFrame >= 325; // perto de "não / BUM!"
    const shake = flip && localFrame < 345 ? Math.sin(localFrame * 2.2) * 14 : 0;
    return (
      <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake * 0.5}px)` }}>
        <DioramaStage
          src={flip ? 'pris_shock_hero.png' : 'diorama_05_surgery_scale.png'}
          opacity={flip ? 0.58 : 0.55}
          tint={flip ? 'rgba(251,113,133,0.22)' : 'rgba(56,189,248,0.14)'}
        />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 190 : 96,
            left: vertical ? 52 : 640,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div className="font-mono" style={{ fontSize: 25, color: flip ? PAL.coral : PAL.cyan, letterSpacing: '0.16em' }}>
            {flip ? 'BUM! UMA PALAVRA INVERTEU TUDO' : 'TESTE CONTRASTIVO REAL'}
          </div>

          <div style={{ background: 'rgba(12,14,20,0.88)', border: `2px solid ${PAL.cyan}`, borderRadius: 22, padding: 28 }}>
            <div className="font-display" style={{ fontSize: vertical ? 42 : 38 }}>"{praise.text}"</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14 }}>
              <span className="font-display" style={{ fontSize: 44, color: PAL.green }}>{praise.predictedIntent}</span>
              <span className="font-mono" style={{ fontSize: 66, fontWeight: 600, color: PAL.cyan }}>
                {(praise.confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <div
            style={{
              background: flip ? 'rgba(32,12,18,0.92)' : 'rgba(12,14,20,0.5)',
              border: flip ? `3px solid ${PAL.coral}` : '1px solid rgba(255,255,255,0.14)',
              borderRadius: 22,
              padding: 28,
              opacity: flip ? 1 : 0.4,
            }}
          >
            <div className="font-display" style={{ fontSize: vertical ? 42 : 38 }}>
              "esse app <span style={{ color: PAL.coral, fontWeight: 700 }}>NÃO</span> ficou bom"
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14 }}>
              <span className="font-display" style={{ fontSize: 44, color: PAL.coral }}>
                {flip ? negation.predictedIntent : '—'}
              </span>
              <span className="font-mono" style={{ fontSize: 66, fontWeight: 600, color: PAL.coral }}>
                {flip ? `${(negation.confidence * 100).toFixed(1)}%` : '--.-%'}
              </span>
            </div>
          </div>
        </div>
        {!flip && (
          <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 555 : 150 }}>
            <PrisRig
              envelope={envelopeData}
              globalFrame={globalFrame}
              emotion="curious"
              color={PAL.cyan}
              gesture="point_right"
              size={vertical ? 300 : 390}
            />
          </div>
        )}
      </AbsoluteFill>
    );
  }

  // Cirurgia Causal
  if (sid === 'surgery') {
    const on = localFrame >= 165;
    const labels = meta.intentLabels.slice(0, 2); // Elogio, Crítica
    return (
      <AbsoluteFill>
        <DioramaStage src="diorama_05_surgery_scale.png" opacity={0.5} tint="rgba(52,211,153,0.18)" />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 190 : 100,
            left: vertical ? 52 : 640,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div className="font-mono" style={{ fontSize: 25, color: PAL.green, letterSpacing: '0.16em' }}>
            CIRURGIA CAUSAL · {bestSurgery.label.toUpperCase()}
          </div>
          <div className="font-display" style={{ fontSize: vertical ? 56 : 54, fontWeight: 600 }}>
            {on ? 'Neurônio desligado!' : 'Operando o cérebro da IA.'}
          </div>

          <div style={{ background: 'rgba(10,20,16,0.9)', border: `2px solid ${PAL.green}`, borderRadius: 22, padding: 32 }}>
            <div className="font-mono" style={{ fontSize: vertical ? 96 : 86, fontWeight: 600, color: PAL.green, lineHeight: 1.0 }}>
              {on ? `−${(bestSurgery.maxIntentShift * 100).toFixed(1)}pp` : 'ON'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 22 }}>
              {labels.map((lbl, idx) => {
                const pB = bestSurgery.baselineProbsIntent[idx];
                const pA = on ? bestSurgery.afterProbsIntent[idx] : pB;
                return (
                  <div key={lbl} className="font-mono" style={{ fontSize: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span>{lbl}</span>
                      <span style={{ color: PAL.green }}>{(pB * 100).toFixed(1)}% → {(pA * 100).toFixed(1)}%</span>
                    </div>
                    <div style={{ height: 18, borderRadius: 9, background: 'rgba(255,255,255,0.1)', position: 'relative' }}>
                      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pB * 100}%`, borderRight: '3px dashed #FFF', opacity: 0.55 }} />
                      <div style={{ height: '100%', width: `${pA * 100}%`, borderRadius: 9, background: idx === 0 ? PAL.green : PAL.coral }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 555 : 150 }}>
          <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="scientist" color={PAL.green} gesture="point_right" size={vertical ? 300 : 390} />
        </div>
      </AbsoluteFill>
    );
  }

  // Temperatura & Backprop
  if (sid === 'backprop') {
    const showBp = localFrame >= 165;
    const bpIdx = Math.min(backpropSteps.length - 1, Math.floor(interpolate(localFrame, [175, 420], [0, backpropSteps.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
    const bp = backpropSteps[bpIdx];
    const sweepIdx = Math.min(viralData.tempSweep.length - 1, Math.floor(interpolate(localFrame, [0, 155], [0, viralData.tempSweep.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
    const ts = viralData.tempSweep[sweepIdx];

    return (
      <AbsoluteFill>
        <DioramaStage
          src={showBp ? 'diorama_06_backprop_dominoes.png' : 'diorama_03_galaxy_coords.png'}
          opacity={0.62}
          tint={showBp ? 'rgba(192,132,252,0.28)' : 'rgba(251,191,36,0.16)'}
        />
        <div
          style={{
            position: 'absolute',
            top: vertical ? 190 : 100,
            left: vertical ? 52 : 640,
            right: vertical ? 148 : 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div className="font-mono" style={{ fontSize: 25, color: showBp ? PAL.violet : PAL.amber, letterSpacing: '0.16em' }}>
            {showBp ? `BACKPROPAGATION · PASSO ${bp.step}/10` : `TEMPERATURA T = ${ts.t.toFixed(2)}`}
          </div>

          <div style={{ background: 'rgba(14,12,22,0.9)', border: `2px solid ${showBp ? PAL.violet : PAL.amber}`, borderRadius: 22, padding: 34, textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: vertical ? 104 : 96, fontWeight: 600, color: showBp ? PAL.violet : PAL.amber, lineHeight: 1.0 }}>
              {showBp ? bp.lossAfter.toFixed(4) : `${ts.entropyLM.toFixed(2)}b`}
            </div>
            <div className="font-mono" style={{ fontSize: 24, color: PAL.muted, marginTop: 12 }}>
              {showBp ? `Cross-Entropy Loss (${backpropSteps[0].lossBefore.toFixed(2)} → ${bp.lossAfter.toFixed(4)})` : `Entropia de Shannon (cutoff #${ts.cutoffRank})`}
            </div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 555 : 150 }}>
          <PrisRig
            envelope={envelopeData}
            globalFrame={globalFrame}
            emotion={showBp ? 'hyper' : 'curious'}
            color={showBp ? PAL.violet : PAL.amber}
            gesture={showBp ? 'rewind' : 'point_up'}
            size={vertical ? 300 : 390}
          />
        </div>
      </AbsoluteFill>
    );
  }

  // CTA Final
  return (
    <AbsoluteFill>
      <DioramaStage src="diorama_01_lab_desk.png" opacity={0.62} tint="rgba(56,189,248,0.16)" />
      <div
        style={{
          position: 'absolute',
          top: vertical ? 190 : 120,
          left: vertical ? 52 : 640,
          right: vertical ? 148 : 80,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <div className="font-mono" style={{ fontSize: 24, color: PAL.green, letterSpacing: '0.16em' }}>
          AUDITADO NA MATEMÁTICA
        </div>
        <div className="font-display" style={{ fontSize: vertical ? 110 : 112, fontWeight: 600, letterSpacing: '0.1em', lineHeight: 0.95 }}>
          PRISMA
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {[
            `${(meta.valAccuracy * 100).toFixed(1)}% val acc`,
            `${meta.corpusTotal} frases`,
            `grad ${meta.gradCheck.maxRelErr.toExponential(2)}`,
          ].map((b) => (
            <span
              key={b}
              className="font-mono"
              style={{
                fontSize: 24,
                padding: '10px 18px',
                borderRadius: 12,
                background: 'rgba(12,14,20,0.9)',
                border: `1px solid ${PAL.green}66`,
                color: PAL.bone,
              }}
            >
              {b}
            </span>
          ))}
        </div>
        <div
          className="font-mono"
          style={{
            marginTop: 12,
            width: 'fit-content',
            padding: '16px 28px',
            borderRadius: 999,
            background: PAL.cyan,
            color: '#060608',
            fontSize: 26,
            fontWeight: 600,
          }}
        >
          github.com/cauacreis/ShowAI
        </div>
      </div>
      <div style={{ position: 'absolute', left: vertical ? 56 : 140, bottom: vertical ? 555 : 150 }}>
        <PrisRig envelope={envelopeData} globalFrame={globalFrame} emotion="confident" color={PAL.cyan} gesture="wave" size={vertical ? 320 : 400} />
      </div>
    </AbsoluteFill>
  );
}

export function PrisViralVertical({ showSafeZones = false }) {
  const globalFrame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: PAL.bg }}>
      <Audio src={staticFile('audio/master_audio.wav')} />
      {wordData.scenes.map((sc) => {
        const from = Math.round(sc.start * fps);
        const dur = Math.max(1, Math.round((sc.end - sc.start) * fps));
        return (
          <Sequence key={sc.id} from={from} durationInFrames={dur} name={sc.id}>
            <SceneContent scene={sc} localFrame={globalFrame - from} globalFrame={globalFrame} vertical />
          </Sequence>
        );
      })}
      <ViralSubtitles words={wordData.words} globalFrame={globalFrame} vertical />
      <SafeZoneGuide active={showSafeZones} />
    </AbsoluteFill>
  );
}

export function PrisViralLandscape() {
  const globalFrame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: PAL.bg }}>
      <Audio src={staticFile('audio/master_audio.wav')} />
      {wordData.scenes.map((sc) => {
        const from = Math.round(sc.start * fps);
        const dur = Math.max(1, Math.round((sc.end - sc.start) * fps));
        return (
          <Sequence key={sc.id} from={from} durationInFrames={dur} name={sc.id}>
            <SceneContent scene={sc} localFrame={globalFrame - from} globalFrame={globalFrame} vertical={false} />
          </Sequence>
        );
      })}
      <ViralSubtitles words={wordData.words} globalFrame={globalFrame} vertical={false} />
    </AbsoluteFill>
  );
}
