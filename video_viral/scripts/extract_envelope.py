"""
Extrai envelope RMS / peak / active a exatamente 60 janelas por segundo (1 por frame @ 60fps)
de video_viral/out/voice.wav -> video_viral/src/data/voice_envelope.json (para lip-sync real do PRIS).
"""

import json
import os
import wave
import numpy as np

FPS = 60
HERE = os.path.dirname(os.path.abspath(__file__))
VIRAL_ROOT = os.path.abspath(os.path.join(HERE, ".."))
WAV_PATH = os.path.join(VIRAL_ROOT, "out", "voice.wav")
TIMESTAMPS_PATH = os.path.join(VIRAL_ROOT, "src", "data", "word_timestamps.json")
OUT_PATH = os.path.join(VIRAL_ROOT, "src", "data", "voice_envelope.json")

def main():
    with wave.open(WAV_PATH, "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        raw = wf.readframes(wf.getnframes())
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch > 1:
        samples = samples.reshape(-1, ch).mean(axis=1)

    with open(TIMESTAMPS_PATH, "r", encoding="utf-8") as f:
        ts = json.load(f)
    total_sec = ts.get("totalFilmSec", len(samples) / sr + 0.8)
    total_frames = int(np.ceil(total_sec * FPS))

    win = int(round(sr / FPS))
    rms_list = []
    peak_list = []
    for i in range(total_frames):
        s = i * win
        e = min(len(samples), s + win)
        if s >= len(samples) or e <= s:
            rms_list.append(0.0)
            peak_list.append(0.0)
        else:
            seg = samples[s:e]
            rms_list.append(float(np.sqrt(np.mean(seg ** 2))))
            peak_list.append(float(np.max(np.abs(seg))))

    rms_arr = np.array(rms_list, dtype=np.float32)
    peak_arr = np.array(peak_list, dtype=np.float32)

    # Normalização robusta pelo percentil 98 para manter boca viva sem clipar
    norm_r = float(np.percentile(rms_arr[rms_arr > 0.005], 98)) if np.any(rms_arr > 0.005) else 1.0
    norm_p = float(np.percentile(peak_arr[peak_arr > 0.005], 98)) if np.any(peak_arr > 0.005) else 1.0
    rms_n = np.clip(rms_arr / max(1e-5, norm_r), 0.0, 1.0)
    peak_n = np.clip(peak_arr / max(1e-5, norm_p), 0.0, 1.0)

    # Suavização leve (attack rápido, release natural) para lip-sync sem tremor robótico
    smooth = np.zeros_like(rms_n)
    val = 0.0
    for i, x in enumerate(rms_n):
        alpha = 0.65 if x > val else 0.28
        val = val + alpha * (x - val)
        smooth[i] = val

    frames = []
    for i in range(total_frames):
        r = round(float(smooth[i]), 3)
        p = round(float(peak_n[i]), 3)
        frames.append({
            "r": r,
            "p": p,
            "a": 1 if r > 0.08 else 0,
            "s": 1 if r > 0.72 else 0,
        })

    out = {
        "fps": FPS,
        "sampleRate": sr,
        "totalFrames": total_frames,
        "durationSec": round(total_frames / FPS, 4),
        "frames": frames,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f)

    active_pct = 100.0 * sum(fr["a"] for fr in frames) / max(1, len(frames))
    print(f"ENVELOPE_READY: {OUT_PATH} | {total_frames} frames @ {FPS}fps | voice active {active_pct:.1f}%")

if __name__ == "__main__":
    main()
