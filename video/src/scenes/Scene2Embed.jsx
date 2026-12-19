import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { OpticalPlate } from '../components/OpticalPlate.jsx';
import { FilmGrain } from '../components/FilmGrain.jsx';
import { easeOutExpo, PALETTE } from '../timeline.js';

/**
 * Cena 2 — Texto -> Vetor (0:13 - 0:21 | Beats 26 - 42 | 480 frames)
 * BPE merges reais -> barras bipolares E+PE -> PCA 2D real.
 */
export function Scene2Embed({ preset, pca, meta }) {
  const frame = useCurrentFrame();

  const merges = preset.mergeSteps;
  const maxMergeIdx = Math.max(0, merges.length - 1);
  // 0..220 frames: percorre os merges reais passo a passo
  const mergeProgress = interpolate(frame, [20, 215], [0, maxMergeIdx], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const mIdx = Math.min(maxMergeIdx, Math.floor(mergeProgress));
  const currMerge = merges[mIdx] || merges[0];

  // Fase 2 (220..480): barras E + PE -> PCA 2D real
  const pcaPhase = easeOutExpo(interpolate(frame, [245, 340], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const vecPhase = easeOutExpo(interpolate(frame, [195, 260], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  const lastPos = preset.seqLen - 1;
  const h0Vec = preset.h0[lastPos];
  const maxH = Math.max(...h0Vec.map((v) => Math.abs(v)), 0.01);

  // Limites do PCA real
  const pts = pca.points;
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const activeIdSet = new Set(preset.tokenIds);

  const mapX = (x) => 52 + ((x - minX) / Math.max(0.01, maxX - minX)) * 696;
  const mapY = (y) => 408 - ((y - minY) / Math.max(0.01, maxY - minY)) * 356;

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.bg }}>
      <OpticalPlate
        src="plate_optical_lens.png"
        opacity={0.44}
        scaleStart={1.04}
        scaleEnd={1.15}
        panX={24}
        tint="rgba(56, 189, 248, 0.10)"
      />

      <AbsoluteFill style={{ padding: '96px 86px', display: 'flex', flexDirection: 'column', gap: 30 }}>
        {/* Título */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div className="font-mono" style={{ fontSize: 17, color: PALETTE.attention, letterSpacing: '0.16em' }}>
              BPE → EMBEDDING + PE → PCA 2D
            </div>
            <div className="font-display" style={{ fontSize: 66, fontWeight: 500, letterSpacing: '-0.03em', marginTop: 6 }}>
              Texto vira geometria.
            </div>
          </div>
          <div className="font-mono" style={{ fontSize: 20, color: PALETTE.muted }}>
            "{preset.text}"
          </div>
        </div>

        {/* Faixa BPE viva */}
        <div
          style={{
            background: 'rgba(14,14,18,0.82)',
            border: '1px solid rgba(255,255,255,0.11)',
            borderRadius: 16,
            padding: '28px 34px',
          }}
        >
          <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: PALETTE.zinc, marginBottom: 18 }}>
            <span>
              MERGE BPE {mIdx}/{maxMergeIdx}{' '}
              {currMerge?.pair && (
                <span style={{ color: PALETTE.attention, marginLeft: 12 }}>
                  [{currMerge.pair[0]}] + [{currMerge.pair[1]}] → [{currMerge.merged}] (rank #{currMerge.rank})
                </span>
              )}
            </span>
            <span>V = {meta.vocabSize} tokens</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {currMerge?.tokens.map((tok, i) => {
              const just = currMerge.mergedPositions?.includes(i);
              return (
                <div
                  key={`${mIdx}-${i}`}
                  className="font-mono"
                  style={{
                    fontSize: 24,
                    padding: '10px 16px',
                    borderRadius: 8,
                    border: just ? `1px solid ${PALETTE.attention}` : '1px solid rgba(255,255,255,0.14)',
                    background: just ? 'rgba(251,191,36,0.18)' : 'rgba(255,255,255,0.04)',
                    color: just ? '#FDE68A' : PALETTE.bone,
                  }}
                >
                  {tok}
                </div>
              );
            })}
          </div>
        </div>

        {/* Inferior: Vetor h0 (8d reais) + Mapa PCA 2D real */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 28, flex: 1 }}>
          {/* Barras bipolares E+PE */}
          <div
            style={{
              background: 'rgba(14,14,18,0.82)',
              border: '1px solid rgba(255,255,255,0.11)',
              borderRadius: 16,
              padding: '28px 32px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              opacity: vecPhase,
              transform: `translateY(${(1 - vecPhase) * 24}px)`,
            }}
          >
            <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: PALETTE.positive }}>
              <span>h₀ = E[id] + PE[pos={lastPos}]</span>
              <span>"{preset.tokens[lastPos]}" · 8d</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 14, alignItems: 'center', height: 260 }}>
              {h0Vec.map((val, d) => {
                const ratio = (Math.abs(val) / maxH) * 112 * vecPhase;
                const pos = val >= 0;
                return (
                  <div key={d} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'center', position: 'relative' }}>
                    <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: 'rgba(255,255,255,0.16)' }} />
                    <div
                      style={{
                        width: 30,
                        height: Math.max(4, ratio),
                        borderRadius: 4,
                        backgroundColor: pos ? PALETTE.positive : PALETTE.negative,
                        transform: pos ? `translateY(${-ratio / 2}px)` : `translateY(${ratio / 2}px)`,
                      }}
                    />
                    <div className="font-mono" style={{ position: 'absolute', bottom: 4, fontSize: 14, color: PALETTE.muted }}>
                      {val >= 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                    </div>
                    <div className="font-mono" style={{ position: 'absolute', top: 4, fontSize: 12, color: PALETTE.zinc }}>
                      d{d}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PCA 2D real */}
          <div
            style={{
              background: 'rgba(14,14,18,0.82)',
              border: '1px solid rgba(255,255,255,0.11)',
              borderRadius: 16,
              padding: '24px 28px',
              opacity: pcaPhase,
              transform: `translateY(${(1 - pcaPhase) * 28}px)`,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: PALETTE.muted, marginBottom: 12 }}>
              <span>PCA 2D REAL DE E ({meta.vocabSize}×{meta.config.d_model})</span>
              <span style={{ color: PALETTE.positive }}>
                PC1 {(pca.explainedVariance[0] * 100).toFixed(1)}% · PC2 {(pca.explainedVariance[1] * 100).toFixed(1)}%
              </span>
            </div>

            <svg viewBox="0 0 800 450" style={{ width: '100%', flex: 1, background: '#07070b', borderRadius: 10 }}>
              <line x1="40" y1="225" x2="760" y2="225" stroke="rgba(255,255,255,0.08)" strokeDasharray="5 5" />
              <line x1="400" y1="24" x2="400" y2="426" stroke="rgba(255,255,255,0.08)" strokeDasharray="5 5" />

              {pts.map((pt) => {
                if (activeIdSet.has(pt.id)) return null;
                return (
                  <circle
                    key={pt.id}
                    cx={mapX(pt.x)}
                    cy={mapY(pt.y)}
                    r={3.2}
                    fill="rgba(161,161,170,0.32)"
                  />
                );
              })}

              {/* Trajetória real da frase */}
              <polyline
                fill="none"
                stroke={PALETTE.attention}
                strokeOpacity={0.55}
                strokeWidth="2"
                strokeDasharray="6 4"
                points={preset.tokenIds
                  .map((id) => {
                    const p = pts[id];
                    return p ? `${mapX(p.x)},${mapY(p.y)}` : null;
                  })
                  .filter(Boolean)
                  .join(' ')}
              />

              {Array.from(activeIdSet).map((id) => {
                const p = pts[id];
                if (!p) return null;
                const cx = mapX(p.x);
                const cy = mapY(p.y);
                return (
                  <g key={`hi-${id}`}>
                    <circle cx={cx} cy={cy} r={8.5} fill={PALETTE.positive} stroke="#060608" strokeWidth="2" />
                    <text x={cx + 13} y={cy + 5} fill={PALETTE.bone} fontSize="17" fontFamily="JetBrains Mono, monospace">
                      {p.token}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </AbsoluteFill>

      <FilmGrain sceneLabel="02 · TEXTO → VETOR" accent={PALETTE.attention} timecode="00:13 — 00:21" />
    </AbsoluteFill>
  );
}
