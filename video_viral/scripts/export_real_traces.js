/**
 * Exporta/valida os dados reais de ../../src/ai/ (ou reaproveita ../../video/src/data/prisma_film_data.json)
 * para video_viral/src/data/prisma_viral_data.json sem modificar o app principal nem video/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const viralRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(viralRoot, '..');
const srcJson = path.join(repoRoot, 'video/src/data/prisma_film_data.json');
const dstJson = path.join(viralRoot, 'src/data/prisma_viral_data.json');

function assertFinite(obj, trail = 'root') {
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj)) throw new Error(`NaN/Infinity em ${trail}`);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertFinite(v, `${trail}[${i}]`));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) throw new Error(`undefined em ${trail}.${k}`);
      assertFinite(v, `${trail}.${k}`);
    }
  }
}

const raw = fs.readFileSync(srcJson, 'utf8');
const data = JSON.parse(raw);
assertFinite(data);

fs.mkdirSync(path.dirname(dstJson), { recursive: true });
fs.writeFileSync(dstJson, JSON.stringify(data));

const praise = data.presets.find((p) => p.id === 'elogio');
const neg = data.presets.find((p) => p.id === 'negacao');
console.log('PRISMA_VIRAL_DATA_OK');
console.log(`  params     : ${data.meta.paramTotal}`);
console.log(`  V / merges : ${data.meta.vocabSize} / ${data.meta.numMerges}`);
console.log(`  elogio     : ${praise.predictedIntent} ${(praise.confidence * 100).toFixed(1)}%`);
console.log(`  negacao    : ${neg.predictedIntent} ${(neg.confidence * 100).toFixed(1)}%`);
console.log(`  surgery    : ${data.bestSurgery.label} (${(data.bestSurgery.maxIntentShift * 100).toFixed(2)}pp)`);
console.log(`  valAcc     : ${(data.meta.valAccuracy * 100).toFixed(1)}% | grad=${data.meta.gradCheck.maxRelErr.toExponential(3)}`);
