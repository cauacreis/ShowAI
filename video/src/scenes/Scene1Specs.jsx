import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 1 — Specs Nuas (0:07 - 0:13 | Beats 14 - 26 | 360 frames)
 * Contadores tabular-nums correndo rápido e travando no beat.
 */
export function Scene1Specs({ meta }) {
  const frame = useCurrentFrame();

  const cards = [
    {
      target: meta.paramTotal,
      fmt: (v) => Math.round(v).toLocaleString('pt-BR'),
      label: 'Parâmetros reais',
      sub: 'Float64 · weight tying',
      color: PALETTE.bone,
      delay: 10,
    },
    {
      target: 0,
      fmt: (v) => `${Math.round(v)}`,
      label: 'APIs externas',
      sub: 'Zero nuvem · offline',
      color: PALETTE.surgery,
      delay: 35,
    },
    {
      target: meta.config.d_model,
      fmt: (v) => `${meta.config.n_layers}L / ${meta.config.n_heads}H / d=${Math.round(v)}`,
      label: 'Arquitetura aberta',
      sub: `d_ff = ${meta.config.d_ff} · maxSeqLen = ${meta.config.maxSeqLen}`,
      color: PALETTE.positive,
      delay: 60,
    },
    {
      target: 100,
      fmt: (v) => `${Math.round(v)}%`,
      label: 'Dimensões visíveis',
      sub: 'Zero reticências na UI',
      color: PALETTE.attention,
      delay: 85,
    },
  ];

  const headerT = easeOutExpo(interpolate(frame, [0, 42], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_obsidian_grid.png"
        opacity={0.58}
        scaleStart={1.03}
        scaleEnd={1.12}
        panX={-32}
        tint="rgba(56, 189, 248, 0.08)"
      />

      <AbsoluteFill style={{ padding: '110px 96px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div
          style={{
            opacity: headerT,
            transform: `translateY(${(1 - headerT) * 24}px)`,
          }}
        >
          <div className="font-mono" style={{ fontSize: 18, color: PALETTE.zinc, letterSpacing: '0.16em' }}>
            HONESTIDADE CIENTÍFICA
          </div>
          <div
            className="font-display"
            style={{
              fontSize: 78,
              fontWeight: 500,
              letterSpacing: '-0.03em',
              marginTop: 10,
              color: PALETTE.bone,
            }}
          >
            Pequeno de propósito. Inteiro à vista.
          </div>
        </div>

        {/* Grid suíço 2×2 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 28,
          }}
        >
          {cards.map((c, idx) => {
            const p = easeOutExpo(
              interpolate(frame, [c.delay, c.delay + 68], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            );
            const shown = c.target === 0 ? 0 : c.target * p;
            return (
              <div
                key={idx}
                style={{
                  background: 'rgba(14,14,18,0.78)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 18,
                  padding: '44px 48px',
                  opacity: interpolate(frame, [c.delay, c.delay + 24], [0, 1], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  }),
                  transform: `translateY(${(1 - p) * 26}px)`,
                }}
              >
                <div
                  className="font-mono"
                  style={{
                    fontSize: 92,
                    fontWeight: 600,
                    letterSpacing: '-0.04em',
                    color: c.color,
                    lineHeight: 1.0,
                  }}
                >
                  {c.fmt(shown)}
                </div>
                <div
                  className="font-display"
                  style={{ fontSize: 30, fontWeight: 500, color: PALETTE.bone, marginTop: 18 }}
                >
                  {c.label}
                </div>
                <div
                  className="font-mono"
                  style={{ fontSize: 18, color: PALETTE.muted, marginTop: 8 }}
                >
                  {c.sub}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="font-mono"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 17,
            color: PALETTE.zinc,
            borderTop: '1px solid rgba(255,255,255,0.09)',
            paddingTop: 18,
          }}
        >
          <span>V = {meta.vocabSize} tokens BPE · {meta.numMerges} merges</span>
          <span>Corpus real: {meta.corpusTotal} frases PT-BR ({meta.corpusTrain} tr / {meta.corpusVal} val)</span>
        </div>
      </AbsoluteFill>

      <FilmGrain sceneLabel="01 · SPECS NUAS" accent={PALETTE.surgery} timecode="00:07 — 00:13" />
    </AbsoluteFill>
  );
}
