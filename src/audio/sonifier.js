/**
 * PRISMA — Sonificação procedural via Web Audio API.
 * Zero arquivos externos. Desligada por padrão até clique explícito do usuário.
 */

class PrismaSonifier {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) this.ensureContext();
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.09, type = 'sine', gainPeak = 0.05) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playMergeClick(rank = 0) {
    const freq = 320 + (rank % 18) * 28;
    this.playTone(freq, 0.055, 'triangle', 0.035);
  }

  playAttentionChime(weight = 0.5) {
    const freq = 260 + Math.min(1, Math.max(0, weight)) * 520;
    this.playTone(freq, 0.14, 'sine', 0.03);
  }

  playStepTick(stageIdx = 0) {
    const scale = [196, 220, 246.9, 261.6, 293.7, 329.6, 392, 440, 523.3];
    const freq = scale[Math.max(0, Math.min(scale.length - 1, stageIdx))];
    this.playTone(freq, 0.08, 'sine', 0.025);
  }

  playSoftmaxResolve() {
    this.playTone(392, 0.12, 'sine', 0.03);
    setTimeout(() => this.playTone(587.3, 0.18, 'sine', 0.03), 50);
  }

  playBackpropSweep() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.32);

    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.32);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.04, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }
}

export const sonifier = new PrismaSonifier();
