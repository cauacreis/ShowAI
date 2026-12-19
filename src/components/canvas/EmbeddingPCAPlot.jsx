import React, { useMemo, useState } from 'react';
import { computePCA2D } from '../../ai/math.js';

/**
 * Mapa semântico 2D calculado ao vivo via PCA (power iteration + deflação)
 * sobre a matriz de embeddings real E (V × d_model).
 */
export function EmbeddingPCAPlot({ embeddingMatrix, vocabSize, dModel, tokenizer, activeTokenIds }) {
  const [hovered, setHovered] = useState(null);

  const pca = useMemo(() => {
    if (!embeddingMatrix || embeddingMatrix.length === 0) return null;
    return computePCA2D(embeddingMatrix, vocabSize, dModel, 36);
  }, [embeddingMatrix, vocabSize, dModel]);

  if (!pca) return null;

  const activeSet = new Set(activeTokenIds || []);

  // Limites com margem confortável
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of pca.coords) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }
  const padX = (maxX - minX) * 0.14 || 1;
  const padY = (maxY - minY) * 0.14 || 1;
  minX -= padX;
  maxX += padX;
  minY -= padY;
  maxY += padY;

  const W = 520;
  const H = 260;
  const mapX = (x) => 28 + ((x - minX) / (maxX - minX)) * (W - 56);
  const mapY = (y) => H - 28 - ((y - minY) / (maxY - minY)) * (H - 56);

  const var1 = (pca.explainedVariance[0] * 100).toFixed(1);
  const var2 = (pca.explainedVariance[1] * 100).toFixed(1);

  return (
    <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-[#E4E4E7]">
          Projeção PCA 2D de E ({vocabSize}×{dModel})
        </span>
        <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
          PC1 {var1}% · PC2 {var2}% da variância
        </span>
      </div>

      <div className="relative overflow-hidden rounded-[8px] border border-white/[0.06] bg-[#08080b]">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[240px] w-full">
          {/* Eixos cruzados em 0 */}
          {minX < 0 && maxX > 0 && (
            <line
              x1={mapX(0)}
              y1={12}
              x2={mapX(0)}
              y2={H - 12}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
            />
          )}
          {minY < 0 && maxY > 0 && (
            <line
              x1={12}
              y1={mapY(0)}
              x2={W - 12}
              y2={mapY(0)}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="3 3"
            />
          )}

          {/* Trajetória ligando os tokens da frase atual */}
          {activeTokenIds && activeTokenIds.length > 1 && (
            <polyline
              fill="none"
              stroke="rgba(251,191,36,0.35)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
              points={activeTokenIds
                .map((id) => {
                  const c = pca.coords[id];
                  return c ? `${mapX(c.x)},${mapY(c.y)}` : null;
                })
                .filter(Boolean)
                .join(' ')}
            />
          )}

          {/* Pontos de fundo (resto do vocabulário) */}
          {pca.coords.map((c, id) => {
            if (activeSet.has(id)) return null;
            const cx = mapX(c.x);
            const cy = mapY(c.y);
            const isHover = hovered === id;
            return (
              <circle
                key={id}
                cx={cx}
                cy={cy}
                r={isHover ? 5 : 2.3}
                fill={isHover ? '#F4F4F5' : 'rgba(161,161,170,0.32)'}
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHovered(id)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Tokens da frase atual em destaque */}
          {activeTokenIds &&
            Array.from(new Set(activeTokenIds)).map((id) => {
              const c = pca.coords[id];
              if (!c) return null;
              const cx = mapX(c.x);
              const cy = mapY(c.y);
              const tokLabel = tokenizer.prettyToken(tokenizer.decodeToken(id));
              const isHover = hovered === id;
              return (
                <g
                  key={`a-${id}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(id)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHover ? 7 : 5}
                    fill="#38BDF8"
                    stroke="#060608"
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx + 8}
                    y={cy + 3.5}
                    fill="#F4F4F5"
                    fontSize="10.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tokLabel}
                  </text>
                </g>
              );
            })}
        </svg>

        {hovered !== null && pca.coords[hovered] && (
          <div className="pointer-events-none absolute left-2 top-2 rounded-[6px] border border-white/15 bg-[#0e0e12]/95 px-2 py-1 font-mono text-[10px] text-[#F4F4F5] tabular-nums">
            <span className="text-[#38BDF8]">
              {tokenizer.prettyToken(tokenizer.decodeToken(hovered))}
            </span>{' '}
            · id {hovered} · ({pca.coords[hovered].x.toFixed(2)}, {pca.coords[hovered].y.toFixed(2)})
          </div>
        )}
      </div>
    </div>
  );
}
