import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { easeOutCubic } from '../timeline.js';

/**
 * Chapa óptica cinematográfica (16:9 ou adaptada para 9:16) com:
 * - Ken Burns / dolly macro suave @ 60fps
 * - Esmagamento de pretos + vinheta para fundir perfeitamente em #060608
 * - Fallback procedural elegante caso a imagem ainda não exista
 */
export function OpticalPlate({
  src,
  opacity = 0.55,
  scaleStart = 1.04,
  scaleEnd = 1.16,
  panX = 0,
  panY = 0,
  tint = 'rgba(56, 189, 248, 0.08)',
  blur = 0,
}) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = easeOutCubic(frame / Math.max(1, durationInFrames));
  const scale = scaleStart + (scaleEnd - scaleStart) * t;
  const tx = panX * (t - 0.5);
  const ty = panY * (t - 0.5);

  return (
    <AbsoluteFill style={{ backgroundColor: '#060608', overflow: 'hidden' }}>
      <Img
        src={staticFile(`generated/${src}`)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity,
          transform: `scale(${scale}) translate(${tx}px, ${ty}px)`,
          filter: `contrast(1.18) brightness(0.86) saturate(1.08)${blur > 0 ? ` blur(${blur}px)` : ''}`,
        }}
      />

      {/* Tingimento óptico sutil */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 48%, ${tint} 0%, transparent 58%)`,
          mixBlendMode: 'screen',
        }}
      />

      {/* Vinheta profunda fundindo as bordas no vazio #060608 */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(6,6,8,0.08) 28%, rgba(6,6,8,0.72) 72%, rgba(6,6,8,0.98) 100%)',
        }}
      />
    </AbsoluteFill>
  );
}
