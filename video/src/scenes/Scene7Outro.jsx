import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 7 — Selo Científico & Outro (1:04 - 1:15 | Beats 128 - 150 | 660 frames)
 */
export function Scene7Outro({ meta }) {
  const frame = useCurrentFrame();

  const sealIn = easeOutExpo(interpolate(frame, [0, 65], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const sealOut = interpolate(frame, [265, 315], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lockupIn = easeOutExpo(interpolate(frame, [305, 385], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const fadeOut = interpolate(frame, [590, 660], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const showLockup = frame >= 295;

  const stats = [
    { val: `${meta.corpusTotal}`, label: 'Frases PT-BR', color: PALETTE.bone },
    { val: `${(meta.valAccuracy * 100).toFixed(1)}%`, label: 'Acurácia validação', color: PALETTE.surgery },
    { val: `${meta.valPerplexity.toFixed(2)}`, label: 'Perplexidade LM', color: PALETTE.positive },
    { val: meta.gradCheck.maxRelErr.toExponential(3), label: `Grad Check (${meta.gradCheck.totalChecks}/${meta.gradCheck.totalChecks})`, color: PALETTE.attention },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg, opacity: fadeOut }}>
      <OpticalPlate
        src="plate_matte_prism_hero.png"
        opacity={showLockup ? 0.56 : 0.25}
        scaleStart={1.16}
        scaleEnd={1.03}
        tint="rgba(52, 211, 153, 0.12)"
      />

      {!showLockup ? (
        <AbsoluteFill
          style={{
            padding: '120px 104px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 48,
            opacity: sealIn * sealOut,
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div className="font-mono" style={{ fontSize: 18, color: PALETTE.surgery, letterSpacing: '0.18em' }}>
              SELO DE AUTENTICIDADE CIENTÍFICA · APROVADO
            </div>
            <div className="font-display" style={{ fontSize: 78, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 12 }}>
              Verificado por diferenças finitas.
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24 }}>
            {stats.map((s) => (
              <div
                key={s.label}
                style={{
                  background: 'rgba(14,14,18,0.86)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 16,
                  padding: '40px 28px',
                  textAlign: 'center',
                }}
              >
                <div className="font-mono" style={{ fontSize: 48, fontWeight: 600, color: s.color }}>
                  {s.val}
                </div>
                <div className="font-mono" style={{ fontSize: 16, color: PALETTE.muted, marginTop: 12 }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: 24,
            opacity: lockupIn,
            transform: `scale(${0.95 + lockupIn * 0.05})`,
          }}
        >
          <div
            className="font-display"
            style={{ fontSize: 168, fontWeight: 600, letterSpacing: '0.16em', color: PALETTE.bone, lineHeight: 0.95 }}
          >
            PRISMA
          </div>
          <div
            className="font-display"
            style={{ fontSize: 34, fontWeight: 400, color: PALETTE.muted, letterSpacing: '-0.01em' }}
          >
            Observatório em Tempo Real de um Micro-Transformer Local
          </div>
          <div
            className="font-mono"
            style={{
              marginTop: 18,
              padding: '14px 30px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.18)',
              background: 'rgba(14,14,18,0.8)',
              fontSize: 22,
              color: PALETTE.positive,
              letterSpacing: '0.04em',
            }}
          >
            github.com/cauacreis/ShowAI
          </div>
        </AbsoluteFill>
      )}

      <FilmGrain sceneLabel="07 · SELO & ENCERRAMENTO" accent={PALETTE.surgery} timecode="01:04 — 01:15" />
    </AbsoluteFill>
  );
}
