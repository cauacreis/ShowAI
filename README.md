# PRISMA — Observatório em Tempo Real de um Micro-Transformer Local

> *"Cada token, cada vetor, cada gradiente — nada escondido atrás da tela."*

Aplicação web local (zero APIs externas, zero bibliotecas de ML como TensorFlow.js/ONNX/PyTorch) que executa e expõe matematicamente um **Micro-Transformer Decoder-Only** em português, com precisão `Float64`, BPE real, *weight tying*, Logit Lens, Cirurgia Causal (Ghost Diff) e Backpropagation ao vivo.

## Arquitetura & Números Reais

- **Modelo:** Decoder-Only GPT-like dual-head (`LM Head` com `W_lm = Eᵀ` + `Intent Head` de 6 classes)
- **Hiperparâmetros (`src/ai/config.js`):** `d_model = 8`, `n_layers = 2`, `n_heads = 2` (`d_head = 4`), `d_ff = 16`, `maxSeqLen = 16`, `pe_base = 100`, `ln_eps = 1e-5`
- **Tokenizador BPE local (`src/ai/tokenizer_data.json`):** `V = 240` tokens (`179` merges reais), expondo cada fusão passo a passo
- **Parâmetros treináveis exatos:** `3.366`
- **Corpus (`scripts/corpus.js`):** `780` frases balanceadas em português (`660` treino / `120` validação estratificada)
- **Métricas reais do checkpoint (`src/ai/pretrained_weights.json`):**
  - Acurácia de intenção em validação: `85.0%`
  - Perplexidade LM em validação: `30.07`
  - Gradient Check (`scripts/verify_grad.js`, `ε = 1e-5`): **APROVADO** — erro relativo máximo `1.084e-5` (`90` testes em `30` grupos de parâmetros)

## Equações Principais

- **Positional Encoding:** `PE[pos, 2i] = sin(pos / 100^(2i/d_model))`, `PE[pos, 2i+1] = cos(pos / 100^(2i/d_model))`
- **Pre-LayerNorm:** `x̂ = (x - μ) / sqrt(σ² + ε)`, `y = γ ⊙ x̂ + β`
- **Multi-Head Causal Self-Attention:** `A_h = softmax((Q_h · K_hᵀ) / sqrt(d_head) + M)`
- **MLP + GELU (aprox. tanh GPT-2):** `GELU(z) = 0.5z(1 + tanh(sqrt(2/π)(z + 0.044715z³)))` com derivada analítica exata no backward
- **Entropia de Shannon:** `H = -Σ p_i log₂(p_i + ε)`
- **Loss combinada:** `L = L_LM + 0.5 · L_intent`

## Como Rodar

```bash
npm install
npm run dev
```

Outros comandos:

```bash
npm run build         # Build de produção em dist/
npm run train         # Retreina o BPE e o Micro-Transformer (AdamW) e atualiza os JSONs
npm run verify:grad   # Executa Finite-Difference Gradient Checking em todos os grupos
```

## Recursos Interativos

- **Pipeline Clínico (9 estágios):** entrada UTF-8, animação de merges BPE, embeddings + PCA 2D ao vivo, LayerNorm, atenção com arcos Bézier e soma `Q·Kᵀ` termo a termo, grafo MLP `8→16→8` + curva GELU SVG, Logit Lens, espectro completo com Temp/Top-K/Top-P e narrativa auto-gerada.
- **Raio-X Isométrico:** Canvas 2D DPR-aware a 60fps conectando as camadas como placas translúcidas clicáveis.
- **Cirurgia Causal:** silenciar cabeças de atenção, ablar neurônios e editar pesos com **Ghost Diff**.
- **Fluxo Reverso:** Backpropagation analítico ao vivo (1 ou 10 passos), visualização violeta, curva de loss e restauração dos pesos originais (`localStorage`).
- **Auditoria & Extras:** modal com matriz de confusão `6×6`, certificado de gradiente, duelo de frases A vs B, tour guiado de 60s, sonificação procedural via Web Audio API e exportação `.json` / `.png`.
