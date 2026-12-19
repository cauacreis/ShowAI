import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { PALETTE } from '../timeline.js';

/**
 * Cena 5 — Controle & Incerteza (0:46 - 0:54 | Beats 92 - 108 | 480 frames)
 * Sweep real de Temperatura (0.05 -> 2.50) + Entropia em bits + Whip-cut pelos 5 presets reais.
 */
export function Scene5Control({ tempSweep, presets, meta }) {
  const frame = useCurrentFrame();

  // 0..255 frames: sweep de Temperatura real
  const sweepIdx = Math.min(
    tempSweep.length - 1,
    Math.floor(interpolate(frame, [10, 245], [0, tempSweep.length - 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }))
  );
  const sample = tempSweep[sweepIdx] || tempSweep[0];
  const maxEnt = Math.log2(meta.vocabSize);
  const entRatio = Math.min(1, sample.entropyLM / maxEnt);
  const circ = 2 * Math.PI * 76;

  // 255..480: whip-cut rítmico pelos 5 presets reais
  const showPresets = frame >= 252;
  const pIdx = Math.min(presets.length - 1, Math.floor(Math.max(0, frame - 252) / 45));
  const activePreset = presets[pIdx] || presets[0];
  const presetColors = [PALETTE.surgery, PALETTE.negative, PALETTE.attention, PALETTE.positive, PALETTE.muted];

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <AbsoluteFill style={{ padding: '96px 86px', display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div className="font-mono" style={{ fontSize: 16, color: PALETTE.positive, letterSpacing: '0.16em' }}>
              {showPresets ? '5 PARES CONTRASTIVOS REAIS' : 'TEMPERATURA · TOP-P · ENTROPIA DE SHANNON'}
            </div>
            <div className="font-display" style={{ fontSize: 68, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 6 }}>
              {showPresets ? 'Cinco frases. Zero truques.' : 'Controle fino da incerteza.'}
            </div>
          </div>
          {!showPresets && (
            <div className="font-mono" style={{ fontSize: 56, fontWeight: 600, color: PALETTE.attention }}>
              T = {sample.t.toFixed(2)}
            </div>
          )}
        </div>

        {!showPresets ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr', gap: 30, flex: 1 }}>
            {/* Espectro real do vocabulário */}
            <div
              style={{
                background: 'rgba(14,14,18,0.88)',
                border: '1px solid rgba(255,255,255,0.11)',
                borderRadius: 18,
                padding: '34px 38px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: PALETTE.muted }}>
                <span>ESPECTRO COMPLETO DO VOCABULÁRIO (V={meta.vocabSize})</span>
                <span style={{ color: PALETTE.surgery }}>Cutoff Top-P: #{sample.cutoffRank}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 340, paddingBottom: 12 }}>
                {sample.spectrum60.map((bar, i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: `${Math.max(3, Math.pow(bar.p, 0.45) * 100)}%`,
                      borderRadius: 3,
                      backgroundColor: bar.kept ? PALETTE.positive : 'rgba(113,113,122,0.28)',
                    }}
                  />
                ))}
              </div>

              <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 18 }}>
                <span>
                  Líder: <strong style={{ color: PALETTE.bone }}>"{sample.top1Token}"</strong>
                </span>
                <span style={{ color: PALETTE.positive }}>{(sample.top1Prob * 100).toFixed(1)}%</span>
              </div>
            </div>

            {/* Gauge de Entropia de Shannon */}
            <div
              style={{
                background: 'rgba(14,14,18,0.88)',
                border: '1px solid rgba(255,255,255,0.11)',
                borderRadius: 18,
                padding: 36,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 24,
              }}
            >
              <svg width="210" height="210" viewBox="0 0 210 210" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="105" cy="105" r="76" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
                <circle
                  cx="105"
                  cy="105"
                  r="76"
                  fill="none"
                  stroke={PALETTE.positive}
                  strokeWidth="14"
                  strokeDasharray={`${circ * entRatio} ${circ * (1 - entRatio)}`}
                  strokeLinecap="round"
                />
              </svg>
              <div style={{ textAlign: 'center' }}>
                <div className="font-mono" style={{ fontSize: 56, fontWeight: 600, color: PALETTE.bone }}>
                  {sample.entropyLM.toFixed(2)}
                </div>
                <div className="font-mono" style={{ fontSize: 17, color: PALETTE.muted }}>
                  bits · máx {maxEnt.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Whip-cut pelos 5 presets reais */
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 36 }}>
            <div
              style={{
                background: 'rgba(14,14,18,0.9)',
                border: `1px solid ${presetColors[pIdx]}66`,
                borderRadius: 22,
                padding: '64px 72px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div className="font-mono" style={{ fontSize: 18, color: presetColors[pIdx], letterSpacing: '0.16em' }}>
                  PRESET {pIdx + 1}/5 · {activePreset.short.toUpperCase()}
                </div>
                <div className="font-display" style={{ fontSize: 64, fontWeight: 500, marginTop: 14 }}>
                  "{activePreset.text}"
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="font-display" style={{ fontSize: 54, fontWeight: 600, color: presetColors[pIdx] }}>
                  {activePreset.predictedIntent}
                </div>
                <div className="font-mono" style={{ fontSize: 68, fontWeight: 600, color: PALETTE.bone }}>
                  {(activePreset.confidence * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 16 }}>
              {presets.map((p, i) => (
                <div
                  key={p.id}
                  className="font-mono"
                  style={{
                    flex: 1,
                    padding: '16px 20px',
                    borderRadius: 12,
                    border: i === pIdx ? `1px solid ${presetColors[i]}` : '1px solid rgba(255,255,255,0.08)',
                    background: i === pIdx ? 'rgba(255,255,255,0.07)' : 'rgba(14,14,18,0.55)',
                    fontSize: 15,
                    color: i === pIdx ? PALETTE.bone : PALETTE.zinc,
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>{p.short}</span>
                  <span>{(p.confidence * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </AbsoluteFill>

      <FilmGrain sceneLabel="05 · CONTROLE & INCERTEZA" accent={PALETTE.positive} timecode="00:46 — 00:54" />
    </AbsoluteFill>
  );
}
