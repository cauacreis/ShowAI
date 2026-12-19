/**
 * PRISMA Launch Film — Relógio Mestre Musical (única fonte de verdade).
 * 120 BPM exatos -> 1 beat = 0.5s = 30 frames @ 60fps | 1 compasso = 2.0s = 120 frames.
 */

export const FPS = 60;
export const BPM = 120;
export const FRAMES_PER_BEAT = (60 / BPM) * FPS; // 30
export const MASTER_WIDTH = 1920;
export const MASTER_HEIGHT = 1080;
export const VERTICAL_WIDTH = 1080;
export const VERTICAL_HEIGHT = 1920;

export const beat = (b) => Math.round(b * FRAMES_PER_BEAT);

export const MASTER_SCENES = [
  { id: 'hook', label: '0. Hook', startBeat: 0, endBeat: 14 },           // 0:00 - 0:07 (7s)
  { id: 'specs', label: '1. Specs Nuas', startBeat: 14, endBeat: 26 },   // 0:07 - 0:13 (6s)
  { id: 'embed', label: '2. Texto -> Vetor', startBeat: 26, endBeat: 42 }, // 0:13 - 0:21 (8s)
  { id: 'duel', label: '3. Duelo da Negação', startBeat: 42, endBeat: 70 }, // 0:21 - 0:35 (14s)
  { id: 'xray', label: '4. Raio-X & Cirurgia', startBeat: 70, endBeat: 92 }, // 0:35 - 0:46 (11s)
  { id: 'control', label: '5. Controle & Incerteza', startBeat: 92, endBeat: 108 }, // 0:46 - 0:54 (8s)
  { id: 'backprop', label: '6. Backprop Ao Vivo', startBeat: 108, endBeat: 128 }, // 0:54 - 1:04 (10s)
  { id: 'outro', label: '7. Selo Científico', startBeat: 128, endBeat: 150 }, // 1:04 - 1:15 (11s)
].map((s) => ({
  ...s,
  from: beat(s.startBeat),
  durationInFrames: beat(s.endBeat - s.startBeat),
  startSec: s.startBeat * 0.5,
  endSec: s.endBeat * 0.5,
}));

export const MASTER_TOTAL_FRAMES = beat(150); // 4500 frames = 75.0s

export const VERTICAL_SCENES = [
  { id: 'v_hook', label: 'Hook', startBeat: 0, endBeat: 6 },       // 3s
  { id: 'v_specs', label: 'Specs', startBeat: 6, endBeat: 12 },    // 3s
  { id: 'v_duel', label: 'Duelo', startBeat: 12, endBeat: 30 },    // 9s
  { id: 'v_surgery', label: 'Cirurgia', startBeat: 30, endBeat: 40 }, // 5s
  { id: 'v_backprop', label: 'Backprop', startBeat: 40, endBeat: 48 }, // 4s
  { id: 'v_outro', label: 'Outro', startBeat: 48, endBeat: 56 },   // 4s
].map((s) => ({
  ...s,
  from: beat(s.startBeat),
  durationInFrames: beat(s.endBeat - s.startBeat),
  startSec: s.startBeat * 0.5,
  endSec: s.endBeat * 0.5,
}));

export const VERTICAL_TOTAL_FRAMES = beat(56); // 1680 frames = 28.0s

export const PALETTE = {
  bg: '#060608',
  panel: '#0E0E12',
  hairline: 'rgba(255,255,255,0.11)',
  bone: '#F4F4F5',
  zinc: '#71717A',
  muted: '#A1A1AA',
  positive: '#38BDF8',
  positiveDeep: '#0EA5E9',
  negative: '#FB7185',
  negativeDeep: '#E11D48',
  attention: '#FBBF24',
  gradient: '#C084FC',
  surgery: '#34D399',
};

// Easings cinematográficos secos (nunca linear ou bounce infantil)
export function easeOutExpo(t) {
  const x = Math.max(0, Math.min(1, t));
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInOutQuart(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}
