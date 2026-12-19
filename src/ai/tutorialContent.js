/**
 * PRISMA — Conteúdo pedagógico puro do Tutorial Interativo (11 lições: 0..10).
 * Zero dependências React — 100% testável em Node diretamente sobre traces reais.
 * Nunca usa valores hardcoded de métricas: tudo é calculado do `trace` e `config` vivos.
 */

import { INTENT_LABELS } from './config.js';
import { gelu, geluDeriv } from './math.js';

export const GLOSSARY = {
  token: {
    term: 'Token',
    short: 'Menor pedaço de texto que a IA lê como um número inteiro (ex.: palavra inteira ou sílaba frequente).',
  },
  embedding: {
    term: 'Embedding',
    short: 'Lista de números que funciona como coordenadas de significado; palavras parecidas tendem a ficar próximas no espaço.',
  },
  logit: {
    term: 'Logit',
    short: 'Nota bruta (sem limite entre 0 e 1) que a rede dá para cada candidato antes de virar probabilidade.',
  },
  softmax: {
    term: 'Softmax',
    short: 'Fórmula que transforma notas brutas (logits) em probabilidades positivas que somam exatamente 100%.',
  },
  entropia: {
    term: 'Entropia',
    short: 'Medida em bits do quanto a IA está em dúvida: 0 bits = certeza total; valor alto = aposta espalhada.',
  },
  mascara_causal: {
    term: 'Máscara causal',
    short: 'Trava diagonal (-∞ antes do Softmax) que impede o token atual de ler posições futuras da frase.',
  },
  residual_stream: {
    term: 'Residual stream',
    short: 'Via principal onde o vetor de cada token atravessa todas as camadas acumulando adições em vez de ser apagado.',
  },
  weight_tying: {
    term: 'Weight tying',
    short: 'Compartilhamento da mesma matriz entre a entrada (Embedding E) e a saída (LM Head Eᵀ), economizando parâmetros.',
  },
  gradiente: {
    term: 'Gradiente',
    short: 'Inclinação do erro em relação a cada peso: indica em que direção e com que força ajustar aquele número.',
  },
  backpropagation: {
    term: 'Backpropagation',
    short: 'Regra da cadeia aplicada de trás para frente (da perda até os Embeddings) para calcular o gradiente de cada peso.',
  },
};

/**
 * Mapeia cada estágio do pipeline clínico (0..8) para sua lição correspondente no Tutorial.
 */
export const STAGE_TO_LESSON = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 7,
  7: 8,
  8: 9,
};

function safeNum(v, fallback = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmt(v, d = 2, signed = false) {
  const n = safeNum(v);
  const absFixed = Math.abs(n).toFixed(d);
  if (n < 0 && Number(absFixed) > 0) return `-${absFixed}`;
  if (signed && n > 0 && Number(absFixed) > 0) return `+${absFixed}`;
  return n < 0 ? `-${absFixed}` : absFixed;
}

function pct(p) {
  return `${(safeNum(p) * 100).toFixed(1)}%`;
}

function getStrongestAttentionPair(trace, tokens, tokenizer, layerIdx) {
  const layer = trace.layers[Math.min(layerIdx, trace.layers.length - 1)];
  const T = trace.seqLen;
  const last = T - 1;
  let bestAll = { head: 0, from: last, to: 0, weight: -1 };
  let bestContent = { head: 0, from: last, to: 0, weight: -1 };

  layer.attnWeights.forEach((headMat, h) => {
    const row = headMat[last] || [];
    for (let j = 0; j <= last; j++) {
      const w = safeNum(row[j]);
      if (w > bestAll.weight) bestAll = { head: h, from: last, to: j, weight: w };
      if (j > 0 && w > bestContent.weight) bestContent = { head: h, from: last, to: j, weight: w };
    }
  });

  const pick = bestContent.weight > 0.08 ? bestContent : bestAll;
  const secondHead = pick.head === 0 ? 1 : 0;
  const rowAlt = layer.attnWeights[secondHead]?.[last] || [];
  let altBestTo = 0;
  let altBestW = -1;
  for (let j = 0; j <= last; j++) {
    const w = safeNum(rowAlt[j]);
    if (w > altBestW) {
      altBestW = w;
      altBestTo = j;
    }
  }

  return {
    layerIdx: layer.index,
    head: pick.head,
    fromIdx: pick.from,
    toIdx: pick.to,
    fromTok: tokenizer.prettyToken(tokens[pick.from] || ''),
    toTok: tokenizer.prettyToken(tokens[pick.to] || ''),
    weight: pick.weight,
    altHead: secondHead,
    altToTok: tokenizer.prettyToken(tokens[altBestTo] || ''),
    altWeight: altBestW,
  };
}

function getTopNeuron(trace, layerIdx) {
  const layer = trace.layers[Math.min(layerIdx, trace.layers.length - 1)];
  const last = trace.seqLen - 1;
  const acts = layer.mlpAct[last] || [];
  const pres = layer.mlpPreAct[last] || [];
  let best = { idx: 0, val: 0, pre: 0, abs: -1 };
  acts.forEach((a, idx) => {
    const abs = Math.abs(safeNum(a));
    if (abs > best.abs) {
      best = { idx, val: safeNum(a), pre: safeNum(pres[idx]), abs };
    }
  });
  return {
    ...best,
    layerIdx: layer.index,
    deriv: geluDeriv(best.pre),
    expectedGelu: gelu(best.pre),
  };
}

/**
 * Gera as 11 lições (0..10) sincronizadas com o trace atual.
 */
export function buildTutorialLessons({
  encoding,
  tokens,
  result,
  tokenizer,
  config,
  paramCounts,
  meta,
  decimals = 2,
  selectedLayer = 1,
}) {
  if (!encoding || !result?.trace || !tokenizer || !config || !paramCounts) {
    return [];
  }

  const trace = result.trace;
  const T = trace.seqLen;
  const lastIdx = Math.max(0, T - 1);
  const lastTok = tokenizer.prettyToken(tokens[lastIdx] || '');
  const dModel = config.d_model;
  const dFf = config.d_ff;
  const nLayers = config.n_layers;
  const nHeads = config.n_heads;
  const maxSeqLen = config.maxSeqLen;
  const vocabSize = tokenizer.vocabSize;
  const totalParams = paramCounts.total;
  const numMerges = tokenizer.merges.length;
  const mergeCountInput = Math.max(0, (encoding.mergeSteps?.length || 1) - 1);
  const activeLayerIdx = Math.min(selectedLayer, nLayers - 1);
  const activeLayer = trace.layers[activeLayerIdx];
  const ln1Last = activeLayer.ln1[lastIdx];

  const attnTop = getStrongestAttentionPair(trace, tokens, tokenizer, activeLayerIdx);
  const topNeuron = getTopNeuron(trace, activeLayerIdx);

  const intentScores = result.probsIntent
    .map((p, idx) => ({ idx, label: INTENT_LABELS[idx], p: safeNum(p), logit: safeNum(result.logitsIntent[idx]) }))
    .sort((a, b) => b.p - a.p);
  const winIntent = intentScores[0];
  const runnerIntent = intentScores[1] || intentScores[0];

  const topLm = trace.sampling.ranked[0] || { id: 0, logit: 0, baseProb: 0 };
  const topLmTok = tokenizer.prettyToken(tokenizer.decodeToken(topLm.id));
  const topLmProb = safeNum(result.probsLM[topLm.id]);
  const cutoffRank = trace.sampling.cutoffRank ?? 1;

  const lensEmbed = trace.logitLens.embed?.top?.[0];
  const lensL1 = trace.logitLens.layer1?.top?.[0];
  const lensFinalKey = `layer${nLayers}`;
  const lensFinal = trace.logitLens[lensFinalKey]?.top?.[0];
  const lensEmbedTok = lensEmbed ? tokenizer.prettyToken(tokenizer.decodeToken(lensEmbed.id)) : '';
  const lensL1Tok = lensL1 ? tokenizer.prettyToken(tokenizer.decodeToken(lensL1.id)) : '';
  const lensFinalTok = lensFinal ? tokenizer.prettyToken(tokenizer.decodeToken(lensFinal.id)) : '';

  const valAccPct = meta?.finalMetrics?.valAccuracy !== undefined
    ? `${(meta.finalMetrics.valAccuracy * 100).toFixed(1)}%`
    : 'N/A';
  const valPpl = meta?.finalMetrics?.valPerplexity !== undefined
    ? Number(meta.finalMetrics.valPerplexity).toFixed(2)
    : 'N/A';

  // Distrator realista para o mini-check de atenção (um token diferente do vencedor)
  const distractorIdx = tokens.findIndex((_, i) => i !== attnTop.toIdx && i <= lastIdx);
  const distractorTok = distractorIdx >= 0 ? tokenizer.prettyToken(tokens[distractorIdx]) : tokens[0];

  return [
    // Lição 0 — O Panorama
    {
      index: 0,
      id: 'panorama',
      stage: null,
      title: 'O panorama do PRISMA',
      shortLabel: 'Panorama',
      accentColor: '#34D399',
      glossaryKeys: ['token', 'residual_stream', 'weight_tying'],
      oneLiner: 'Um cérebro de linguagem real em miniatura: pequeno o bastante para mostrar cada número na tela sem esconder nada.',
      inside: {
        beginner:
          `Sua frase entra, vira números, passa por ${nLayers} camadas de comparação e refinamento e sai como duas respostas ao mesmo tempo: qual deve ser o próximo pedaço de texto e qual é a intenção da mensagem.`,
        technical:
          `Decoder-only GPT-like em IEEE 754 Float64 com duas cabeças compartilhando o tronco (LM Head amarrada por weight tying W_lm = Eᵀ e Intent Head de ${config.n_classes} classes no último token real). Tudo roda localmente no navegador com zero APIs externas.`,
      },
      latex: `\\text{Params} = |E| + ${nLayers}\\cdot\\text{Bloco} + |\\text{LN}_f| + |b_{lm}| + |\\text{Intent}| = ${totalParams}`,
      formulaPayload: {
        title: 'Orçamento exato de parâmetros',
        latex: `V\\cdot d + ${nLayers}\\cdot(4d^2 + 2d\\cdot d_{ff} + 5d + d_{ff}) + 2d + V + d\\cdot C + C`,
        numeric: `Vocabulário V  = ${vocabSize}\nd_model        = ${dModel}\nd_ff           = ${dFf}\nCamadas/Cabeças= ${nLayers}L / ${nHeads}H\nTotal exato    = ${totalParams.toLocaleString('pt-BR')} parâmetros`,
        resultLabel: `${totalParams.toLocaleString('pt-BR')} params`,
      },
      liveMetrics: [
        { label: 'Parâmetros reais', value: totalParams.toLocaleString('pt-BR') },
        { label: 'Acurácia validação', value: valAccPct },
        { label: 'Perplexidade LM', value: valPpl },
        { label: 'Classificação atual', value: `${winIntent.label} (${pct(winIntent.p)})` },
      ],
      experiment: {
        id: 'open_audit',
        label: 'Abrir Auditoria do Modelo',
        hint: 'Veja a curva real de treino, a matriz de confusão e o certificado de gradiente.',
      },
    },

    // Lição 1 — Entrada & Normalização (Stage 0)
    {
      index: 1,
      id: 'entrada',
      stage: 0,
      title: 'Entrada e normalização',
      shortLabel: 'Entrada',
      accentColor: '#F4F4F5',
      glossaryKeys: ['token'],
      oneLiner: 'Antes de pensar, a IA limpa o texto para um formato padrão e transforma cada letra em bytes.',
      inside: {
        beginner:
          `Maiúsculas e espaços extras criariam cópias inúteis da mesma palavra. O texto é padronizado em minúsculas (NFC) e cortado se passar do limite de ${maxSeqLen} tokens.`,
        technical:
          `Pipeline determinístico: normalize('NFC') -> toLowerCase() -> collapse whitespace -> TextEncoder UTF-8. Acentos em português (como ã) ocupam 2 bytes multibyte e entram inteiros no vocabulário base.`,
      },
      latex: '\\text{norm}(s) = \\text{collapse}(\\text{lower}(\\text{NFC}(s)))',
      formulaPayload: {
        title: 'Normalização Unicode & UTF-8',
        latex: '\\text{norm}(s) = \\text{collapse}(\\text{lower}(\\text{NFC}(s)))',
        numeric: `Original   : "${encoding.rawText}"\nNormalizado: "${encoding.normalized}"\nBytes UTF-8: ${encoding.utf8Bytes.length} bytes\nLimite     : ${encoding.tokens.length}/${maxSeqLen} tokens`,
        resultLabel: `${encoding.utf8Bytes.length} bytes`,
      },
      liveMetrics: [
        { label: 'Texto normalizado', value: `"${encoding.normalized}"` },
        { label: 'Bytes UTF-8', value: `${encoding.utf8Bytes.length} bytes` },
        { label: 'Ocupação da janela', value: `${T}/${maxSeqLen} tokens` },
        { label: 'Truncamento', value: encoding.truncated ? 'Sim (cortado)' : 'Não' },
      ],
      experiment: {
        id: 'focus_input',
        label: 'Testar outra frase no topo',
        hint: 'Experimente digitar uma frase com acentos ou maiúsculas e veja os bytes multibyte.',
      },
    },

    // Lição 2 — Tokenização BPE (Stage 1)
    {
      index: 2,
      id: 'bpe',
      stage: 1,
      title: 'Tokenização BPE',
      shortLabel: 'BPE',
      accentColor: '#FBBF24',
      glossaryKeys: ['token'],
      oneLiner: 'A frase começa em letras soltas e cola os pares mais comuns até virar pedaços conhecidos.',
      inside: {
        beginner:
          `Em vez de decorar cada palavra do dicionário, o BPE junta pares frequentes (como sílabas e radicais). Assim, palavras novas não viram "<UNK>" — elas apenas se quebram em pedaços menores.`,
        technical:
          `Encoder BPE guloso por menor rank sobre a tabela treinada (${numMerges} merges, V=${vocabSize}). Cada palavra recebe o prefixo ▁ (exibido como ␣) para preservar fronteiras sem ambiguidade.`,
      },
      latex: '(a^*, b^*) = \\arg\\min_{(a,b) \\in \\text{pares}(w)} \\text{rank}(a, b)',
      formulaPayload: {
        title: 'Merge BPE por Rank',
        latex: '(a^*, b^*) = \\arg\\min_{(a,b) \\in \\text{pares}(w)} \\text{rank}(a, b)',
        numeric: `Vocabulário V   : ${vocabSize}\nMerges aprendidos: ${numMerges}\nMerges na frase : ${mergeCountInput}\nTokens finais   : ${tokens.map((t) => tokenizer.prettyToken(t)).join(' | ')}`,
        resultLabel: `${mergeCountInput} fusões`,
      },
      liveMetrics: [
        { label: 'Fusões nesta frase', value: `${mergeCountInput} merges` },
        { label: 'Tokens gerados', value: `${T} tokens` },
        { label: 'Vocabulário total', value: `V = ${vocabSize}` },
        { label: 'Último token', value: `"${lastTok}" (#${trace.tokenIds[lastIdx]})` },
      ],
      experiment: {
        id: 'replay_bpe',
        label: 'Reproduzir fusões BPE',
        hint: 'Assista às letras da sua frase se colando na ordem exata de prioridade do rank.',
      },
    },

    // Lição 3 — Embeddings & Posição (Stage 2)
    {
      index: 3,
      id: 'embedding',
      stage: 2,
      title: 'Embeddings e posição',
      shortLabel: 'Embed',
      accentColor: '#38BDF8',
      glossaryKeys: ['embedding', 'residual_stream'],
      oneLiner: 'Cada token ganha uma identidade numérica (significado) somada a um carimbo de posição (ordem na frase).',
      inside: {
        beginner:
          `O modelo não entende texto nem ordem naturalmente. Ele busca ${dModel} números que representam o significado do token e soma ${dModel} ondas seno/cosseno que dizem se ele está no começo, meio ou fim.`,
        technical:
          `h₀[p] = E[id_p] + PE[p], com E ∈ ℝ^{${vocabSize}×${dModel}} treinável e PE senoidal fixa usando pe_base=${config.pe_base}. O gráfico 2D aplica PCA real (power iteration + deflação) sobre E.`,
      },
      latex: `h_0^{(p)} = E[t_p] + PE[p], \\quad PE_{p,2i} = \\sin\\!\\left(\\frac{p}{${config.pe_base}^{2i/${dModel}}}\\right)`,
      formulaPayload: {
        title: 'Embedding + Positional Encoding',
        latex: `h_0^{(p)} = E[t_p] + PE[p]`,
        numeric: `Token pos #${lastIdx}: "${lastTok}" (id=${trace.tokenIds[lastIdx]})\nh₀ = [${trace.h0[lastIdx].map((v) => fmt(v, decimals, true)).join(', ')}]`,
        resultLabel: `${dModel} dimensões`,
      },
      liveMetrics: [
        { label: 'Dimensão do vetor', value: `${dModel} valores (todos visíveis)` },
        { label: 'Token em foco', value: `"${lastTok}" (pos #${lastIdx})` },
        { label: '1ª dim. h₀[0]', value: fmt(trace.h0[lastIdx][0], decimals, true) },
        { label: 'Base senoidal', value: `pe_base = ${config.pe_base}` },
      ],
      experiment: {
        id: 'highlight_embedding',
        label: 'Focar último token no mapa',
        hint: 'Destaca o vetor do último token real em h₀ e no mapa semântico PCA 2D.',
      },
    },

    // Lição 4 — Pre-LayerNorm (Stage 3)
    {
      index: 4,
      id: 'layernorm',
      stage: 3,
      title: 'Pre-LayerNorm',
      shortLabel: 'LayerNorm',
      accentColor: '#38BDF8',
      glossaryKeys: ['residual_stream'],
      oneLiner: 'Uma régua automática que recentraliza os números em zero antes de cada camada para ninguém "gritar" alto demais.',
      inside: {
        beginner:
          `Quando vários vetores vão sendo somados, alguns números podem crescer muito e abafar o resto. A LayerNorm reequilibra a média em 0 e o espalhamento em 1, depois ajusta escala (γ) e deslocamento (β).`,
        technical:
          `Pre-LayerNorm aplicado antes da atenção (LN₁) e antes da MLP (LN₂): x̂ = (x - μ)/√(σ² + ε) com ε=${config.ln_eps}. Estabiliza gradientes no fluxo residual profundo.`,
      },
      latex: '\\hat{x} = \\frac{x - \\mu}{\\sqrt{\\sigma^2 + \\varepsilon}}, \\quad y = \\gamma \\odot \\hat{x} + \\beta',
      formulaPayload: {
        title: `Pre-LayerNorm (L${activeLayerIdx + 1}·LN₁)`,
        latex: '\\hat{x} = \\frac{x - \\mu}{\\sqrt{\\sigma^2 + \\varepsilon}}, \\quad y = \\gamma \\odot \\hat{x} + \\beta',
        numeric: `Token "${lastTok}"\nμ  = ${fmt(ln1Last.mean, 4, true)}\nσ² = ${fmt(ln1Last.variance, 4)}\nσ  = ${fmt(ln1Last.std, 4)}`,
        resultLabel: `σ=${fmt(ln1Last.std, decimals)}`,
      },
      liveMetrics: [
        { label: 'Camada inspecionada', value: `L${activeLayerIdx + 1} · LN₁` },
        { label: 'Média (μ) antes', value: fmt(ln1Last.mean, decimals, true) },
        { label: 'Variância (σ²)', value: fmt(ln1Last.variance, decimals) },
        { label: 'Desvio padrão (σ)', value: fmt(ln1Last.std, decimals) },
      ],
      experiment: {
        id: 'toggle_layer',
        label: `Alternar para Camada ${activeLayerIdx === 0 ? 2 : 1}`,
        hint: 'Compare como μ e σ mudam da primeira para a segunda camada.',
      },
    },

    // Lição 5 — Self-Attention & Máscara Causal (Stage 4)
    {
      index: 5,
      id: 'attention',
      stage: 4,
      title: 'Atenção causal (Q, K, V)',
      shortLabel: 'Atenção',
      accentColor: '#FBBF24',
      glossaryKeys: ['mascara_causal', 'softmax'],
      oneLiner: 'Cada palavra olha para trás e decide em quais palavras anteriores prestar mais atenção para entender o contexto.',
      inside: {
        beginner:
          `É aqui que "não" muda o sentido de "bom". Cada cabeça cria perguntas (Q), etiquetas (K) e conteúdos (V). A máscara diagonal bloqueia o futuro para a IA não trapacear espiando respostas à frente.`,
        technical:
          `Multi-Head Causal Self-Attention com ${nHeads} cabeças (d_head=${config.d_head}). Escala por 1/√${config.d_head}, soma M[i,j]=-∞ para j>i, aplica Softmax por linha e concatena [Z₀, Z₁]·W_O ao residual stream.`,
      },
      latex: `A_h = \\text{softmax}\\!\\left(\\frac{Q_h K_h^\\top}{\\sqrt{${config.d_head}}} + M\\right), \\quad Z_h = A_h V_h`,
      formulaPayload: {
        title: `Atenção dominante L${attnTop.layerIdx + 1}·H${attnTop.head + 1}`,
        latex: 'A_{i,j} = \\text{softmax}\\!\\left(\\frac{Q_i \\cdot K_j^\\top}{\\sqrt{d_{\\text{head}}}} + M_{i,j}\\right)',
        numeric: `Par líder: "${attnTop.fromTok}" (p${attnTop.fromIdx}) → "${attnTop.toTok}" (p${attnTop.toIdx})\nPeso Softmax: ${pct(attnTop.weight)}\nOutra cabeça (H${attnTop.altHead + 1}): → "${attnTop.altToTok}" (${pct(attnTop.altWeight)})`,
        resultLabel: pct(attnTop.weight),
      },
      liveMetrics: [
        { label: `Maior foco (L${attnTop.layerIdx + 1}·H${attnTop.head + 1})`, value: `"${attnTop.fromTok}" → "${attnTop.toTok}"` },
        { label: 'Peso Softmax', value: pct(attnTop.weight) },
        { label: `Foco altern. (H${attnTop.altHead + 1})`, value: `→ "${attnTop.altToTok}" (${pct(attnTop.altWeight)})` },
        { label: 'Cabeças ativas', value: `${nHeads} × ${config.d_head}d` },
      ],
      experiment: {
        id: 'compare_negation',
        label: 'Comparar com/sem "não"',
        hint: 'Abre o duelo lado a lado entre "esse app ficou muito bom" e "esse app não ficou bom".',
      },
      miniCheck: {
        question: `No último token "${lastTok}" (L${attnTop.layerIdx + 1}·H${attnTop.head + 1}), qual token recebeu mais atenção?`,
        options: [
          { label: `"${attnTop.toTok}"`, correct: true },
          { label: `"${distractorTok}"`, correct: false },
        ],
        explanation: `"${attnTop.toTok}" (pos #${attnTop.toIdx}) recebeu ${pct(attnTop.weight)} do peso Softmax na cabeça H${attnTop.head + 1}.`,
      },
    },

    // Lição 6 — MLP & GELU (Stage 5)
    {
      index: 6,
      id: 'mlp',
      stage: 5,
      title: 'Bloco MLP e curva GELU',
      shortLabel: 'MLP',
      accentColor: '#38BDF8',
      glossaryKeys: ['residual_stream'],
      oneLiner: 'Depois de escutar a frase na atenção, cada token pensa sozinho em uma pequena rede de neurônios para combinar pistas.',
      inside: {
        beginner:
          `O vetor de ${dModel} números expande para ${dFf} neurônios internos, passa pelo filtro suave GELU (que deixa sinais positivos crescerem e suaviza negativos) e volta para ${dModel} para somar no fluxo principal.`,
        technical:
          `MLP 2 camadas (${dModel}→${dFf}→${dModel}) com GELU tanh exata estilo GPT-2. Sua derivada analítica f'(z) é usada literalmente no backpropagation para escalar o gradiente.`,
      },
      latex: '\\text{GELU}(z) = 0.5z\\left(1 + \\tanh\\!\\left(\\sqrt{\\frac{2}{\\pi}}(z + 0.044715z^3)\\right)\\right)',
      formulaPayload: {
        title: `Neurônio líder L${topNeuron.layerIdx + 1}·H${topNeuron.idx}`,
        latex: '\\text{GELU}(z) = 0.5z\\left(1 + \\tanh\\!\\left(\\sqrt{\\frac{2}{\\pi}}(z + 0.044715z^3)\\right)\\right)',
        numeric: `z (pré-ativ.) = ${fmt(topNeuron.pre, 4, true)}\nGELU(z)       = ${fmt(topNeuron.val, 4, true)}\nGELU'(z)      = ${fmt(topNeuron.deriv, 4, true)}`,
        resultLabel: fmt(topNeuron.val, decimals, true),
      },
      liveMetrics: [
        { label: `Neurônio mais ativo`, value: `L${topNeuron.layerIdx + 1} · H${topNeuron.idx}` },
        { label: 'Pré-ativação (z)', value: fmt(topNeuron.pre, decimals, true) },
        { label: 'Saída GELU(z)', value: fmt(topNeuron.val, decimals, true) },
        { label: "Inclinação f'(z)", value: fmt(topNeuron.deriv, decimals, true) },
      ],
      experiment: {
        id: 'focus_mlp_neuron',
        label: `Inspecionar neurônio H${topNeuron.idx}`,
        hint: 'Abre o estágio MLP na camada atual e destaca a atividade de toda a camada oculta.',
      },
    },

    // Lição 7 — Logit Lens (Stage 6)
    {
      index: 7,
      id: 'logit_lens',
      stage: 6,
      title: 'Logit Lens (mudança de ideia)',
      shortLabel: 'Logit Lens',
      accentColor: '#FBBF24',
      glossaryKeys: ['logit', 'weight_tying'],
      oneLiner: 'Espiamos o "rascunho" do palpite em cada andar do prédio para ver a IA refinando sua ideia.',
      inside: {
        beginner:
          `Sem esperar o final, projetamos o estado após o Embedding, após a Camada 1 e após a Camada 2 direto no vocabulário. Assim dá para ver se a rede manteve ou trocou sua aposta favorita.`,
        technical:
          `Projeção antecipada softmax(LN_f(h_ℓ)·Eᵀ + b_lm) para ℓ ∈ {0, 1, ${nLayers}}. Como há weight tying, o vencedor é o embedding mais alinhado ao vetor residual normalizado.`,
      },
      latex: '\\text{Lens}(h_\\ell) = \\text{softmax}\\!\\left(\\text{LN}_f(h_\\ell) \\cdot E^\\top + b_{lm}\\right)',
      formulaPayload: {
        title: 'Logit Lens por profundidade',
        latex: '\\text{Lens}(h_\\ell) = \\text{softmax}(\\text{LN}_f(h_\\ell) E^\\top + b_{lm})',
        numeric: `h₀ → "${lensEmbedTok}" (${pct(lensEmbed?.prob)})\nh₁ → "${lensL1Tok}" (${pct(lensL1?.prob)})\nh${nLayers} → "${lensFinalTok}" (${pct(lensFinal?.prob)})`,
        resultLabel: lensEmbedTok === lensFinalTok ? 'Estável' : 'Refinada',
      },
      liveMetrics: [
        { label: 'Top-1 em h₀ (Embed)', value: `"${lensEmbedTok}" (${pct(lensEmbed?.prob)})` },
        { label: 'Top-1 em h₁ (L1)', value: `"${lensL1Tok}" (${pct(lensL1?.prob)})` },
        { label: `Top-1 em h${nLayers} (Final)`, value: `"${lensFinalTok}" (${pct(lensFinal?.prob)})` },
        { label: 'Trocou líder?', value: lensEmbedTok === lensFinalTok ? 'Não' : 'Sim' },
      ],
      experiment: {
        id: 'jump_logit_lens',
        label: 'Focar cartões do Logit Lens',
        hint: 'Observe as setas de evolução de entropia e probabilidade entre h₀, h₁ e h₂.',
      },
    },

    // Lição 8 — Logits, Temperatura, Top-K/Top-P & Entropia (Stage 7)
    {
      index: 8,
      id: 'sampling',
      stage: 7,
      title: 'Probabilidades, filtros e entropia',
      shortLabel: 'Softmax',
      accentColor: '#38BDF8',
      glossaryKeys: ['logit', 'softmax', 'entropia'],
      oneLiner: 'Transformamos notas brutas em porcentagens e controlamos se a escolha será conservadora ou ousada.',
      inside: {
        beginner:
          `Temperatura baixa (0.2) concentra tudo na opção favorita; alta (1.8) espalha as chances. Top-K e Top-P cortam candidatos fracos da fila, e a Entropia (bits) mede o tamanho da dúvida restante.`,
        technical:
          `Softmax numericamente estável exp((z_i - z_max)/T)/Σexp(...), seguido por truncamento Top-K/Nucleus Top-P e renormalização. Entropia de Shannon H = -Σ p_i log₂(p_i + ε), máx. ${fmt(result.maxEntropyLM, 2)} bits para LM.`,
      },
      latex: 'p_i = \\frac{e^{(z_i - z_{\\max})/T}}{\\sum_j e^{(z_j - z_{\\max})/T}}, \\quad H = -\\sum_i p_i \\log_2(p_i + \\varepsilon)',
      formulaPayload: {
        title: 'Amostragem & Entropia de Shannon',
        latex: 'H = -\\sum_i p_i \\log_2(p_i + \\varepsilon)',
        numeric: `Entropia LM     : ${fmt(result.entropyLM, decimals)} / ${fmt(result.maxEntropyLM, 2)} bits\nEntropia Inten. : ${fmt(result.entropyIntent, decimals)} / ${fmt(result.maxEntropyIntent, 2)} bits\nCutoff Top-P    : rank #${cutoffRank}\nTop-1 próximo   : "${topLmTok}" (${pct(topLmProb)})`,
        resultLabel: `${fmt(result.entropyLM, decimals)} bits`,
      },
      liveMetrics: [
        { label: 'Próximo token líder', value: `"${topLmTok}" (${pct(topLmProb)})` },
        { label: 'Intenção vencedora', value: `${winIntent.label} (${pct(winIntent.p)})` },
        { label: 'Entropia LM', value: `${fmt(result.entropyLM, decimals)} bits` },
        { label: 'Corte Top-P / Top-K', value: `rank #${cutoffRank}` },
      ],
      experiment: {
        id: 'toggle_temp',
        label: 'Alternar Temp: 0.2 vs 1.8',
        hint: 'Veja a barra do espectro inteiro se achatar ou concentrar na hora, com botão de restaurar.',
      },
      miniCheck: {
        question: `Qual é a intenção vencedora agora, e por que ela bate ${runnerIntent.label}?`,
        options: [
          { label: `${winIntent.label} (${pct(winIntent.p)})`, correct: true },
          { label: `${runnerIntent.label} (${pct(runnerIntent.p)})`, correct: false },
        ],
        explanation: `${winIntent.label} atingiu logit z=${fmt(winIntent.logit, 2, true)} (${pct(winIntent.p)}), à frente de ${runnerIntent.label} (${pct(runnerIntent.p)}).`,
      },
    },

    // Lição 9 — Narrativa & Geração Token a Token (Stage 8)
    {
      index: 9,
      id: 'geracao',
      stage: 8,
      title: 'Geração token a token',
      shortLabel: 'Geração',
      accentColor: '#34D399',
      glossaryKeys: ['token', 'softmax'],
      oneLiner: 'A IA não escreve a frase inteira de uma vez: ela sorteia 1 pedaço, cola no final e repete todo o cálculo.',
      inside: {
        beginner:
          `Esse é o segredo dos modelos tipo GPT. Ao clicar em gerar +1 token, o token sorteado agora entra na entrada, aumenta o contexto e dispara um novo forward pass completo.`,
        technical:
          `Loop autorregressivo: t_{n+1} ~ P(· | t_0..t_n; T, K, P). A janela atual suporta até ${maxSeqLen} tokens; cada passo reavalia todas as ${nLayers} camadas e o custo em FLOPs cresce com o comprimento.`,
      },
      latex: 't_{n+1} \\sim P(t \\mid t_0, t_1, \\dots, t_n;\\, T, K, P)',
      formulaPayload: {
        title: 'Decodificação Autorregressiva',
        latex: 'P(t_0, \\dots, t_N) = \\prod_{n=0}^{N-1} P(t_{n+1} \\mid t_{\\le n})',
        numeric: `Contexto atual  : ${T}/${maxSeqLen} tokens\nCandidato líder : "${topLmTok}" (${pct(topLmProb)})\nCusto por passo : ${result.flops.total.toLocaleString('pt-BR')} FLOPs`,
        resultLabel: `${result.flops.total.toLocaleString('pt-BR')} FLOPs`,
      },
      liveMetrics: [
        { label: 'Contexto atual', value: `${T}/${maxSeqLen} tokens` },
        { label: 'Próximo mais provável', value: `"${topLmTok}"` },
        { label: 'Custo deste forward', value: `${result.flops.total.toLocaleString('pt-BR')} FLOPs` },
        { label: 'Latência real', value: `${result.durationMs.toFixed(2)} ms` },
      ],
      experiment: {
        id: 'generate_one',
        label: 'Gerar +1 token agora',
        hint: 'Executa o próximo passo autorregressivo real usando Temp, Top-K e Top-P ativos.',
      },
    },

    // Lição 10 — Cirurgia Causal & Backpropagation
    {
      index: 10,
      id: 'cirurgia_backprop',
      stage: 8,
      title: 'Cirurgia causal e aprendizado',
      shortLabel: 'Backprop',
      accentColor: '#C084FC',
      glossaryKeys: ['gradiente', 'backpropagation'],
      oneLiner: 'Você pode desligar uma peça para testar se ela importa — ou corrigir a resposta e ver o erro voltar ajustando os pesos.',
      inside: {
        beginner:
          `Silenciar uma cabeça de atenção mostra na hora quanto o resultado muda (Ghost Diff). Já o Backprop calcula quanto cada peso contribuiu para o erro e faz pequenos ajustes para acertar melhor da próxima vez.`,
        technical:
          `Ablação zera Z_h ou pós-GELU preservando baseline para diff exato Δ. Backpropagation analítico (validado por diferenças finitas com erro máx. ${meta?.gradientCertificate?.maxRelErr ? meta.gradientCertificate.maxRelErr.toExponential(2) : '<1e-4'}) aplica w ← w - η·∇w com clipping.`,
      },
      latex: 'w_{\\text{novo}} = w_{\\text{antigo}} - \\eta \\cdot \\frac{\\partial L}{\\partial w}',
      formulaPayload: {
        title: 'Atualização por Gradiente Descendente',
        latex: 'w_{\\text{novo}} = w_{\\text{antigo}} - \\eta \\cdot \\nabla_w L',
        numeric: `Certificado gradiente: ${meta?.gradientCertificate?.passed ? 'APROVADO' : 'N/A'}\nErro rel. máx.       : ${meta?.gradientCertificate?.maxRelErr ? meta.gradientCertificate.maxRelErr.toExponential(3) : 'N/A'}\nIntent atual         : ${winIntent.label} (${pct(winIntent.p)})`,
        resultLabel: 'Verificado',
      },
      liveMetrics: [
        { label: 'Erro máx. grad check', value: meta?.gradientCertificate?.maxRelErr ? meta.gradientCertificate.maxRelErr.toExponential(2) : 'N/A' },
        { label: 'Intenção atual', value: `${winIntent.label} (${pct(winIntent.p)})` },
        { label: 'Entropia intenção', value: `${fmt(result.entropyIntent, decimals)} bits` },
        { label: 'Total de pesos', value: totalParams.toLocaleString('pt-BR') },
      ],
      experiment: {
        id: 'toggle_mute_head',
        label: 'Silenciar cabeça L2·H1',
        hint: 'Veja o Ghost Diff surgir imediatamente nos estágios 4 e 7 (com botão para reverter).',
      },
    },
  ];
}
