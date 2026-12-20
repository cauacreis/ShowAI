import React from 'react';
import { AbsoluteFill } from 'remotion';

/**
 * Guia visual de safe zones de Reels / TikTok / YouTube Shorts (9:16 1080x1920).
 * OFF no render final, ON apenas no contact_sheet_safezones.png!
 */
export function SafeZoneGuide({ active = false }) {
  if (!active) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 99 }}>
      {/* Top 140px */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140, background: 'rgba(251,113,133,0.22)', borderBottom: '2px dashed #FB7185' }} />
      {/* Bottom 240px */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 240, background: 'rgba(251,113,133,0.22)', borderTop: '2px dashed #FB7185' }} />
      {/* Right 130px (ícones curtir/comentar) */}
      <div style={{ position: 'absolute', top: 140, bottom: 240, right: 0, width: 130, background: 'rgba(251,191,36,0.20)', borderLeft: '2px dashed #FBBF24' }} />
      <div className="font-mono" style={{ position: 'absolute', top: 16, left: 20, fontSize: 22, color: '#FB7185', fontWeight: 600 }}>
        SAFE ZONE DEBUG · 140px top / 240px bot / 130px right
      </div>
    </AbsoluteFill>
  );
}
