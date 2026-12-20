# PRISMA — Episódio Viral 9:16 & 16:9 com Mascote PRIS

Vídeo explicativo viral do **PRISMA** com mascote original **PRIS** (lip-sync real via `voice_envelope.json`), dioramas 3D em miniatura, narração neural PT-BR (`edge-tts`) e legendas cinéticas dentro das *safe zones* de Reels/TikTok/Shorts.

## Trocar pela Sua Própria Voz

Coloque um arquivo WAV (ou qualquer formato aceito pelo `ffmpeg`) em:

```text
video_viral/assets/custom_voice.wav
```

E rode novamente:

```bash
cd video_viral
npm run build:voice
npm run build:envelope
npm run build:audio
npm run render:vertical
npm run render:landscape
```

## Comandos Principais

```bash
cd video_viral
npm install
npm run build:data       # Copia e valida dados reais de ../video/src/data/
npm run build:voice      # Gera voice.wav + word_timestamps.json (edge-tts PT-BR)
npm run build:envelope   # Extrai envelope RMS @ 60fps para lip-sync do PRIS
npm run build:audio      # Groove 116 BPM + foley + sidechain ducking -> master_audio.wav
npm run render:vertical  # Master 1080x1920 @ 60fps
npm run render:landscape # Bônus 1920x1080 @ 60fps
```
