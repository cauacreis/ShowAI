import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

/**
 * Grão de filme analógico (2.5%) + grade milimetrada ultra-sutil + safe markers industriais.
 */
export function FilmGrain({ sceneLabel = '', showGrid = true, accent = '#38BDF8', timecode = '' }) {
  const frame = useCurrentFrame();
  // Shift discreto determinístico por frame (nunca Math.random)
  const ox = ((frame * 37) % 120) - 60;
  const oy = ((frame * 53) % 120) - 60;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {showGrid && (
        <AbsoluteFill
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.028) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.028) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            opacity: 0.65,
          }}
        />
      )}

      {/* Grão SVG procedural */}
      <AbsoluteFill
        style={{
          opacity: 0.032,
          transform: `translate(${ox}px, ${oy}px) scale(1.15)`,
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Moldura técnica hairline nos cantos */}
      <div
        style={{
          position: 'absolute',
          inset: 34,
          border: '1px solid rgba(255,255,255,0.07)',
          borderRadius: 6,
        }}
      />

      {/* Micro telemetria editorial */}
      {sceneLabel && (
        <div
          className="font-mono"
          style={{
            position: 'absolute',
            top: 48,
            left: 56,
            fontSize: 15,
            letterSpacing: '0.16em',
            color: 'rgba(244,244,245,0.52)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: accent,
              display: 'inline-block',
            }}
          />
          <span>{sceneLabel.toUpperCase()}</span>
        </div>
      )}

      {timecode && (
        <div
          className="font-mono"
          style={{
            position: 'absolute',
            top: 48,
            right: 56,
            fontSize: 15,
            letterSpacing: '0.1em',
            color: 'rgba(161,161,170,0.55)',
          }}
        >
          {timecode}
        </div>
      )}
    </AbsoluteFill>
  );
}
