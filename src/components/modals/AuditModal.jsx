import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search, ShieldCheck, X } from 'lucide-react';
import { INTENT_LABELS } from '../../ai/config.js';

export function AuditModal({ open, onClose, weightsMeta }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('overview'); // overview | confusion | grad | val

  const filteredExamples = useMemo(() => {
    const list = weightsMeta?.valExamples || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (ex) =>
        ex.text.toLowerCase().includes(q) ||
        ex.trueLabel.toLowerCase().includes(q) ||
        ex.predLabel.toLowerCase().includes(q)
    );
  }, [weightsMeta, query]);

  if (!open || !weightsMeta) return null;

  const { paramCounts, finalMetrics, lossHistory, confusionMatrix, gradientCertificate, corpus } =
    weightsMeta;

  // SVG curva de loss (treino vs validação)
  const chartW = 540;
  const chartH = 190;
  const maxEpoch = lossHistory[lossHistory.length - 1]?.epoch || 1;
  const maxLoss = Math.max(
    ...lossHistory.map((p) => Math.max(p.trainLoss, p.valLoss)),
    1
  );
  const minLoss = Math.min(
    ...lossHistory.map((p) => Math.min(p.trainLoss, p.valLoss)),
    0
  );
  const mapX = (ep) => 42 + ((ep - 1) / Math.max(1, maxEpoch - 1)) * (chartW - 60);
  const mapY = (l) => chartH - 28 - ((l - minLoss) / Math.max(0.1, maxLoss - minLoss)) * (chartH - 46);

  const trainPath = lossHistory.map((p) => `${mapX(p.epoch)},${mapY(p.trainLoss)}`).join(' ');
  const valPath = lossHistory.map((p) => `${mapX(p.epoch)},${mapY(p.valLoss)}`).join(' ');

  const maxConfCell = Math.max(...confusionMatrix.flat(), 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Auditoria matemática do modelo"
    >
      <div className="prisma-dock-glass flex max-h-[88dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-[16px] shadow-2xl">
        {/* Topo */}
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#34D399]" />
            <div>
              <h2 className="font-display text-base font-medium text-[#F4F4F5]">
                Auditoria científica do modelo
              </h2>
              <p className="font-mono text-[11px] text-[#71717A] tabular-nums">
                Seed #{weightsMeta.seed} · {weightsMeta.epochs} épocas · {weightsMeta.optimizer} ·{' '}
                {weightsMeta.trainingDurationSec}s
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-[7px] border border-white/10 text-[#A1A1AA] hover:bg-white/10 hover:text-[#F4F4F5]"
            aria-label="Fechar auditoria"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Abas */}
        <div className="flex gap-1 border-b border-white/[0.07] px-5 py-2">
          {[
            { id: 'overview', label: 'Resumo & Loss' },
            { id: 'confusion', label: 'Matriz de Confusão' },
            { id: 'grad', label: 'Certificado de Gradiente' },
            { id: 'val', label: `Validação (${corpus.valCount})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-[7px] px-3 py-1.5 font-mono text-[11px] transition-colors ${
                tab === t.id
                  ? 'bg-[#F4F4F5] font-medium text-[#060608]'
                  : 'text-[#A1A1AA] hover:bg-white/[0.05] hover:text-[#F4F4F5]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* KPIs reais */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3">
                  <div className="font-mono text-[10px] text-[#71717A]">PARÂMETROS EXATOS</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-[#F4F4F5] tabular-nums">
                    {paramCounts.total.toLocaleString('pt-BR')}
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3">
                  <div className="font-mono text-[10px] text-[#71717A]">ACURÁCIA VALIDAÇÃO</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-[#34D399] tabular-nums">
                    {(finalMetrics.valAccuracy * 100).toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3">
                  <div className="font-mono text-[10px] text-[#71717A]">PERPLEXIDADE LM</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-[#38BDF8] tabular-nums">
                    {finalMetrics.valPerplexity.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.08] bg-black/40 p-3">
                  <div className="font-mono text-[10px] text-[#71717A]">CORPUS (TR / VAL)</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-[#FBBF24] tabular-nums">
                    {corpus.trainCount}/{corpus.valCount}
                  </div>
                </div>
              </div>

              {/* Gráfico real de Loss */}
              <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#F4F4F5]">Histórico real de Loss (treino vs validação)</span>
                  <div className="flex items-center gap-4 text-[10px]">
                    <span className="flex items-center gap-1.5 text-[#38BDF8]">
                      <span className="inline-block h-2 w-2 rounded-full bg-[#38BDF8]" /> Treino ({finalMetrics.trainLoss.toFixed(3)})
                    </span>
                    <span className="flex items-center gap-1.5 text-[#FBBF24]">
                      <span className="inline-block h-2 w-2 rounded-full bg-[#FBBF24]" /> Validação ({finalMetrics.valLoss.toFixed(3)})
                    </span>
                  </div>
                </div>
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-[190px] w-full rounded-[8px] border border-white/[0.06] bg-[#07070b]">
                  <line x1="42" y1={chartH - 28} x2={chartW - 18} y2={chartH - 28} stroke="rgba(255,255,255,0.12)" />
                  <line x1="42" y1="18" x2="42" y2={chartH - 28} stroke="rgba(255,255,255,0.12)" />
                  <polyline fill="none" stroke="#38BDF8" strokeWidth="2" points={trainPath} />
                  <polyline fill="none" stroke="#FBBF24" strokeWidth="2" strokeDasharray="5 3" points={valPath} />
                  <text x="36" y="24" textAnchor="end" fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    {maxLoss.toFixed(1)}
                  </text>
                  <text x="36" y={chartH - 28} textAnchor="end" fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    {minLoss.toFixed(1)}
                  </text>
                  <text x="42" y={chartH - 10} fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    Ep 1
                  </text>
                  <text x={chartW - 18} y={chartH - 10} textAnchor="end" fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
                    Ep {maxEpoch}
                  </text>
                </svg>
              </div>

              {/* Tabela exata de parâmetros */}
              <div className="rounded-[12px] border border-white/[0.08] bg-black/40 p-4">
                <div className="mb-2 font-mono text-[11px] font-medium text-[#F4F4F5]">
                  Contagem exata de parâmetros por bloco (weight tying ativo: W_lm = Eᵀ)
                </div>
                <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
                  <tbody>
                    {[
                      ['Token Embeddings E (V×d_model)', paramCounts.embed],
                      ['Positional Encoding PE (senoidal fixa)', 0],
                      ['Camadas Transformer (2 × 568)', paramCounts.layersTotal],
                      ['LayerNorm Final (LN_f)', paramCounts.lnFinal],
                      ['Bias LM Head (b_lm)', paramCounts.bLm],
                      ['Intent Head (W_intent + b_intent)', paramCounts.intentTotal],
                    ].map(([lbl, val]) => (
                      <tr key={lbl} className="border-b border-white/[0.05]">
                        <td className="py-1.5 text-[#A1A1AA]">{lbl}</td>
                        <td className="py-1.5 text-right text-[#F4F4F5]">{val.toLocaleString('pt-BR')}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="pt-2 text-[#F4F4F5]">Total treinável</td>
                      <td className="pt-2 text-right text-[#34D399]">{paramCounts.total.toLocaleString('pt-BR')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'confusion' && (
            <div className="space-y-3">
              <p className="text-[#A1A1AA]">
                Linhas = classe real no conjunto de validação ({corpus.valCount} frases estratificadas). Colunas = classe prevista pelo modelo.
              </p>
              <div className="overflow-x-auto rounded-[12px] border border-white/[0.08] bg-black/40 p-3">
                <table className="w-full min-w-[520px] border-collapse font-mono text-[11px] tabular-nums">
                  <thead>
                    <tr className="text-[#71717A]">
                      <th className="p-2 text-left">Real \ Pred</th>
                      {INTENT_LABELS.map((lbl) => (
                        <th key={lbl} className="p-2 text-center font-medium">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {confusionMatrix.map((row, r) => (
                      <tr key={r} className="border-t border-white/[0.06]">
                        <td className="p-2 font-medium text-[#E4E4E7]">{INTENT_LABELS[r]}</td>
                        {row.map((val, c) => {
                          const intensity = val / maxConfCell;
                          const isDiag = r === c;
                          return (
                            <td key={c} className="p-1">
                              <div
                                className="flex h-9 items-center justify-center rounded-[5px] border border-white/[0.05]"
                                style={{
                                  backgroundColor: isDiag
                                    ? `rgba(52, 211, 153, ${0.08 + intensity * 0.65})`
                                    : val > 0
                                      ? `rgba(251, 113, 133, ${0.12 + intensity * 0.55})`
                                      : 'rgba(255,255,255,0.02)',
                                  color: val > 0 ? '#F4F4F5' : '#52525B',
                                }}
                              >
                                {val}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'grad' && gradientCertificate && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#34D399]/40 bg-[#34D399]/10 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6 text-[#34D399]" />
                  <div>
                    <div className="font-display text-base font-medium text-[#F4F4F5]">
                      {gradientCertificate.passed
                        ? 'Gradientes analíticos certificados'
                        : 'Revisão necessária'}
                    </div>
                    <div className="font-mono text-[11px] text-[#A7F3D0]">
                      Finite-Difference Check · {gradientCertificate.totalChecks} testes em{' '}
                      {gradientCertificate.groupsChecked} grupos de parâmetros
                    </div>
                  </div>
                </div>
                <div className="font-mono text-right text-[11px] tabular-nums">
                  <div className="text-[#F4F4F5]">
                    Erro rel. máx:{' '}
                    <strong className="text-[#34D399]">
                      {gradientCertificate.maxRelErr.toExponential(3)}
                    </strong>
                  </div>
                  <div className="text-[#A1A1AA]">
                    Limite &lt; {gradientCertificate.threshold.toExponential(0)} · ε={gradientCertificate.epsilon}
                  </div>
                </div>
              </div>

              <div className="max-h-[300px] overflow-y-auto rounded-[10px] border border-white/[0.08]">
                <table className="w-full border-collapse font-mono text-[10.5px] tabular-nums">
                  <thead className="sticky top-0 bg-[#101015] text-[#71717A]">
                    <tr className="border-b border-white/[0.08]">
                      <th className="px-3 py-2 text-left">Grupo</th>
                      <th className="px-3 py-2 text-right">Analítico</th>
                      <th className="px-3 py-2 text-right">Numérico</th>
                      <th className="px-3 py-2 text-right">Erro abs.</th>
                      <th className="px-3 py-2 text-right">Erro rel.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gradientCertificate.samples.slice(0, 36).map((s, idx) => (
                      <tr key={idx} className="border-b border-white/[0.04]">
                        <td className="px-3 py-1.5 text-[#E4E4E7]">
                          {s.group}[{s.index}]
                        </td>
                        <td className="px-3 py-1.5 text-right text-[#38BDF8]">
                          {s.gAnalytic.toExponential(3)}
                        </td>
                        <td className="px-3 py-1.5 text-right text-[#FBBF24]">
                          {s.gNumeric.toExponential(3)}
                        </td>
                        <td className="px-3 py-1.5 text-right text-[#A1A1AA]">
                          {s.absErr.toExponential(2)}
                        </td>
                        <td className="px-3 py-1.5 text-right text-[#34D399]">
                          {s.relErr.toExponential(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'val' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar frases de validação ou classes..."
                  className="h-9 w-full rounded-[8px] border border-white/10 bg-black/40 pl-9 pr-3 text-xs text-[#F4F4F5] placeholder-[#71717A]"
                />
              </div>

              <div className="max-h-[340px] overflow-y-auto rounded-[10px] border border-white/[0.08]">
                <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="sticky top-0 bg-[#101015] text-[#71717A]">
                    <tr className="border-b border-white/[0.08]">
                      <th className="px-3 py-2 text-left">Frase</th>
                      <th className="px-3 py-2 text-left">Real</th>
                      <th className="px-3 py-2 text-left">Previsto</th>
                      <th className="px-3 py-2 text-right">Conf.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExamples.map((ex, i) => (
                      <tr key={i} className="border-b border-white/[0.04]">
                        <td className="px-3 py-1.5 font-sans text-[#E4E4E7]">{ex.text}</td>
                        <td className="px-3 py-1.5 text-[#A1A1AA]">{ex.trueLabel}</td>
                        <td
                          className="px-3 py-1.5"
                          style={{ color: ex.correct ? '#34D399' : '#FB7185' }}
                        >
                          {ex.predLabel}
                        </td>
                        <td className="px-3 py-1.5 text-right text-[#D4D4D8]">
                          {(ex.confidence * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
