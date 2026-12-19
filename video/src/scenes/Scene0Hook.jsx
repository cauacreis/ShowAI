import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 0 — Hook (0:00 - 0:07 | Beats 0 - 14 | 420 frames)
 * Beat 8 (frame 240): corte seco + sub + lockup PRISMA.
 */
export function Scene0Hook({ meta }) {
  const frame = useCurrentFrame();

  const introAlpha = interpolate(frame, [0, 30], [0, 1], { extrapolateRight: 'clamp' });
  const line1In = easeOutExpo(interpolate(frame, [28, 80], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const line1Out = interpolate(frame, [215, 238], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const hit = frame >= 240;
  const hitT = easeOutExpo(interpolate(frame, [240, 290], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const flash = interpolate(frame, [240, 258], [0.55, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const chroma = interpolate(frame, [240, 260], [3.5, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const beamProgress = easeOutExpo(interpolate(frame, [10, 120], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_matte_prism_hero.png"
        opacity={0.72 * introAlpha}
        scaleStart={1.06}
        scaleEnd={1.18}
        tint="rgba(56, 189, 248, 0.14)"
      />

      {/* Feixes ópticos procedurais reforçando a refração do prisma */}
      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{ position: 'absolute', inset: 0, opacity: 0.65 * introAlpha }}
      >
        <line
          x1="0"
          y1="540"
          x2={960 * beamProgress}
          y2="540"
          stroke="rgba(244,244,245,0.55)"
          strokeWidth="1.5"
        />
        {[
          { y2: 330, color: PALETTE.positive },
          { y2: 470, color: PALETTE.attention },
          { y2: 610, color: PALETTE.negative },
          { y2: 750, color: PALETTE.gradient },
        ].map((b, i) => (
          <line
            key={i}
            x1="960"
            y1="540"
            x2={960 + 960 * Math.max(0, (beamProgress - 0.35) / 0.65)}
            y2={540 + (b.y2 - 540) * Math.max(0, (beamProgress - 0.35) / 0.65)}
            stroke={b.color}
            strokeWidth="1.4"
            strokeOpacity={hit ? 0.55 : 0.32}
          />
        ))}
      </svg>

      {/* Flash branco sutil no impacto do beat 8 */}
      {flash > 0 && (
        <AbsoluteFill style={{ backgroundColor: '#F4F4F5', opacity: flash }} />
      )}

      {/* Frase 1: "Toda IA parece mágica." */}
      {!hit && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 120 }}>
          <div
            className="font-display"
            style={{
              fontSize: 92,
              fontWeight: 500,
              letterSpacing: '-0.035em',
              color: PALETTE.bone,
              opacity: line1In * line1Out,
              transform: `translateY(${(1 - line1In) * 34}px)`,
              textAlign: 'center',
            }}
          >
            Toda IA parece mágica.
          </div>
        </AbsoluteFill>
      )}

      {/* Frase 2 + Wordmark PRISMA (Beat 8) */}
      {hit && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 28 }}>
          <div
            className="font-display"
            style={{
              fontSize: 44,
              fontWeight: 400,
              letterSpacing: '-0.02em',
              color: PALETTE.muted,
              opacity: hitT,
              transform: `translateY(${(1 - hitT) * 18}px)`,
            }}
          >
            Até você abrir a caixa.
          </div>

          <div
            className="font-display"
            style={{
              fontSize: 164,
              fontWeight: 600,
              letterSpacing: '0.14em',
              color: PALETTE.bone,
              lineHeight: 0.95,
              transform: `scale(${0.92 + hitT * 0.08})`,
              opacity: hitT,
              textShadow:
                chroma > 0.2
                  ? `${-chroma}px 0 rgba(56,189,248,0.85), ${chroma}px 0 rgba(251,113,133,0.85)`
                  : 'none',
            }}
          >
            PRISMA
          </div>

          <div
            className="font-mono"
            style={{
              fontSize: 18,
              letterSpacing: '0.18em',
              color: PALETTE.positive,
              opacity: interpolate(frame, [268, 320], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            }}
          >
            {`${meta.paramTotal.toLocaleString('pt-BR')} PARÂMETROS · ${meta.config.n_layers}L/${meta.config.n_heads}H · 100% LOCAL`}
          </div>
        </AbsoluteFill>
      )}

      <FilmGrain sceneLabel="00 · HOOK" accent={PALETTE.positive} timecode="00:00 — 00:07" />
    </AbsoluteFill>
  );
}
