import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import filmData from './data/prisma_film_data.json';
import { easeOutExpo, PALETTE, VERTICAL_SCENES } from './timeline.js';
import { OpticalPlate } from './components/OpticalPlate.jsx';

function VHook({ meta }) {
  const f = useCurrentFrame();
  const t = easeOutExpo(interpolate(f, [15, 65], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, alignItems: 'center', justifyContent: 'center', padding: 72 }}>
      <OpticalPlate src="plate_matte_prism_hero.png" opacity={0.72} scaleStart={1.25} scaleEnd={1.38} />
      <div style={{ textAlign: 'center', zIndex: 2, opacity: t, transform: `translateY(${(1 - t) * 30}px)` }}>
        <div className="font-mono" style={{ fontSize: 22, color: PALETTE.positive, letterSpacing: '0.18em' }}>
          ABRA A CAIXA
        </div>
        <div className="font-display" style={{ fontSize: 132, fontWeight: 600, letterSpacing: '0.12em', marginTop: 18 }}>
          PRISMA
        </div>
        <div className="font-mono" style={{ fontSize: 26, color: PALETTE.muted, marginTop: 18 }}>
          {meta.paramTotal.toLocaleString('pt-BR')} params · 100% local
        </div>
      </div>
    </AbsoluteFill>
  );
}

function VSpecs({ meta }) {
  const f = useCurrentFrame();
  const p = easeOutExpo(interpolate(f, [10, 80], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, justifyContent: 'center', padding: 76, gap: 40 }}>
      <OpticalPlate src="plate_obsidian_grid.png" opacity={0.55} scaleStart={1.2} scaleEnd={1.3} />
      <div style={{ zIndex: 2, display: 'flex', flexDirection: 'column', gap: 38 }}>
        <div className="font-display" style={{ fontSize: 64, fontWeight: 500, letterSpacing: '-0.03em' }}>
          Pequeno de propósito.
        </div>
        {[
          { val: `${Math.round(meta.paramTotal * p).toLocaleString('pt-BR')}`, lbl: 'parâmetros reais', col: PALETTE.bone },
          { val: '0', lbl: 'APIs externas / nuvem', col: PALETTE.surgery },
          { val: '100%', lbl: 'dimensões visíveis', col: PALETTE.attention },
        ].map((it) => (
          <div
            key={it.lbl}
            style={{
              background: 'rgba(14,14,18,0.86)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 22,
              padding: '38px 44px',
            }}
          >
            <div className="font-mono" style={{ fontSize: 96, fontWeight: 600, color: it.col, lineHeight: 1.0 }}>
              {it.val}
            </div>
            <div className="font-mono" style={{ fontSize: 24, color: PALETTE.muted, marginTop: 10 }}>
              {it.lbl}
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function VDuel({ praise, negation }) {
  const f = useCurrentFrame();
  const snap = f >= 270; // 4.5s local = 10.5s global!
  const t = easeOutExpo(interpolate(f, [270, 330], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, justifyContent: 'center', padding: 68, gap: 40 }}>
      <OpticalPlate
        src="plate_layered_glass.png"
        opacity={0.45}
        scaleStart={1.25}
        scaleEnd={1.38}
        tint={snap ? 'rgba(251,113,133,0.16)' : 'rgba(251,191,36,0.12)'}
      />
      <div style={{ zIndex: 2, display: 'flex', flexDirection: 'column', gap: 38 }}>
        <div className="font-display" style={{ fontSize: 70, fontWeight: 500, letterSpacing: '-0.03em' }}>
          Uma palavra. <span style={{ color: snap ? PALETTE.negative : PALETTE.attention }}>Muda tudo.</span>
        </div>

        <div style={{ background: 'rgba(14,14,18,0.88)', border: `1px solid ${PALETTE.positive}66`, borderRadius: 24, padding: 44 }}>
          <div className="font-display" style={{ fontSize: 44 }}>"{praise.text}"</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 28 }}>
            <span className="font-display" style={{ fontSize: 46, color: PALETTE.surgery }}>{praise.predictedIntent}</span>
            <span className="font-mono" style={{ fontSize: 76, fontWeight: 600, color: PALETTE.positive }}>
              {(praise.confidence * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        <div
          style={{
            background: snap ? 'rgba(26,12,18,0.92)' : 'rgba(14,14,18,0.55)',
            border: snap ? `2px solid ${PALETTE.negative}` : '1px solid rgba(255,255,255,0.12)',
            borderRadius: 24,
            padding: 44,
            opacity: snap ? Math.max(0.4, t) : 0.45,
          }}
        >
          <div className="font-display" style={{ fontSize: 44 }}>
            "esse app <span style={{ color: snap ? PALETTE.negative : PALETTE.bone }}>não</span> ficou bom"
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 28 }}>
            <span className="font-display" style={{ fontSize: 46, color: snap ? PALETTE.negative : PALETTE.zinc }}>
              {snap ? negation.predictedIntent : '—'}
            </span>
            <span className="font-mono" style={{ fontSize: 76, fontWeight: 600, color: snap ? PALETTE.negative : PALETTE.zinc }}>
              {snap ? `${(negation.confidence * 100).toFixed(1)}%` : '--.-%'}
            </span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function VSurgery({ bestSurgery }) {
  const f = useCurrentFrame();
  const t = easeOutExpo(interpolate(f, [20, 120], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, justifyContent: 'center', padding: 68, gap: 36 }}>
      <OpticalPlate src="plate_optical_lens.png" opacity={0.48} scaleStart={1.25} scaleEnd={1.36} tint="rgba(52,211,153,0.16)" />
      <div style={{ zIndex: 2, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <div className="font-mono" style={{ fontSize: 24, color: PALETTE.surgery, letterSpacing: '0.16em' }}>
          CIRURGIA CAUSAL · GHOST DIFF
        </div>
        <div className="font-display" style={{ fontSize: 66, fontWeight: 500, letterSpacing: '-0.03em' }}>
          Desligamos um único neurônio ({bestSurgery.label}).
        </div>
        <div style={{ background: 'rgba(12,24,18,0.92)', border: `1px solid ${PALETTE.surgery}77`, borderRadius: 24, padding: 52, textAlign: 'center' }}>
          <div className="font-mono" style={{ fontSize: 120, fontWeight: 600, color: PALETTE.surgery }}>
            −{(bestSurgery.maxIntentShift * t * 100).toFixed(1)}pp
          </div>
          <div className="font-mono" style={{ fontSize: 26, color: PALETTE.muted, marginTop: 14 }}>
            impacto real na confiança · ΔH = +{bestSurgery.entropyLMDelta.toFixed(2)} bits
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function VBackprop({ backpropSteps }) {
  const f = useCurrentFrame();
  const idx = Math.min(backpropSteps.length - 1, Math.floor(interpolate(f, [15, 210], [0, backpropSteps.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const curr = backpropSteps[idx];
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, justifyContent: 'center', padding: 68, gap: 34 }}>
      <OpticalPlate src="plate_synaptic_macro.png" opacity={0.62} scaleStart={1.3} scaleEnd={1.18} tint="rgba(192,132,252,0.28)" />
      <div style={{ zIndex: 2, display: 'flex', flexDirection: 'column', gap: 34, textAlign: 'center' }}>
        <div className="font-mono" style={{ fontSize: 24, color: PALETTE.gradient, letterSpacing: '0.16em' }}>
          BACKPROP AO VIVO · PASSO {curr.step}/10
        </div>
        <div className="font-display" style={{ fontSize: 70, fontWeight: 500 }}>
          O erro volta. Os pesos aprendem.
        </div>
        <div className="font-mono" style={{ fontSize: 124, fontWeight: 600, color: PALETTE.gradient }}>
          {curr.lossAfter.toFixed(4)}
        </div>
        <div className="font-mono" style={{ fontSize: 26, color: PALETTE.muted }}>
          Cross-Entropy Loss ({backpropSteps[0].lossBefore.toFixed(2)} → {curr.lossAfter.toFixed(4)})
        </div>
      </div>
    </AbsoluteFill>
  );
}

function VOutro({ meta }) {
  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, alignItems: 'center', justifyContent: 'center', padding: 72 }}>
      <OpticalPlate src="plate_matte_prism_hero.png" opacity={0.58} scaleStart={1.26} scaleEnd={1.2} tint="rgba(52,211,153,0.14)" />
      <div style={{ zIndex: 2, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <div className="font-mono" style={{ fontSize: 22, color: PALETTE.surgery, letterSpacing: '0.14em' }}>
          {(meta.valAccuracy * 100).toFixed(1)}% VAL ACC · GRAD CHECK {meta.gradCheck.maxRelErr.toExponential(2)}
        </div>
        <div className="font-display" style={{ fontSize: 140, fontWeight: 600, letterSpacing: '0.12em' }}>
          PRISMA
        </div>
        <div
          className="font-mono"
          style={{
            padding: '16px 34px',
            borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(14,14,18,0.85)',
            fontSize: 24,
            color: PALETTE.positive,
          }}
        >
          github.com/cauacreis/ShowAI
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function PrismaVertical() {
  const { meta, presets, bestSurgery, backpropSteps } = filmData;
  const praise = presets.find((p) => p.id === 'elogio') || presets[0];
  const negation = presets.find((p) => p.id === 'negacao') || presets[1];
  const [v0, v1, v2, v3, v4, v5] = VERTICAL_SCENES;

  return (
    <AbsoluteFill style={{ backgroundColor: '#060608' }}>
      <Audio src={staticFile('audio/vertical_audio.wav')} />
      <Sequence from={v0.from} durationInFrames={v0.durationInFrames}><VHook meta={meta} /></Sequence>
      <Sequence from={v1.from} durationInFrames={v1.durationInFrames}><VSpecs meta={meta} /></Sequence>
      <Sequence from={v2.from} durationInFrames={v2.durationInFrames}><VDuel praise={praise} negation={negation} /></Sequence>
      <Sequence from={v3.from} durationInFrames={v3.durationInFrames}><VSurgery bestSurgery={bestSurgery} /></Sequence>
      <Sequence from={v4.from} durationInFrames={v4.durationInFrames}><VBackprop backpropSteps={backpropSteps} /></Sequence>
      <Sequence from={v5.from} durationInFrames={v5.durationInFrames}><VOutro meta={meta} /></Sequence>
    </AbsoluteFill>
  );
}
