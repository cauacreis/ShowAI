import React from 'react';
import { spring, useVideoConfig } from 'remotion';

const HIGHLIGHT_TOKENS = {
  ia: '#38BDF8',
  prisma: '#38BDF8',
  '3.366': '#34D399',
  'três': '#34D399',
  nuvem: '#34D399',
  visível: '#FBBF24',
  tokens: '#FBBF24',
  fatia: '#FBBF24',
  mapa: '#38BDF8',
  cadeado: '#FBBF24',
  colar: '#FB7185',
  elogio: '#34D399',
  não: '#FB7185',
  bum: '#FB7185',
  crítica: '#FB7185',
  operar: '#34D399',
  desligo: '#34D399',
  neurônio: '#34D399',
  temperatura: '#FBBF24',
  erro: '#C084FC',
  corrigem: '#C084FC',
  oitenta: '#34D399',
  gradiente: '#FBBF24',
  matemática: '#38BDF8',
  github: '#38BDF8',
};

/**
 * Legendas cinéticas virais (chunks de 3-4 palavras sincronizados com word_timestamps.json).
 * No 9:16, posicionada na faixa segura central-baixa (bottom ≈ 380px, acima dos 240px de UI!).
 */
export function ViralSubtitles({ words, globalFrame, vertical = true }) {
  const { fps } = useVideoConfig();
  const nowSec = globalFrame / fps;

  // Acha índice da palavra ativa
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (nowSec >= words[i].start - 0.04 && nowSec <= words[i].end + 0.14) {
      activeIdx = i;
      break;
    }
    if (nowSec > words[i].end) activeIdx = i;
  }
  if (activeIdx < 0) return null;

  // Agrupa em janelas de 4 palavras
  const chunkSize = vertical ? 3 : 5;
  const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
  const chunk = words.slice(chunkStart, chunkStart + chunkSize);

  return (
    <div
      style={{
        position: 'absolute',
        left: vertical ? 48 : 160,
        right: vertical ? 132 : 160,
        bottom: vertical ? 340 : 48,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: vertical ? '10px 14px' : '8px 14px',
        zIndex: 50,
        pointerEvents: 'none',
      }}
    >
      {chunk.map((item, i) => {
        const realIdx = chunkStart + i;
        const isCurrent = realIdx === activeIdx && nowSec <= item.end + 0.2;
        const clean = item.word.toLowerCase().replace(/[^a-záâãàéêíóôõúç0-9.]/g, '');
        const accent = HIGHLIGHT_TOKENS[clean];
        const wordStartFrame = Math.floor(item.start * fps);
        const pop = isCurrent
          ? spring({ frame: Math.max(0, globalFrame - wordStartFrame), fps, config: { damping: 12, stiffness: 260 } })
          : 0;

        return (
          <span
            key={`${realIdx}-${item.word}`}
            className="font-display"
            style={{
              fontSize: vertical ? (isCurrent ? 64 : 56) : isCurrent ? 44 : 38,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
              color: isCurrent ? accent || '#FFFFFF' : accent ? `${accent}CC` : 'rgba(244,244,245,0.86)',
              background: isCurrent ? 'rgba(6,6,8,0.82)' : 'rgba(6,6,8,0.58)',
              padding: vertical ? '6px 14px' : '4px 12px',
              borderRadius: 12,
              border: isCurrent ? `2px solid ${accent || 'rgba(255,255,255,0.35)'}` : '1px solid rgba(255,255,255,0.08)',
              transform: `scale(${isCurrent ? 0.94 + pop * 0.14 : 1})`,
              textShadow: '0 4px 14px rgba(0,0,0,0.85)',
            }}
          >
            {item.word}
          </span>
        );
      })}
    </div>
  );
}
