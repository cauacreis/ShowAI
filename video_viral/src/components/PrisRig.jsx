import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/**
 * PRIS — Rig 2.5D vetorial ultra-polido fiel ao mascot_master_sheet.png:
 * - Cabeça triangular de prisma de vidro fumê chanfrado com reflexos especulares
 * - Corpo compacto alumínio anodizado preto fosco (#0E0E12) com LED no peito
 * - Visor OLED curvo com lip-sync REAL guiado por voice_envelope.json (60fps)
 * - Piscar natural determinístico, head bob, squash & stretch e gestos das mãos
 * - Óculos de laboratório quando emotion === 'scientist'
 */
export function PrisRig({
  envelope,
  globalFrame,
  emotion = 'excited',
  color = '#38BDF8',
  gesture = 'wave',
  size = 340,
  style = {},
}) {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const envFrame = envelope?.frames?.[Math.min(Math.max(0, globalFrame), (envelope?.frames?.length || 1) - 1)] || {
    r: 0,
    p: 0,
    a: 0,
    s: 0,
  };
  const amp = envFrame.r; // 0..1

  // Respiração e head bob rítmico guiado pela voz
  const idleBob = Math.sin(globalFrame * 0.085) * 6;
  const speakBob = amp * -8 * Math.abs(Math.sin(globalFrame * 0.25));
  const headTilt =
    emotion === 'shock'
      ? Math.sin(globalFrame * 0.5) * 3 - 6
      : emotion === 'curious'
        ? -6 + Math.sin(globalFrame * 0.07) * 3
        : Math.sin(globalFrame * 0.06) * 3 + amp * Math.sin(globalFrame * 0.22) * 3.5;

  // Squash & stretch sutil nos picos de ênfase
  const squashY = 1 + (envFrame.s ? 0.045 : amp * 0.025);
  const squashX = 1 / Math.sqrt(squashY);

  // Piscar determinístico natural (a cada ~150 frames por 6 frames)
  const blinkCycle = globalFrame % 162;
  const isBlinking = emotion !== 'shock' && blinkCycle >= 146 && blinkCycle <= 152;

  // Expressão dos olhos no visor OLED
  const eyeScaleY = isBlinking ? 0.12 : emotion === 'shock' ? 1.32 : emotion === 'clever' ? 0.72 : 1.0;
  const eyeScaleX = emotion === 'shock' ? 1.25 : 1.0;

  // Boca OLED modulada pela amplitude RMS REAL da voz
  const mouthOpen = Math.max(0.08, amp * 1.15);
  const mouthH = emotion === 'shock' ? 24 + amp * 14 : 6 + mouthOpen * 20;
  const mouthW = emotion === 'shock' ? 30 : 28 + amp * 22;

  // Entrada elástica suave
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 130, mass: 0.9 },
  });

  // Gestos das mãozinhas magnéticas flutuantes
  const waveAngle = gesture === 'wave' ? Math.sin(globalFrame * 0.22) * 28 : 0;
  const leftArmY =
    gesture === 'shock'
      ? -34
      : gesture === 'wave'
        ? -26 + Math.sin(globalFrame * 0.22) * 14
        : gesture === 'rewind'
          ? -12 + Math.sin(globalFrame * 0.35) * 22
          : Math.sin(globalFrame * 0.09) * 5;
  const rightArmY =
    gesture === 'shock'
      ? -38
      : gesture === 'point_right'
        ? -14 + Math.sin(globalFrame * 0.12) * 4
        : gesture === 'point_up'
          ? -46 + Math.sin(globalFrame * 0.14) * 5
          : gesture === 'no'
            ? -22 + Math.sin(globalFrame * 0.3) * 6
            : Math.sin(globalFrame * 0.09 + 1.2) * 5;
  const rightArmX = gesture === 'point_right' ? 22 : gesture === 'no' ? Math.sin(globalFrame * 0.35) * 10 : 0;

  const uid = `pris-${emotion}-${color.replace('#', '')}`;

  return (
    <div
      style={{
        width: size,
        height: size * 1.12,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `translateY(${idleBob + speakBob}px) scale(${(0.85 + enter * 0.15) * squashX}, ${(0.85 + enter * 0.15) * squashY})`,
        transformOrigin: '50% 85%',
        filter: `drop-shadow(0 20px 36px rgba(0,0,0,0.65))`,
        ...style,
      }}
    >
      <svg viewBox="0 0 320 360" width="100%" height="100%" style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id={`${uid}-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B4252" stopOpacity="0.92" />
            <stop offset="45%" stopColor="#12141C" stopOpacity="0.95" />
            <stop offset="100%" stopColor={color} stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id={`${uid}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#262832" />
            <stop offset="50%" stopColor="#111218" />
            <stop offset="100%" stopColor="#07070A" />
          </linearGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Sombra de contato no chão */}
        <ellipse cx="160" cy="342" rx="72" ry="12" fill="rgba(0,0,0,0.55)" />
        {/* Aura suave atrás da cabeça */}
        <circle cx="160" cy="145" r="126" fill={`url(#${uid}-glow)`} />

        {/* CORPO (alumínio anodizado preto fosco) */}
        <g>
          {/* Pernas curtas */}
          <rect x="122" y="294" width="30" height="44" rx="14" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
          <rect x="168" y="294" width="30" height="44" rx="14" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
          {/* Torso arredondado */}
          <rect x="104" y="218" width="112" height="96" rx="44" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
          {/* LED no peito pulsando com a voz */}
          <circle cx="182" cy="252" r={5.5 + amp * 2.5} fill={color} opacity={0.78 + amp * 0.22} />
          <circle cx="182" cy="252" r={10 + amp * 4} fill={color} opacity={0.18 + amp * 0.16} />

          {/* Luva / mão esquerda flutuante */}
          <g transform={`translate(${68}, ${246 + leftArmY}) rotate(${waveAngle})`}>
            <rect x="-18" y="-26" width="36" height="58" rx="18" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
            <circle cx="0" cy="-22" r="7" fill={color} opacity="0.45" />
          </g>

          {/* Luva / mão direita flutuante */}
          <g transform={`translate(${252 + rightArmX}, ${246 + rightArmY}) rotate(${gesture === 'point_right' ? -68 : gesture === 'point_up' ? -15 : 0})`}>
            <rect x="-18" y="-26" width="36" height="58" rx="18" fill={`url(#${uid}-body)`} stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
            <circle cx="0" cy="-22" r="7" fill={color} opacity="0.45" />
          </g>
        </g>

        {/* CABEÇA — Prisma triangular chanfrado de vidro fumê */}
        <g transform={`rotate(${headTilt} 160 198)`}>
          {/* Conector do pescoço */}
          <rect x="138" y="198" width="44" height="28" rx="10" fill="#181922" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />

          {/* Silhueta do prisma chanfrado */}
          <path
            d="M 136 42 Q 160 14 184 42 L 268 176 Q 282 212 240 212 L 80 212 Q 38 212 52 176 Z"
            fill={`url(#${uid}-glass)`}
            stroke="rgba(255,255,255,0.34)"
            strokeWidth="2.5"
          />
          {/* Reflexo especular de vidro na borda esquerda */}
          <path
            d="M 142 52 Q 158 32 174 52 L 250 174"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Micro-trilhas de circuito dentro do cristal */}
          <path d="M 160 44 L 160 88 M 136 96 L 136 72 L 150 62 M 184 96 L 184 72 L 170 62" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="1.8" />

          {/* VISOR OLED CURVO */}
          <rect x="92" y="106" width="136" height="84" rx="34" fill="#040508" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
          <rect x="98" y="111" width="124" height="22" rx="11" fill="rgba(255,255,255,0.06)" />

          {/* Olhos OLED expressivos */}
          <g transform={`translate(132 138) scale(${eyeScaleX} ${eyeScaleY})`}>
            <rect x="-12" y="-14" width="24" height="28" rx="12" fill={color} />
            <circle cx="4" cy="-5" r="4" fill="#FFFFFF" opacity="0.7" />
          </g>
          <g transform={`translate(188 138) scale(${eyeScaleX} ${eyeScaleY})`}>
            <rect x="-12" y="-14" width="24" height="28" rx="12" fill={color} />
            <circle cx="4" cy="-5" r="4" fill="#FFFFFF" opacity="0.7" />
          </g>

          {/* Óculos de cientista quando em modo Cirurgia Causal */}
          {emotion === 'scientist' && (
            <g>
              <rect x="108" y="118" width="48" height="38" rx="12" fill="rgba(52,211,153,0.12)" stroke="#34D399" strokeWidth="3.5" />
              <rect x="164" y="118" width="48" height="38" rx="12" fill="rgba(52,211,153,0.12)" stroke="#34D399" strokeWidth="3.5" />
              <line x1="156" y1="136" x2="164" y2="136" stroke="#34D399" strokeWidth="3.5" />
            </g>
          )}

          {/* Boca OLED — lip-sync real pela amplitude RMS */}
          {emotion === 'shock' ? (
            <ellipse cx="160" cy="170" rx={mouthW / 2} ry={mouthH / 2} fill={color} opacity="0.95" />
          ) : amp > 0.1 ? (
            <rect
              x={160 - mouthW / 2}
              y={170 - mouthH / 2}
              width={mouthW}
              height={mouthH}
              rx={Math.min(mouthH / 2, 12)}
              fill={color}
            />
          ) : (
            <path d="M 145 168 Q 160 179 175 168" fill="none" stroke={color} strokeWidth="5.5" strokeLinecap="round" />
          )}
        </g>
      </svg>
    </div>
  );
}
