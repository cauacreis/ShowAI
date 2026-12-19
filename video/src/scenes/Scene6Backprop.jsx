import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 6 — Backprop Ao Vivo (Clímax | 0:54 - 1:04 | Beats 108 - 128 | 600 frames)
 * Fluxo reverso violeta (#C084FC): Loss -> Softmax -> MLP -> Attention -> Embeddings.
 */
export function Scene6Backprop({ backpropSteps }) {
  const frame = useCurrentFrame();

  const flash = interpolate(frame, [0, 18], [0.42, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const stepFloat = interpolate(frame, [30, 480], [0, backpropSteps.length - 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sIdx = Math.min(backpropSteps.length - 1, Math.floor(stepFloat));
  const curr = backpropSteps[sIdx] || backpropSteps[0];

  const blocks = ['LOSS', 'SOFTMAX', 'MLP', 'ATENÇÃO', 'EMBED E'];
  const maxLoss = Math.max(...backpropSteps.map((s) => s.lossBefore), 1);

  const linePts = backpropSteps
    .slice(0, sIdx + 1)
    .map((st, i) => {
      const x = 56 + (i / Math.max(1, backpropSteps.length - 1)) * 788;
      const y = 320 - (st.lossAfter / maxLoss) * 260;
      return `${x},${y}`;
    })
    .join(' ');

  const waveX = (frame * 14) % 1920;

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_synaptic_macro.png"
        opacity={0.62}
        scaleStart={1.16}
        scaleEnd={1.04}
        panX={40}
        tint="rgba(192, 132, 252, 0.28)"
      />

      {flash > 0 && (
        <AbsoluteFill style={{ backgroundColor: PALETTE.gradient, opacity: flash * 0.45 }} />
      )}

      {/* Pulsos reversos correndo da direita para a esquerda */}
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.35 }}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: waveX,
            width: 240,
            background: 'linear-gradient(to left, transparent, rgba(192,132,252,0.5), transparent)',
          }}
        />
      </AbsoluteFill>

      <AbsoluteFill style={{ padding: '94px 82px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div className="font-mono" style={{ fontSize: 16, color: PALETTE.gradient, letterSpacing: '0.16em' }}>
              BACKPROPAGATION ANALÍTICO · PASSO {curr.step}/10
            </div>
            <div className="font-display" style={{ fontSize: 66, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 4 }}>
              O erro volta. <span style={{ color: PALETTE.gradient }}>Os pesos aprendem.</span>
            </div>
          </div>
          <div className="font-mono" style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 16, color: PALETTE.muted }}>CROSS-ENTROPY LOSS</div>
            <div style={{ fontSize: 68, fontWeight: 600, color: PALETTE.gradient, lineHeight: 1.0 }}>
              {curr.lossAfter.toFixed(4)}
            </div>
          </div>
        </div>

        {/* Pipeline reverso */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18 }}>
          {blocks.map((lbl, idx) => {
            const pulse = ((frame * 0.08 - idx * 0.6) % 3 + 3) % 3 < 0.9;
            return (
              <React.Fragment key={lbl}>
                <div
                  className="font-mono"
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '18px 12px',
                    borderRadius: 12,
                    border: pulse ? `1px solid ${PALETTE.gradient}` : '1px solid rgba(192,132,252,0.28)',
                    background: pulse ? 'rgba(192,132,252,0.22)' : 'rgba(14,14,18,0.8)',
                    color: pulse ? '#F5F3FF' : PALETTE.muted,
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                >
                  {lbl}
                </div>
                {idx < blocks.length - 1 && (
                  <span className="font-mono" style={{ fontSize: 28, color: PALETTE.gradient }}>←</span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Curva Loss real + Maiores weight deltas */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 28, flex: 1 }}>
          <div
            style={{
              background: 'rgba(14,12,20,0.86)',
              border: '1px solid rgba(192,132,252,0.34)',
              borderRadius: 18,
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: PALETTE.muted, marginBottom: 10 }}>
              <span>DESCIDA REAL DA LOSS (cópia em memória)</span>
              <span style={{ color: PALETTE.surgery }}>
                {backpropSteps[0].lossBefore.toFixed(3)} → {curr.lossAfter.toFixed(4)}
              </span>
            </div>
            <svg viewBox="0 0 900 360" style={{ width: '100%', flex: 1 }}>
              <line x1="56" y1="320" x2="844" y2="320" stroke="rgba(255,255,255,0.12)" />
              <line x1="56" y1="40" x2="56" y2="320" stroke="rgba(255,255,255,0.12)" />
              <polyline fill="none" stroke={PALETTE.gradient} strokeWidth="5" strokeLinejoin="round" points={linePts} />
              {backpropSteps.slice(0, sIdx + 1).map((st, i) => {
                const cx = 56 + (i / Math.max(1, backpropSteps.length - 1)) * 788;
                const cy = 320 - (st.lossAfter / maxLoss) * 260;
                return <circle key={i} cx={cx} cy={cy} r={i === sIdx ? 9 : 4.5} fill={i === sIdx ? '#F5F3FF' : PALETTE.gradient} />;
              })}
              <text x="56" y="346" fill="#71717A" fontSize="14" fontFamily="JetBrains Mono, monospace">Passo 1</text>
              <text x="844" y="346" textAnchor="end" fill="#71717A" fontSize="14" fontFamily="JetBrains Mono, monospace">Passo 10</text>
            </svg>
          </div>

          <div
            style={{
              background: 'rgba(14,12,20,0.86)',
              border: '1px solid rgba(192,132,252,0.34)',
              borderRadius: 18,
              padding: 28,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div className="font-mono" style={{ fontSize: 15, color: PALETTE.gradient, marginBottom: 14 }}>
                w_novo = w_antigo − η · ∇w
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {curr.topDeltas.slice(0, 5).map((d, i) => (
                  <div
                    key={i}
                    className="font-mono"
                    style={{
                      fontSize: 15,
                      padding: '12px 16px',
                      borderRadius: 10,
                      background: 'rgba(192,132,252,0.1)',
                      border: '1px solid rgba(192,132,252,0.24)',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ color: PALETTE.bone }}>{d.key}[{d.index}]</span>
                    <span style={{ color: '#E9D5FF' }}>
                      {d.before.toFixed(3)} → {d.after.toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 14 }}>
              <span style={{ color: PALETTE.muted }}>||∇||₂ = {curr.gradNorm.toFixed(3)}</span>
              <span style={{ color: PALETTE.surgery }}>Alvo: {(curr.targetProb * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <FilmGrain sceneLabel="06 · BACKPROP AO VIVO" accent={PALETTE.gradient} timecode="00:54 — 01:04" />
    </AbsoluteFill>
  );
}
