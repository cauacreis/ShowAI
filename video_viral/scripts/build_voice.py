"""
PRISMA Viral — Geração de Narração Real PT-BR + timestamps palavra a palavra.
Prioriza video_viral/assets/custom_voice.wav se existir; caso contrário usa edge-tts
(pt-BR-AntonioNeural) salvando out/voice.mp3 -> out/voice.wav (48kHz mono) +
src/data/word_timestamps.json + cena timings alinhados à fala real!
"""

import asyncio
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
VIRAL_ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(VIRAL_ROOT, "out")
DATA_DIR = os.path.join(VIRAL_ROOT, "src", "data")
CUSTOM_VOICE = os.path.join(VIRAL_ROOT, "assets", "custom_voice.wav")
VIRAL_DATA = os.path.join(DATA_DIR, "prisma_viral_data.json")

# Roteiro viral PT-BR conferido com os números reais de prisma_viral_data.json
SEGMENTS = [
    {
        "id": "hook",
        "emotion": "excited",
        "color": "#38BDF8",
        "gesture": "wave",
        "text": "Todo mundo usa IA, mas quase ninguém sabe o que acontece dentro da cabeça dela. Então eu abri uma!",
    },
    {
        "id": "specs",
        "emotion": "proud",
        "color": "#38BDF8",
        "gesture": "point_right",
        "text": "Esse é o PRISMA: uma IA local de verdade, com três mil, trezentos e sessenta e seis parâmetros. Zero nuvem. Tudo visível.",
    },
    {
        "id": "bpe",
        "emotion": "curious",
        "color": "#FBBF24",
        "gesture": "point_up",
        "text": "Primeiro, ela fatia a frase em pedacinhos chamados tokens, e joga cada um como coordenada num mapa gigante.",
    },
    {
        "id": "locks",
        "emotion": "clever",
        "color": "#FBBF24",
        "gesture": "no",
        "text": "Cada palavra conversa com as anteriores, e as próximas ficam trancadas a cadeado, pra ela não colar!",
    },
    {
        "id": "duel",
        "emotion": "shock",
        "color": "#FB7185",
        "gesture": "shock",
        "text": "Olha a mágica: esse app ficou muito bom vira Elogio com noventa e cinco e meio por cento. Mas coloca um único não. Bum! A atenção gruda em bom e vira Crítica quase total!",
    },
    {
        "id": "surgery",
        "emotion": "scientist",
        "color": "#34D399",
        "gesture": "point_right",
        "text": "Depois os neurônios digerem isso, e eu posso até operar o cérebro dela! Desligo um único neurônio, e olha o resultado mudando ao vivo.",
    },
    {
        "id": "backprop",
        "emotion": "hyper",
        "color": "#C084FC",
        "gesture": "rewind",
        "text": "Mexe na temperatura e a criatividade dispara. Errou? A gente manda o erro de volta: os pesos corrigem na hora!",
    },
    {
        "id": "cta",
        "emotion": "confident",
        "color": "#38BDF8",
        "gesture": "wave",
        "text": "Oitenta e cinco por cento de acerto em validação e gradiente conferido na matemática. Sem caixa-preta. O código tá no meu GitHub!",
    },
]

FULL_TEXT = " ".join(s["text"] for s in SEGMENTS)
VOICE_NAME = "pt-BR-AntonioNeural"
RATE = "+12%"
PITCH = "+3Hz"


async def synth_edge_tts():
    import edge_tts

    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)
    mp3_path = os.path.join(OUT_DIR, "voice_raw.mp3")
    wav_path = os.path.join(OUT_DIR, "voice.wav")

    # Tentamos com boundary="WordBoundary" (edge-tts >= 7) e fallback para sentence
    words = []
    try:
        comm = edge_tts.Communicate(FULL_TEXT, VOICE_NAME, rate=RATE, pitch=PITCH, boundary="WordBoundary")
    except TypeError:
        comm = edge_tts.Communicate(FULL_TEXT, VOICE_NAME, rate=RATE, pitch=PITCH)

    with open(mp3_path, "wb") as f:
        async for chunk in comm.stream():
            ctype = chunk.get("type")
            if ctype == "audio":
                f.write(chunk["data"])
            elif ctype == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append({
                    "word": chunk["text"],
                    "start": round(start_s, 4),
                    "end": round(start_s + dur_s, 4),
                })

    # Converte para WAV 48kHz mono PCM 16-bit
    cmd = ["ffmpeg", "-y", "-i", mp3_path, "-ar", "48000", "-ac", "1", "-acodec", "pcm_s16le", wav_path]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"ffmpeg falhou ao converter voz: {res.stderr}")

    # Se edge-tts não enviou WordBoundary (versão antiga), estima proporcional ao comprimento das palavras
    import wave
    with wave.open(wav_path, "rb") as wf:
        total_dur = wf.getnframes() / wf.getframerate()

    if len(words) < 20:
        tokens = FULL_TEXT.split()
        weights = [max(2, len(w.strip(".,!?:;"))) for w in tokens]
        w_sum = sum(weights)
        cursor = 0.08
        usable = max(1.0, total_dur - 0.16)
        words = []
        for tok, w in zip(tokens, weights):
            d = usable * (w / w_sum)
            words.append({"word": tok, "start": round(cursor, 4), "end": round(cursor + d * 0.92, 4)})
            cursor += d
        source_align = "proportional_fallback"
    else:
        source_align = "edge_tts_word_boundary"

    # Mapeia cada segmento (cena) aos timestamps reais das palavras
    scene_timings = []
    w_cursor = 0
    for seg in SEGMENTS:
        seg_word_count = len(seg["text"].split())
        seg_words = words[w_cursor:min(len(words), w_cursor + seg_word_count)]
        start_s = seg_words[0]["start"] if seg_words else 0.0
        end_s = seg_words[-1]["end"] if seg_words else total_dur
        scene_timings.append({
            **seg,
            "start": round(start_s, 4),
            "end": round(end_s, 4),
            "wordCount": len(seg_words),
        })
        w_cursor += seg_word_count

    # Fecha lacunas entre cenas para não deixar buracos visuais
    if scene_timings:
        scene_timings[0]["start"] = 0.0
        for i in range(len(scene_timings) - 1):
            mid = (scene_timings[i]["end"] + scene_timings[i + 1]["start"]) / 2.0
            scene_timings[i]["end"] = round(mid, 4)
            scene_timings[i + 1]["start"] = round(mid, 4)
        scene_timings[-1]["end"] = round(total_dur + 0.8, 4)

    payload = {
        "ttsEngine": f"edge-tts ({VOICE_NAME}, rate={RATE}, pitch={PITCH})",
        "alignment": source_align,
        "durationSec": round(total_dur, 4),
        "totalFilmSec": round(total_dur + 0.8, 4),
        "wordCount": len(words),
        "words": words,
        "scenes": scene_timings,
    }

    out_json = os.path.join(DATA_DIR, "word_timestamps.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"VOICE_READY: {wav_path} ({total_dur:.2f}s) | words={len(words)} | align={source_align}")
    for sc in scene_timings:
        print(f"  {sc['id'].ljust(9)}: {sc['start']:5.2f}s -> {sc['end']:5.2f}s ({sc['end']-sc['start']:.2f}s)")


def main():
    if os.path.exists(CUSTOM_VOICE):
        os.makedirs(OUT_DIR, exist_ok=True)
        wav_path = os.path.join(OUT_DIR, "voice.wav")
        subprocess.run(["ffmpeg", "-y", "-i", CUSTOM_VOICE, "-ar", "48000", "-ac", "1", "-acodec", "pcm_s16le", wav_path], check=True)
        print(f"CUSTOM_VOICE_USED: {CUSTOM_VOICE}")
    else:
        asyncio.run(synth_edge_tts())


if __name__ == "__main__":
    main()
