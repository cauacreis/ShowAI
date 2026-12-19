import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

function geluExact(z) {
  return 0.5 * z * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (z + 0.044715 * z * z * z)));
}

/**
 * Cena 4 — Raio-X & Cirurgia Causal (0:35 - 0:46 | Beats 70 - 92 | 660 frames)
 * Grafo MLP 8->16->8 + Curva GELU SVG + Switch físico em frame 330 (40.5s global) -> Ghost Diff real!
 */
export function Scene4XRay({ negation, bestSurgery, meta }) {
  const frame = useCurrentFrame();

  const introT = easeOutExpo(interpolate(frame, [0, 55], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  // Switch da Cirurgia Causal em 40.5s global (5.5s local = frame 330)
  const surgeryOn = frame >= 330;
  const surgT = easeOutExpo(interpolate(frame, [330, 410], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const surgFlash = interpolate(frame, [330, 348], [0.35, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const mlp = negation.layers[0].mlp;
  const dModel = meta.config.d_model;
  const dFf = meta.config.d_ff;
  const ablatedIdx = 13; // L1·H13 (maior impacto real: 45.85pp)
  const zVal = mlp.preAct[ablatedIdx] ?? 0;
  const gVal = geluExact(zVal);

  // Curva GELU SVG
  const geluPts = [];
  for (let i = 0; i <= 60; i++) {
    const x = -3.2 + (i / 60) * 6.4;
    const sx = 32 + ((x + 3.2) / 6.4) * 396;
    const sy = 178 - ((geluExact(x) + 0.6) / 3.9) * 148;
    geluPts.push(`${sx},${sy}`);
  }
  const cz = Math.max(-3.2, Math.min(3.2, zVal));
  const dotX = 32 + ((cz + 3.2) / 6.4) * 396;
  const dotY = 178 - ((geluExact(cz) + 0.6) / 3.9) * 148;

  // Barras Ghost Diff
  const labels = meta.intentLabels;
  const baseP = bestSurgery.baselineProbsIntent;
  const afterP = bestSurgery.afterProbsIntent;

  // Coordenadas do grafo MLP 8->16->8
  const inYs = Array.from({ length: dModel }, (_, i) => 60 + (i / (dModel - 1)) * 340);
  const hYs = Array.from({ length: dFf }, (_, j) => 36 + (j / (dFf - 1)) * 388);
  const outYs = Array.from({ length: dModel }, (_, k) => 60 + (k / (dModel - 1)) * 340);

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_layered_glass.png"
        opacity={0.42}
        scaleStart={1.08}
        scaleEnd={1.2}
        panY={-20}
        tint={surgeryOn ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.10)'}
      />

      {surgFlash > 0 && (
        <AbsoluteFill style={{ backgroundColor: PALETTE.surgery, opacity: surgFlash * 0.3 }} />
      )}

      <AbsoluteFill style={{ padding: '92px 78px', display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ opacity: introT }}>
            <div className="font-mono" style={{ fontSize: 16, color: surgeryOn ? PALETTE.surgery : PALETTE.positive, letterSpacing: '0.16em' }}>
              {surgeryOn ? `CIRURGIA CAUSAL · ${bestSurgery.label.toUpperCase()} ABLADO` : 'RESIDUAL STREAM 8D · MLP + GELU'}
            </div>
            <div className="font-display" style={{ fontSize: 64, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 4 }}>
              {surgeryOn ? (
                <>
                  Desligue um neurônio. <span style={{ color: PALETTE.surgery }}>Meça o Δ real.</span>
                </>
              ) : (
                'Por dentro de uma camada.'
              )}
            </div>
          </div>

          {/* Switch físico */}
          <div
            className="font-mono"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              background: surgeryOn ? 'rgba(52,211,153,0.14)' : 'rgba(14,14,18,0.82)',
              border: surgeryOn ? `1px solid ${PALETTE.surgery}` : '1px solid rgba(255,255,255,0.14)',
              borderRadius: 999,
              padding: '10px 20px',
              fontSize: 16,
              color: surgeryOn ? PALETTE.surgery : PALETTE.muted,
            }}
          >
            <span>{bestSurgery.label}</span>
            <div style={{ width: 52, height: 28, borderRadius: 99, background: surgeryOn ? PALETTE.surgery : 'rgba(255,255,255,0.18)', position: 'relative' }}>
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: '#060608',
                  position: 'absolute',
                  top: 3,
                  left: surgeryOn ? 27 : 3,
                }}
              />
            </div>
            <span>{surgeryOn ? 'OFF' : 'ON'}</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 28, flex: 1 }}>
          {/* Grafo MLP 8 -> 16 -> 8 */}
          <div
            style={{
              background: 'rgba(14,14,18,0.84)',
              border: '1px solid rgba(255,255,255,0.11)',
              borderRadius: 18,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div className="font-mono" style={{ fontSize: 15, color: PALETTE.zinc, marginBottom: 8 }}>
              MLP CAMADA 1 · {dModel} → {dFf} → {dModel} · ATIVAÇÕES REAIS
            </div>
            <svg viewBox="0 0 820 460" style={{ width: '100%', flex: 1 }}>
              {/* Conexões camada 1 */}
              {inYs.map((iy, i) =>
                hYs.map((hy, j) => {
                  const isAbl = surgeryOn && j === ablatedIdx;
                  const w = mlp.W1[i * dFf + j] * mlp.input[i];
                  const mag = Math.min(1, Math.abs(w) / 0.8);
                  if (mag < 0.16 && j !== ablatedIdx) return null;
                  return (
                    <line
                      key={`a-${i}-${j}`}
                      x1="90"
                      y1={iy}
                      x2="410"
                      y2={hy}
                      stroke={isAbl ? PALETTE.surgery : w >= 0 ? PALETTE.positive : PALETTE.negative}
                      strokeOpacity={isAbl ? 0.18 : 0.12 + mag * 0.48}
                      strokeWidth={isAbl ? 0.8 : 0.8 + mag * 2}
                    />
                  );
                })
              )}
              {/* Conexões camada 2 */}
              {hYs.map((hy, j) =>
                outYs.map((oy, k) => {
                  const isAbl = surgeryOn && j === ablatedIdx;
                  const w = mlp.W2[j * dModel + k] * mlp.act[j];
                  const mag = Math.min(1, Math.abs(w) / 0.8);
                  if (mag < 0.16 && j !== ablatedIdx) return null;
                  return (
                    <line
                      key={`b-${j}-${k}`}
                      x1="410"
                      y1={hy}
                      x2="730"
                      y2={oy}
                      stroke={isAbl ? PALETTE.surgery : w >= 0 ? PALETTE.positive : PALETTE.negative}
                      strokeOpacity={isAbl ? 0.15 : 0.12 + mag * 0.48}
                      strokeWidth={isAbl ? 0.8 : 0.8 + mag * 2}
                    />
                  );
                })
              )}
              {/* Nós */}
              {inYs.map((y, i) => (
                <circle key={`in-${i}`} cx="90" cy={y} r="9" fill={mlp.input[i] >= 0 ? PALETTE.positive : PALETTE.negative} stroke="#060608" strokeWidth="2" />
              ))}
              {hYs.map((y, j) => {
                const isAbl = j === ablatedIdx;
                return (
                  <g key={`h-${j}`}>
                    <circle
                      cx="410"
                      cy={y}
                      r={isAbl ? 12 : 7.5}
                      fill={isAbl && surgeryOn ? '#060608' : mlp.act[j] >= 0 ? PALETTE.positive : PALETTE.negative}
                      stroke={isAbl ? PALETTE.surgery : 'rgba(255,255,255,0.4)'}
                      strokeWidth={isAbl ? 3 : 1}
                    />
                    {isAbl && (
                      <g>
                        <rect
                          x="428"
                          y={y - 13}
                          width={surgeryOn ? 112 : 52}
                          height="26"
                          rx="6"
                          fill="rgba(6,6,8,0.92)"
                          stroke={PALETTE.surgery}
                          strokeWidth="1.2"
                        />
                        <text x="438" y={y + 5} fill={PALETTE.surgery} fontSize="14" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                          H{j}{surgeryOn ? ' ZERADO' : ''}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
              {outYs.map((y, k) => (
                <circle key={`out-${k}`} cx="730" cy={y} r="9" fill={mlp.out[k] >= 0 ? PALETTE.positive : PALETTE.negative} stroke="#060608" strokeWidth="2" />
              ))}
            </svg>
          </div>

          {/* Direita: Curva GELU + Ghost Diff */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div
              style={{
                background: 'rgba(14,14,18,0.84)',
                border: '1px solid rgba(255,255,255,0.11)',
                borderRadius: 18,
                padding: '22px 26px',
              }}
            >
              <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: PALETTE.muted, marginBottom: 6 }}>
                <span>GELU (GPT-2 tanh)</span>
                <span style={{ color: PALETTE.attention }}>
                  z={zVal.toFixed(2)} → {surgeryOn ? '0.00 (ablado)' : gVal.toFixed(2)}
                </span>
              </div>
              <svg viewBox="0 0 460 200" style={{ width: '100%', height: 175 }}>
                <line x1="32" y1="156" x2="428" y2="156" stroke="rgba(255,255,255,0.12)" />
                <line x1="230" y1="20" x2="230" y2="184" stroke="rgba(255,255,255,0.12)" />
                <polyline fill="none" stroke={PALETTE.positive} strokeWidth="3" points={geluPts.join(' ')} />
                <circle cx={dotX} cy={surgeryOn ? 156 : dotY} r="8" fill={surgeryOn ? PALETTE.surgery : PALETTE.attention} stroke="#060608" strokeWidth="2.5" />
              </svg>
            </div>

            {/* Ghost Diff Real */}
            <div
              style={{
                background: surgeryOn ? 'rgba(12,22,18,0.9)' : 'rgba(14,14,18,0.84)',
                border: surgeryOn ? '1px solid rgba(52,211,153,0.48)' : '1px solid rgba(255,255,255,0.11)',
                borderRadius: 18,
                padding: '24px 28px',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 20,
              }}
            >
              <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
                <span style={{ color: PALETTE.surgery }}>GHOST DIFF · BASELINE vs ABLADO</span>
                <span style={{ color: PALETTE.bone }}>
                  ΔH = {surgeryOn ? `+${bestSurgery.entropyLMDelta.toFixed(2)}b` : '0.00b'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                {labels.map((lbl, idx) => {
                  const pB = baseP[idx];
                  const pA = surgeryOn ? pB + (afterP[idx] - pB) * surgT : pB;
                  const diff = afterP[idx] - pB;
                  return (
                    <div key={lbl} className="font-mono" style={{ fontSize: 15 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span style={{ color: PALETTE.bone }}>{lbl}</span>
                        <span>
                          <span style={{ color: PALETTE.zinc }}>{(pB * 100).toFixed(1)}%</span>
                          {surgeryOn && Math.abs(diff) > 0.005 && (
                            <span style={{ color: diff > 0 ? PALETTE.surgery : PALETTE.negative, marginLeft: 10, fontWeight: 600 }}>
                              → {(pA * 100).toFixed(1)}% ({diff > 0 ? '+' : ''}{(diff * 100).toFixed(1)}pp)
                            </span>
                          )}
                        </span>
                      </div>
                      <div style={{ position: 'relative', height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.07)' }}>
                        {/* Linha ghost original */}
                        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pB * 100}%`, borderRight: '2px dashed rgba(244,244,245,0.55)', background: 'rgba(255,255,255,0.08)', borderRadius: 6 }} />
                        {/* Valor atual */}
                        <div
                          style={{
                            position: 'relative',
                            height: '100%',
                            width: `${Math.max(0.8, pA * 100)}%`,
                            borderRadius: 6,
                            background: surgeryOn && Math.abs(diff) > 0.05 ? PALETTE.surgery : PALETTE.positive,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <FilmGrain sceneLabel="04 · RAIO-X & CIRURGIA" accent={surgeryOn ? PALETTE.surgery : PALETTE.positive} timecode="00:35 — 00:46" />
    </AbsoluteFill>
  );
}
