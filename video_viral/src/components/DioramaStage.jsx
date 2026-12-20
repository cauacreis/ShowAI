import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/**
 * DioramaStage — Fundo cinematográfico 3D em miniatura com dolly macro 60fps,
 * integração de pretos no #08090D e grão sutil.
 */
export function DioramaStage({
  src,
  opacity = 0.72,
  scaleStart = 1.05,
  scaleEnd = 1.16,
  panX = 0,
  panY = 0,
  tint = 'rgba(56,189,248,0.10)',
  blur = 0,
  durationOverride = null,
}) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const dur = durationOverride || durationInFrames || 1;
  const x = Math.max(0, Math.min(1, frame / dur));
  const t = 1 - Math.pow(1 - x, 2.2);
  const scale = scaleStart + (scaleEnd - scaleStart) * t;
  const tx = panX * (t - 0.5);
  const ty = panY * (t - 0.5);

  return (
    <AbsoluteFill style={{ backgroundColor: '#08090D', overflow: 'hidden' }}>
      <Img
        src={staticFile(`generated/${src}`)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity,
          transform: `scale(${scale}) translate(${tx}px, ${ty}px)`,
          filter: `contrast(1.12) brightness(0.86) saturate(1.12)${blur > 0 ? ` blur(${blur}px)` : ''}`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 42%, ${tint} 0%, transparent 62%)`,
          mixBlendMode: 'screen',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(8,9,13,0.72) 0%, rgba(8,9,13,0.16) 28%, rgba(8,9,13,0.22) 64%, rgba(8,9,13,0.92) 100%)',
        }}
      />
    </AbsoluteFill>
  );
}
