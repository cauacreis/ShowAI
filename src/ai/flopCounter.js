/**
 * PRISMA — Contador real de operações aritméticas (FLOPs) do forward pass.
 * Calcula exatamente multiplicações e adições executadas para o comprimento de sequência T.
 */

export function countForwardFlops(config, vocabSize, seqLen) {
  const { d_model, n_layers, n_heads, d_head, d_ff, n_classes } = config;
  const T = seqLen;

  // Positional addition: T * d_model adições
  const embeddingAdd = T * d_model;

  let lnFlops = 0;
  let attnProjFlops = 0;
  let attnScoreFlops = 0;
  let attnWeightedFlops = 0;
  let mlpFlops = 0;
  let residualFlops = 0;

  // LayerNorm por token: mean (d), var (2d), norm (2d), scale+shift (2d) ≈ 7d + sqrt
  const lnPerToken = 7 * d_model + 1;

  for (let l = 0; l < n_layers; l++) {
    // LN1
    lnFlops += T * lnPerToken;
    // Q, K, V projections: 3 * T * d_model * (2 * d_model)
    attnProjFlops += 3 * T * d_model * (2 * d_model);
    // Attention scores Q·K^T / sqrt(d_head) (apenas triângulo causal: T*(T+1)/2)
    const causalPairs = (T * (T + 1)) / 2;
    attnScoreFlops += n_heads * causalPairs * (2 * d_head + 1);
    // Softmax aproximado (exp + sum + div) por linha causal
    attnScoreFlops += n_heads * causalPairs * 3;
    // A·V
    attnWeightedFlops += n_heads * causalPairs * (2 * d_head);
    // Output projection W_O
    attnProjFlops += T * d_model * (2 * d_model);
    // Residual add 1
    residualFlops += T * d_model;

    // LN2
    lnFlops += T * lnPerToken;
    // MLP W1 + b1
    mlpFlops += T * d_ff * (2 * d_model);
    // GELU tanh (~8 ops por elemento)
    mlpFlops += T * d_ff * 8;
    // MLP W2 + b2
    mlpFlops += T * d_model * (2 * d_ff);
    // Residual add 2
    residualFlops += T * d_model;
  }

  // Final LN
  lnFlops += T * lnPerToken;

  // LM Head (último token para inferência; no prompt exibimos custo da cabeça final)
  const lmHeadFlops = vocabSize * (2 * d_model) + vocabSize * 3; // dot + bias + softmax
  // Intent Head (último token)
  const intentHeadFlops = n_classes * (2 * d_model) + n_classes * 3;

  const total =
    embeddingAdd +
    lnFlops +
    attnProjFlops +
    attnScoreFlops +
    attnWeightedFlops +
    mlpFlops +
    residualFlops +
    lmHeadFlops +
    intentHeadFlops;

  return {
    embeddingAdd,
    lnFlops,
    attnProjFlops,
    attnScoreFlops,
    attnWeightedFlops,
    mlpFlops,
    residualFlops,
    lmHeadFlops,
    intentHeadFlops,
    total,
  };
}
