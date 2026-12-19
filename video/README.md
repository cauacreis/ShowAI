# PRISMA — Estúdio de Vídeo Programático (Remotion)

Filme oficial de lançamento do **PRISMA** em **1920×1080 @ 60fps** (`75s`, 150 beats @ 120 BPM) e corte vertical **1080×1920 @ 60fps** (`28s`), alimentado diretamente pelos tensores reais exportados de `../src/ai/`.

## Arquitetura

- **`scripts/export_real_traces.js`**: importa o motor real (`Float64`, BPE, PCA 2D, intervenção causal e backprop em cópia em memória) e gera `src/data/prisma_film_data.json`.
- **`assets/generated/`**: 5 *optical plates* macro sem texto geradas nativamente (`plate_matte_prism_hero.png`, `plate_obsidian_grid.png`, `plate_optical_lens.png`, `plate_layered_glass.png`, `plate_synaptic_macro.png`) + `manifest.json`.
- **`scripts/build_audio.py`**: síntese procedural 48kHz estéreo 24-bit WAV (`master_audio.wav` + `vertical_audio.wav`) normalizada próximo de `-14 dB RMS` / True Peak `≤ -1.0 dBFS`, além de `out/prisma_ptbr.srt`.
- **`src/timeline.js`**: relógio mestre musical (120 BPM = 30 frames/beat @ 60fps).
- **`src/PrismaMaster.jsx` & `src/PrismaVertical.jsx`**: composições Remotion 16:9 e 9:16 com fontes `@fontsource` locais.

## Como Reproduzir

```bash
cd video
npm install
npm run build:data      # Exporta tensores reais de ../src/ai/
npm run build:audio     # Gera trilhas WAV 48kHz e legendas SRT
npm run render:master   # Renderiza out/prisma_launch_1080p60.mp4
npm run render:vertical # Renderiza out/prisma_teaser_9x16.mp4
```

Para abrir o editor visual interativo do Remotion:

```bash
npm run studio
```
