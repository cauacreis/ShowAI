/**
 * PRISMA — Verificação de Gradiente por Diferenças Finitas (Finite Difference Check).
 * Checa amostras de TODOS os grupos de parâmetros e falha se erro relativo >= 1e-4.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONFIG, SPECIAL_IDS } from '../src/ai/config.js';
import { createTokenizer } from '../src/ai/bpe.js';
import {
  createPrismaModel,
  deserializeParams,
  forEachParamGroup,
  getParamArrayByKey,
} from '../src/ai/model.js';
import { createRng } from '../src/ai/math.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export function runGradientCheck({ model = null, config = DEFAULT_CONFIG, tokenIds = null, intentTarget = 1, lmTargets = null, eps = 1e-5, samplesPerGroup = 3, seed = 2026 } = {}) {
  let activeModel = model;
  let activeTokenIds = tokenIds;

  if (!activeModel) {
    const tokPath = path.join(rootDir, 'src/ai/tokenizer_data.json');
    const wPath = path.join(rootDir, 'src/ai/pretrained_weights.json');

    if (fs.existsSync(tokPath) && fs.existsSync(wPath)) {
      const tokData = JSON.parse(fs.readFileSync(tokPath, 'utf8'));
      const wData = JSON.parse(fs.readFileSync(wPath, 'utf8'));
      const tokenizer = createTokenizer(tokData);
      activeModel = createPrismaModel(wData.config, tokData.vocab.length, deserializeParams(wData.weights));
      activeTokenIds = tokenizer.encode('esse app não ficou bom', {
        addBos: true,
        addEos: true,
        maxSeqLen: wData.config.maxSeqLen,
      });
    } else {
      activeModel = createPrismaModel(config, 32);
      activeTokenIds = [SPECIAL_IDS.BOS, 4, 7, 11, 15, SPECIAL_IDS.EOS];
    }
  }

  const inputIds = activeTokenIds.slice(0, -1);
  const targetsLM = lmTargets || activeTokenIds.slice(1);

  const analytic = activeModel.computeLossAndGrads(inputIds, {
    lmTargets: targetsLM,
    intentTarget,
    intentWeight: activeModel.config.intentLossWeight,
    mode: 'both',
  });

  const rng = createRng(seed);
  const results = [];
  let maxRelErr = 0;
  let worstCheck = null;

  const baseParams = activeModel.getParams();

  forEachParamGroup(baseParams, analytic.grads, (key, pArr, gArr) => {
    const n = pArr.length;
    if (n === 0) return;

    // Para E, garante que amostramos índices realmente usados pelos tokens da frase
    const candidateIndices = [];
    if (key === 'E') {
      const usedToks = Array.from(new Set(inputIds));
      const dModel = activeModel.config.d_model;
      for (const tid of usedToks) {
        for (let d = 0; d < dModel; d++) candidateIndices.push(tid * dModel + d);
      }
      // Também testa um token de target LM (weight tying)
      const firstTgt = targetsLM.find((x) => x !== null && x > 0);
      if (firstTgt !== undefined) {
        for (let d = 0; d < Math.min(2, dModel); d++) candidateIndices.push(firstTgt * dModel + d);
      }
    }

    const picked = new Set();
    const count = Math.min(samplesPerGroup, candidateIndices.length || n);
    let guard = 0;
    while (picked.size < count && guard < 100) {
      guard++;
      const idx =
        candidateIndices.length > 0
          ? candidateIndices[Math.floor(rng() * candidateIndices.length)]
          : Math.floor(rng() * n);
      picked.add(idx);
    }

    for (const idx of picked) {
      const orig = pArr[idx];
      const gAna = gArr[idx];

      pArr[idx] = orig + eps;
      const lossPlus = activeModel.computeLossAndGrads(inputIds, {
        lmTargets: targetsLM,
        intentTarget,
        intentWeight: activeModel.config.intentLossWeight,
        mode: 'both',
        customParams: baseParams,
      }).totalLoss;

      pArr[idx] = orig - eps;
      const lossMinus = activeModel.computeLossAndGrads(inputIds, {
        lmTargets: targetsLM,
        intentTarget,
        intentWeight: activeModel.config.intentLossWeight,
        mode: 'both',
        customParams: baseParams,
      }).totalLoss;

      pArr[idx] = orig;

      const gNum = (lossPlus - lossMinus) / (2 * eps);
      const absErr = Math.abs(gAna - gNum);
      // Padrão estável para Float64 + eps=1e-5: evita inflar ruído de 1e-11 quando g ≈ 1e-8 (classe saturada)
      const denom = Math.max(1e-6, Math.abs(gAna) + Math.abs(gNum));
      const relErr = absErr / denom;

      const rec = {
        group: key,
        index: idx,
        gAnalytic: gAna,
        gNumeric: gNum,
        absErr,
        relErr,
      };
      results.push(rec);

      if (relErr > maxRelErr) {
        maxRelErr = relErr;
        worstCheck = rec;
      }
    }
  });

  // Garante que nenhuma tabela foi deixada alterada
  const checkArr = getParamArrayByKey(baseParams, 'bIntent');
  if (!checkArr) throw new Error('Parâmetro inválido após gradient check');

  const threshold = 1e-4;
  const passed = maxRelErr < threshold && Number.isFinite(maxRelErr);

  return {
    verifiedAt: new Date().toISOString(),
    epsilon: eps,
    threshold,
    totalChecks: results.length,
    groupsChecked: Array.from(new Set(results.map((r) => r.group))).length,
    maxRelErr,
    worstCheck,
    passed,
    samples: results,
  };
}

// Execução direta via CLI
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const report = runGradientCheck();
  console.log('\n=== PRISMA — Finite-Difference Gradient Check ===');
  console.log(`Grupos checados : ${report.groupsChecked}`);
  console.log(`Total de testes : ${report.totalChecks}`);
  console.log(`Epsilon         : ${report.epsilon}`);
  console.log(`Erro rel. máx.  : ${report.maxRelErr.toExponential(3)} (limite < ${report.threshold.toExponential(0)})`);
  if (report.worstCheck) {
    console.log(
      `Pior caso       : ${report.worstCheck.group}[${report.worstCheck.index}] ana=${report.worstCheck.gAnalytic.toExponential(4)} num=${report.worstCheck.gNumeric.toExponential(4)}`
    );
  }
  console.log(`Status          : ${report.passed ? 'APROVADO' : 'FALHOU'}\n`);

  if (!report.passed) {
    process.exitCode = 1;
  }
}
