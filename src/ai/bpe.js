/**
 * PRISMA — Tokenizador BPE (Byte-Pair Encoding) real e auditável.
 * Expõe o histórico passo a passo de merges aplicados à frase digitada.
 */

import { SPECIAL_IDS, SPECIAL_TOKENS } from './config.js';

export const SPACE_PREFIX = '▁';

export const BASE_PORTUGUESE_CHARS = [
  SPACE_PREFIX,
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'á', 'â', 'ã', 'à', 'é', 'ê', 'í', 'ó', 'ô', 'õ', 'ú', 'ç',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '.', ',', '!', '?', '-', ':', '/', '_',
];

/**
 * Normaliza texto para o domínio do modelo (Unicode NFC, minúsculas, espaços colapsados).
 */
export function normalizeText(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Separa uma string normalizada em palavras pré-tokenizadas com prefixo '▁'.
 */
export function pretokenizeWords(normalized) {
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean).map((w) => `${SPACE_PREFIX}${w}`);
}

/**
 * Treina um tokenizador BPE sobre uma lista de frases.
 * Retorna o objeto serializável salvo em src/ai/tokenizer_data.json.
 */
export function trainBPE(sentences, targetVocabSize = 240) {
  const vocab = [
    SPECIAL_TOKENS.PAD,
    SPECIAL_TOKENS.BOS,
    SPECIAL_TOKENS.EOS,
    SPECIAL_TOKENS.UNK,
  ];
  const seen = new Set(vocab);

  const addTok = (tok) => {
    if (!seen.has(tok)) {
      seen.add(tok);
      vocab.push(tok);
    }
  };

  for (const ch of BASE_PORTUGUESE_CHARS) addTok(ch);

  // Também garante caracteres realmente presentes no corpus
  const wordCounts = new Map();
  for (const s of sentences) {
    const norm = normalizeText(s);
    const words = pretokenizeWords(norm);
    for (const w of words) {
      for (const ch of w) addTok(ch);
      wordCounts.set(w, (wordCounts.get(w) || 0) + 1);
    }
  }

  // Representa cada palavra única como array de símbolos
  const wordEntries = [];
  for (const [w, count] of wordCounts.entries()) {
    wordEntries.push({
      symbols: Array.from(w),
      count,
    });
  }

  const merges = [];
  const maxMerges = Math.max(0, targetVocabSize - vocab.length);

  for (let m = 0; m < maxMerges; m++) {
    const pairCounts = new Map();

    for (const entry of wordEntries) {
      const syms = entry.symbols;
      for (let i = 0; i < syms.length - 1; i++) {
        const key = `${syms[i]}\u0000${syms[i + 1]}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + entry.count);
      }
    }

    if (pairCounts.size === 0) break;

    let bestKey = null;
    let bestCount = 1; // só funde pares com freq >= 2
    for (const [key, count] of pairCounts.entries()) {
      if (count > bestCount || (count === bestCount && bestKey !== null && key < bestKey)) {
        bestCount = count;
        bestKey = key;
      }
    }

    if (!bestKey) break;

    const [a, b] = bestKey.split('\u0000');
    const merged = a + b;
    merges.push([a, b, bestCount]);
    addTok(merged);

    for (const entry of wordEntries) {
      const syms = entry.symbols;
      const out = [];
      let i = 0;
      while (i < syms.length) {
        if (i < syms.length - 1 && syms[i] === a && syms[i + 1] === b) {
          out.push(merged);
          i += 2;
        } else {
          out.push(syms[i]);
          i += 1;
        }
      }
      entry.symbols = out;
    }
  }

  return {
    version: '1.0',
    spacePrefix: SPACE_PREFIX,
    vocab,
    merges, // [left, right, corpusFrequency]
    stats: {
      vocabSize: vocab.length,
      baseChars: vocab.length - merges.length - 4,
      numMerges: merges.length,
    },
  };
}

/**
 * Cria instância de encoder/decoder a partir do tokenizer_data.json.
 */
export function createTokenizer(data) {
  const vocab = data.vocab;
  const merges = data.merges;
  const tokenToId = new Map();
  vocab.forEach((tok, idx) => tokenToId.set(tok, idx));

  const mergeRanks = new Map();
  merges.forEach(([a, b, freq], rank) => {
    mergeRanks.set(`${a}\u0000${b}`, { rank, merged: a + b, freq: freq ?? null });
  });

  function getUtf8Bytes(str) {
    const encoder = new TextEncoder();
    return Array.from(encoder.encode(str));
  }

  /**
   * Codifica um texto expondo o histórico passo a passo de merges BPE.
   */
  function encodeWithTrace(rawText, { addBos = true, addEos = false, maxSeqLen = 16 } = {}) {
    const normalized = normalizeText(rawText);
    const words = pretokenizeWords(normalized);

    // Estado inicial: array de palavras, cada uma como array de caracteres
    let wordStates = words.map((w) => Array.from(w));
    const initialTokens = wordStates.flat();
    const mergeSteps = [
      {
        step: 0,
        rank: null,
        pair: null,
        merged: null,
        freq: null,
        wordStates: wordStates.map((w) => [...w]),
        tokens: [...initialTokens],
        mergedPositions: [],
      },
    ];

    let stepCounter = 1;
    // Aplica iterativamente o merge de menor rank presente em qualquer palavra
    // eslint-disable-next-line no-constant-condition
    while (true) {
      let bestRank = Infinity;
      let bestPair = null;
      let bestMerged = null;
      let bestFreq = null;

      for (const syms of wordStates) {
        for (let i = 0; i < syms.length - 1; i++) {
          const info = mergeRanks.get(`${syms[i]}\u0000${syms[i + 1]}`);
          if (info && info.rank < bestRank) {
            bestRank = info.rank;
            bestPair = [syms[i], syms[i + 1]];
            bestMerged = info.merged;
            bestFreq = info.freq;
          }
        }
      }

      if (!bestPair) break;

      const mergedPositions = [];
      let flatCursor = 0;
      const newWordStates = [];

      for (const syms of wordStates) {
        const out = [];
        let i = 0;
        while (i < syms.length) {
          if (i < syms.length - 1 && syms[i] === bestPair[0] && syms[i + 1] === bestPair[1]) {
            out.push(bestMerged);
            mergedPositions.push(flatCursor + out.length - 1);
            i += 2;
          } else {
            out.push(syms[i]);
            i += 1;
          }
        }
        flatCursor += out.length;
        newWordStates.push(out);
      }

      wordStates = newWordStates;
      mergeSteps.push({
        step: stepCounter++,
        rank: bestRank,
        pair: bestPair,
        merged: bestMerged,
        freq: bestFreq,
        wordStates: wordStates.map((w) => [...w]),
        tokens: wordStates.flat(),
        mergedPositions,
      });
    }

    const bodyTokens = wordStates.flat();
    const fullTokens = [];
    if (addBos) fullTokens.push(SPECIAL_TOKENS.BOS);
    fullTokens.push(...bodyTokens);
    if (addEos) fullTokens.push(SPECIAL_TOKENS.EOS);

    const truncated = fullTokens.length > maxSeqLen;
    const finalTokens = truncated ? fullTokens.slice(0, maxSeqLen) : fullTokens;
    const ids = finalTokens.map((t) =>
      tokenToId.has(t) ? tokenToId.get(t) : SPECIAL_IDS.UNK
    );

    return {
      rawText,
      normalized,
      utf8Bytes: getUtf8Bytes(normalized),
      words,
      bodyTokens,
      tokens: finalTokens,
      ids,
      truncated,
      originalLength: fullTokens.length,
      mergeSteps,
    };
  }

  function encode(text, opts = {}) {
    return encodeWithTrace(text, opts).ids;
  }

  function decodeToken(id) {
    return vocab[id] ?? SPECIAL_TOKENS.UNK;
  }

  function decode(ids, { skipSpecial = true } = {}) {
    const pieces = [];
    for (const id of ids) {
      if (skipSpecial && id <= 3) continue;
      pieces.push(vocab[id] ?? SPECIAL_TOKENS.UNK);
    }
    return pieces.join('').replaceAll(SPACE_PREFIX, ' ').trim();
  }

  function prettyToken(tok) {
    if (!tok) return '';
    return tok.replaceAll(SPACE_PREFIX, '␣');
  }

  return {
    vocab,
    vocabSize: vocab.length,
    merges,
    tokenToId,
    encode,
    encodeWithTrace,
    decode,
    decodeToken,
    prettyToken,
    stats: data.stats,
  };
}
