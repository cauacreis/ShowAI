import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 3 — O Duelo da Negação (Money Shot | 0:21 - 0:35 | Beats 42 - 70 | 840 frames)
 * Esq: "esse app ficou muito bom" -> Elogio 95.5%
 * Beat 57 (frame 450, 28.5s global): snap no token "não" -> arcos coral -> Crítica 99.7%
 */
function AttentionArcs({ preset, color, highlightNeg = false, progress = 1 }) {
  const tokens = preset.tokens;
  const T = tokens.length;
  const row = preset.layers[1].attnWeights[0][T - 1];
  const W = 740;
  const slot = W / Math.max(1, T);

  return (
    <svg viewBox={`0 0 ${W} 190`} style={{ width: '100%', height: 185 }}>
      {row.map((w, j) => {
        if (w < 0.02) return null;
        const x1 = (T - 0.5) * slot;
        const x2 = (j + 0.5) * slot;
        const dist = Math.abs(x1 - x2);
        const cy = Math.max(18, 128 - dist * 0.25);
        const isNeg = highlightNeg && tokens[j].includes('não');
        const stroke = isNeg ? PALETTE.negative : color;
        return (
          <path
            key={j}
            d={`M ${x1} 138 Q ${(x1 + x2) / 2} ${cy} ${x2} 138`}
            fill="none"
            stroke={stroke}
            strokeWidth={isNeg ? 2 + w * 10 : 1.2 + w * 6.5}
            strokeOpacity={(0.22 + w * 0.78) * progress}
            strokeLinecap="round"
          />
        );
      })}
      {tokens.map((tok, i) => {
        const x = (i + 0.5) * slot;
        const isNeg = highlightNeg && tok.includes('não');
        return (
          <g key={i}>
            <circle
              cx={x}
              cy={138}
              r={isNeg ? 7.5 : 4.5}
              fill={isNeg ? PALETTE.negative : i === T - 1 ? color : '#71717A'}
            />
            <text
              x={x}
              y={168}
              textAnchor="middle"
              fill={isNeg ? PALETTE.negative : PALETTE.bone}
              fontSize={isNeg ? '20' : '15'}
              fontWeight={isNeg ? '600' : '400'}
              fontFamily="JetBrains Mono, monospace"
            >
              {tok.replace('␣', '')}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MiniHeatmap({ preset, color }) {
  const mat = preset.layers[1].attnWeights[0];
  const n = mat.length;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, gap: 3 }}>
      {mat.flatMap((row, i) =>
        row.map((val, j) => {
          const masked = j > i;
          return (
            <div
              key={`${i}-${j}`}
              style={{
                height: 22,
                borderRadius: 3,
                backgroundColor: masked
                  ? 'rgba(255,255,255,0.03)'
                  : color === 'coral'
                    ? `rgba(251,113,133,${0.12 + val * 0.88})`
                    : `rgba(251,191,36,${0.12 + val * 0.88})`,
              }}
            />
          );
        })
      )}
    </div>
  );
}

export function Scene3Duel({ praise, negation }) {
  const frame = useCurrentFrame();

  // 0..100: intro placa de vidro estratificado
  const introPlate = interpolate(frame, [0, 85, 130], [0.7, 0.5, 0.2], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const leftIn = easeOutExpo(interpolate(frame, [55, 135], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  // Snap do "não" em frame 450 (global 28.5s = beat 57)
  const negSnap = frame >= 450;
  const negIn = easeOutExpo(interpolate(frame, [450, 520], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const negFlash = interpolate(frame, [450, 468], [0.4, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const calloutIn = easeOutExpo(interpolate(frame, [555, 635], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  // Um cálculo real (Q·K^T)/sqrt(4) da frase de negação
  const qLast = negation.layers[1].Q_last.slice(0, 4);
  const kLast = negation.layers[1].K_all[negation.seqLen - 1].slice(0, 4);
  const rawScore = negation.layers[1].scoresRaw[0][negation.seqLen - 1][negation.seqLen - 1];
  const scaledScore = negation.layers[1].scoresScaled[0][negation.seqLen - 1][negation.seqLen - 1];

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_layered_glass.png"
        opacity={introPlate}
        scaleStart={1.04}
        scaleEnd={1.18}
        tint={negSnap ? 'rgba(251, 113, 133, 0.14)' : 'rgba(251, 191, 36, 0.12)'}
      />

      {negFlash > 0 && (
        <AbsoluteFill style={{ backgroundColor: PALETTE.negative, opacity: negFlash * 0.45 }} />
      )}

      <AbsoluteFill style={{ padding: '96px 78px', display: 'flex', flexDirection: 'column', gap: 26 }}>
        {/* Cabeçalho */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="font-display" style={{ fontSize: 64, fontWeight: 500, letterSpacing: '-0.03em' }}>
            {negSnap ? (
              <>
                Uma palavra. <span style={{ color: PALETTE.negative }}>Muda tudo.</span>
              </>
            ) : (
              'O duelo da negação.'
            )}
          </div>
          <div className="font-mono" style={{ fontSize: 17, color: PALETTE.attention }}>
            ATENÇÃO CAUSAL · CAMADA 2
          </div>
        </div>

        {/* Split-screen */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, flex: 1 }}>
          {/* ESQUERDA: Elogio */}
          <div
            style={{
              background: 'rgba(14,14,18,0.84)',
              border: '1px solid rgba(56,189,248,0.32)',
              borderRadius: 18,
              padding: '32px 34px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              opacity: leftIn,
              transform: `translateX(${(1 - leftIn) * -32}px)`,
            }}
          >
            <div>
              <div className="font-mono" style={{ fontSize: 15, color: PALETTE.positive, letterSpacing: '0.14em' }}>
                SEM NEGAÇÃO
              </div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 500, marginTop: 8 }}>
                "{praise.text}"
              </div>
            </div>

            <AttentionArcs preset={praise} color={PALETTE.attention} progress={leftIn} />
            <MiniHeatmap preset={praise} color="amber" />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 20 }}>
              <span className="font-display" style={{ fontSize: 36, color: PALETTE.surgery }}>
                {praise.predictedIntent}
              </span>
              <span className="font-mono" style={{ fontSize: 64, fontWeight: 600, color: PALETTE.positive }}>
                {(praise.confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          {/* DIREITA: Negação */}
          <div
            style={{
              background: negSnap ? 'rgba(22,12,16,0.9)' : 'rgba(14,14,18,0.45)',
              border: negSnap ? '1px solid rgba(251,113,133,0.62)' : '1px solid rgba(255,255,255,0.09)',
              borderRadius: 18,
              padding: '32px 34px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              opacity: negSnap ? Math.max(0.2, negIn) : 0.35,
              transform: negSnap ? `scale(${0.98 + negIn * 0.02})` : 'scale(0.98)',
            }}
          >
            <div>
              <div className="font-mono" style={{ fontSize: 15, color: PALETTE.negative, letterSpacing: '0.14em' }}>
                COM NEGAÇÃO
              </div>
              <div className="font-display" style={{ fontSize: 38, fontWeight: 500, marginTop: 8 }}>
                "esse app{' '}
                <span
                  style={{
                    color: negSnap ? PALETTE.negative : PALETTE.bone,
                    background: negSnap ? 'rgba(251,113,133,0.18)' : 'transparent',
                    padding: negSnap ? '0 10px' : 0,
                    borderRadius: 8,
                  }}
                >
                  não
                </span>{' '}
                ficou bom"
              </div>
            </div>

            <AttentionArcs preset={negation} color={PALETTE.attention} highlightNeg={negSnap} progress={negSnap ? negIn : 0.15} />
            <MiniHeatmap preset={negation} color={negSnap ? 'coral' : 'amber'} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 20 }}>
              <span className="font-display" style={{ fontSize: 36, color: negSnap ? PALETTE.negative : PALETTE.zinc }}>
                {negSnap ? negation.predictedIntent : '—'}
              </span>
              <span className="font-mono" style={{ fontSize: 64, fontWeight: 600, color: negSnap ? PALETTE.negative : PALETTE.zinc }}>
                {negSnap ? `${(negation.confidence * 100).toFixed(1)}%` : '--.-%'}
              </span>
            </div>
          </div>
        </div>

        {/* Zoom real de 1 cálculo (Q·K^T)/sqrt(4) */}
        <div
          className="font-mono"
          style={{
            opacity: calloutIn,
            transform: `translateY(${(1 - calloutIn) * 18}px)`,
            background: 'rgba(14,14,18,0.88)',
            border: '1px solid rgba(251,191,36,0.35)',
            borderRadius: 12,
            padding: '16px 26px',
            fontSize: 17,
            color: PALETTE.muted,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>
            <strong style={{ color: PALETTE.attention }}>(Q·Kᵀ)/√4</strong> = [
            {qLast.map((v, i) => `(${v.toFixed(2)}·${kLast[i].toFixed(2)})`).join(' + ')}] ÷ 2
          </span>
          <span style={{ color: PALETTE.bone }}>
            raw = {rawScore.toFixed(3)} → scaled = <strong style={{ color: PALETTE.attention }}>{scaledScore.toFixed(3)}</strong>
          </span>
        </div>
      </AbsoluteFill>

      <FilmGrain
        sceneLabel="03 · DUELO DA NEGAÇÃO"
        accent={negSnap ? PALETTE.negative : PALETTE.attention}
        timecode="00:21 — 00:35"
      />
    </AbsoluteFill>
  );
}
