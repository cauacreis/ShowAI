/**
 * PRISMA — Mapas de cores semânticos perceptualmente calibrados.
 * Ciano (#38BDF8) = excitação / positivo
 * Coral (#FB7185) = inibição / negativo
 * Âmbar (#FBBF24) = atenção
 * Violeta (#C084FC) = gradiente reverso
 * Verde Ácido (#34D399) = cirurgia causal
 */

export const SEMANTIC_COLORS = {
  positive: '#38BDF8',
  positiveDeep: '#0EA5E9',
  negative: '#FB7185',
  negativeDeep: '#E11D48',
  attention: '#FBBF24',
  gradient: '#C084FC',
  surgery: '#34D399',
  bone: '#F4F4F5',
  zinc: '#71717A',
  panel: '#0e0e12',
  bg: '#060608',
};

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Converte valor escalar em cor divergente RGBA (coral ↔ escuro ↔ ciano).
 */
export function divergingColor(val, maxAbs = 1.0, alpha = 1.0) {
  const norm = maxAbs > 1e-12 ? clamp(val / maxAbs, -1, 1) : 0;
  const t = Math.abs(norm);
  // Base escura #121218 -> positivo #38BDF8 / negativo #FB7185
  const baseR = 18;
  const baseG = 18;
  const baseB = 24;

  const targetR = norm >= 0 ? 56 : 251;
  const targetG = norm >= 0 ? 189 : 113;
  const targetB = norm >= 0 ? 248 : 133;

  // Curva leve para dar mais legibilidade em valores pequenos
  const s = Math.pow(t, 0.85);
  const r = Math.round(baseR + (targetR - baseR) * s);
  const g = Math.round(baseG + (targetG - baseG) * s);
  const b = Math.round(baseB + (targetB - baseB) * s);

  if (alpha < 1) return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Cor de atenção (escuro ↔ âmbar óptico #FBBF24).
 */
export function attentionColor(weight, alpha = 1.0) {
  const t = clamp(weight, 0, 1);
  const s = Math.pow(t, 0.78);
  const r = Math.round(16 + (251 - 16) * s);
  const g = Math.round(16 + (191 - 16) * s);
  const b = Math.round(20 + (36 - 20) * s);
  if (alpha < 1) return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Cor de gradiente reverso (escuro ↔ violeta #C084FC).
 */
export function gradientColor(val, maxAbs = 1.0, alpha = 1.0) {
  const t = maxAbs > 1e-12 ? clamp(Math.abs(val) / maxAbs, 0, 1) : 0;
  const s = Math.pow(t, 0.8);
  const r = Math.round(18 + (192 - 18) * s);
  const g = Math.round(18 + (132 - 18) * s);
  const b = Math.round(24 + (252 - 24) * s);
  if (alpha < 1) return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Calcula maior magnitude absoluta de um vetor ou matriz aninhada.
 */
export function maxAbsOf(arr) {
  let max = 0;
  const walk = (x) => {
    if (Array.isArray(x) || x instanceof Float64Array) {
      for (let i = 0; i < x.length; i++) walk(x[i]);
    } else if (typeof x === 'number' && Number.isFinite(x)) {
      const a = Math.abs(x);
      if (a > max) max = a;
    }
  };
  walk(arr);
  return max || 1e-6;
}

/**
 * Formata número com sinal opcional e precisão configurável.
 */
export function fmtNum(val, decimals = 2, signed = false) {
  if (!Number.isFinite(val)) return val === -Infinity ? '-∞' : val === Infinity ? '+∞' : 'NaN';
  const absFixed = Math.abs(val).toFixed(decimals);
  if (val < 0 && Number(absFixed) > 0) return `-${absFixed}`;
  if (signed && val > 0 && Number(absFixed) > 0) return `+${absFixed}`;
  return val < 0 ? `-${absFixed}` : absFixed;
}

/**
 * Cor por índice de intenção (6 classes).
 */
export const INTENT_COLORS = [
  '#34D399', // Elogio
  '#FB7185', // Crítica
  '#38BDF8', // Dúvida
  '#FBBF24', // Urgência
  '#A78BFA', // Técnico
  '#A1A1AA', // Neutro
];
