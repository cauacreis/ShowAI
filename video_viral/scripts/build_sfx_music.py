"""
PRISMA Viral — Groove científico 116 BPM + Foley frame-locked + Sidechain Ducking atrás da voz.
Zero MP3 externo. Exporta:
  - video_viral/out/master_audio.wav (48kHz estéreo, 24-bit WAV)
  - video_viral/out/prisma_viral_ptbr.srt
"""

import json
import os
import wave
import numpy as np

SR = 48000
BPM = 116.0
BEAT_S = 60.0 / BPM

HERE = os.path.dirname(os.path.abspath(__file__))
VIRAL_ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(VIRAL_ROOT, "out")
DATA_DIR = os.path.join(VIRAL_ROOT, "src", "data")


def add_stereo(buf, start_sec, left, right=None):
    if right is None:
        right = left
    idx = int(round(start_sec * SR))
    if idx >= buf.shape[1] or idx + len(left) <= 0:
        return
    src0 = max(0, -idx)
    dst0 = max(0, idx)
    length = min(len(left) - src0, buf.shape[1] - dst0)
    if length <= 0:
        return
    buf[0, dst0:dst0 + length] += left[src0:src0 + length]
    buf[1, dst0:dst0 + length] += right[src0:src0 + length]


def pluck(freq, dur=0.22, amp=0.14):
    t = np.arange(int(SR * dur)) / SR
    env = np.exp(-t * 14.0) * (1.0 - np.exp(-t * 900.0))
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.35 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 24.0)
        + 0.12 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 36.0)
    )
    return sig * env * amp


def soft_kick(amp=0.38):
    t = np.arange(int(SR * 0.22)) / SR
    f = 46.0 + 115.0 * np.exp(-t * 34.0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.exp(-t * 15.0) * (1.0 - np.exp(-t * 700.0))
    return np.sin(ph) * env * amp


def bass_note(freq, dur=0.38, amp=0.18):
    t = np.arange(int(SR * dur)) / SR
    env = np.exp(-t * 6.0) * (1.0 - np.exp(-t * 300.0))
    return (np.sin(2 * np.pi * freq * t) + 0.18 * np.sin(2 * np.pi * freq * 2 * t)) * env * amp


def hat_tick(amp=0.05):
    t = np.arange(int(SR * 0.04)) / SR
    rng = np.random.default_rng(7)
    noise = rng.normal(0, 1, len(t))
    # high-pass simples (diff)
    hp = np.diff(noise, prepend=0)
    return hp * np.exp(-t * 110.0) * amp


def whoosh(dur=0.28, amp=0.18):
    n = int(SR * dur)
    t = np.arange(n) / SR
    rng = np.random.default_rng(13)
    noise = rng.normal(0, 0.5, n)
    k = np.ones(16) / 16.0
    sm = np.convolve(noise, k, mode="same")
    env = np.sin(np.pi * (t / dur)) ** 2
    return sm * env * amp


def boom_bum(amp=0.55):
    t = np.arange(int(SR * 0.65)) / SR
    f = 34.0 + 140.0 * np.exp(-t * 12.0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.exp(-t * 5.2) * (1.0 - np.exp(-t * 900.0))
    rng = np.random.default_rng(21)
    punch = rng.normal(0, 0.28, len(t)) * np.exp(-t * 35.0)
    return (np.sin(ph) * env + punch) * amp


def lock_clack(amp=0.24):
    t1 = pluck(1150, 0.05, amp)
    t2 = pluck(1680, 0.07, amp * 0.9)
    out = np.zeros(int(SR * 0.14))
    out[:len(t1)] += t1
    s = int(SR * 0.055)
    out[s:s + len(t2)] += t2
    return out


def reverse_whoosh(dur=0.95, amp=0.24):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = 130.0 * ((1400.0 / 130.0) ** (t / dur))
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = (t / dur) ** 2.4
    return (np.sin(ph) * 0.55 + np.sin(ph * 1.5) * 0.25) * env * amp


def win_chime(amp=0.22):
    out = np.zeros(int(SR * 0.9))
    for i, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
        p = pluck(f, 0.55, amp * 0.65)
        s = int(i * 0.075 * SR)
        out[s:s + len(p)] += p
    return out


def load_voice_mono(path):
    with wave.open(path, "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    assert sr == SR, f"Esperado 48kHz, veio {sr}"
    return arr


def format_srt_time(sec):
    ms = int(round(sec * 1000))
    return f"{ms // 3600000:02d}:{(ms % 3600000) // 60000:02d}:{(ms % 60000) // 1000:02d},{ms % 1000:03d}"


def main():
    with open(os.path.join(DATA_DIR, "word_timestamps.json"), "r", encoding="utf-8") as f:
        ts = json.load(f)
    with open(os.path.join(DATA_DIR, "voice_envelope.json"), "r", encoding="utf-8") as f:
        env_data = json.load(f)

    total_sec = ts["totalFilmSec"]
    n_samples = int(np.ceil(total_sec * SR))
    voice = np.zeros(n_samples, dtype=np.float64)
    v_raw = load_voice_mono(os.path.join(OUT_DIR, "voice.wav"))
    v_len = min(len(v_raw), n_samples)
    voice[:v_len] = v_raw[:v_len]

    # Normaliza voz para presença cristalina
    v_rms = np.sqrt(np.mean(voice[np.abs(voice) > 0.01] ** 2)) if np.any(np.abs(voice) > 0.01) else 0.1
    voice = voice * (0.20 / max(1e-5, v_rms))

    # Trilha musical groove científico 116 BPM
    music = np.zeros((2, n_samples), dtype=np.float64)
    scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25] # D minor pent / Kurzgesagt feel
    basses = [73.42, 87.31, 98.0, 82.41] # D2, F2, G2, E2

    n_beats = int(total_sec / BEAT_S)
    for b in range(n_beats):
        t0 = b * BEAT_S
        # Kick leve em 1 e 3
        if b % 2 == 0:
            add_stereo(music, t0, soft_kick(0.32))
        # Chimbal nos contratempos
        add_stereo(music, t0 + BEAT_S * 0.5, hat_tick(0.055))
        # Baixo quente a cada compasso
        if b % 4 == 0:
            bf = basses[(b // 4) % len(basses)]
            add_stereo(music, t0, bass_note(bf, BEAT_S * 2.5, 0.20))
        # Pluck tipo kalimba/marimba
        note1 = scale[(b * 3 + 1) % len(scale)]
        note2 = scale[(b * 2 + 4) % len(scale)]
        p1 = pluck(note1, 0.22, 0.11)
        p2 = pluck(note2, 0.18, 0.08)
        pan = 0.25 if b % 2 == 0 else 0.75
        add_stereo(music, t0, p1 * (1 - pan * 0.4), p1 * (0.6 + pan * 0.4))
        add_stereo(music, t0 + BEAT_S * 0.5, p2 * (0.6 + pan * 0.4), p2 * (1 - pan * 0.4))

    # Sidechain Auto-Ducking (~11 dB abaixo quando a voz fala!)
    fps = env_data["fps"]
    duck_per_frame = np.array([0.24 if fr["a"] == 1 else 0.78 for fr in env_data["frames"]], dtype=np.float64)
    # Suavização do ducking
    duck_sm = np.zeros_like(duck_per_frame)
    dv = 0.78
    for i, target in enumerate(duck_per_frame):
        alpha = 0.28 if target < dv else 0.06
        dv = dv + alpha * (target - dv)
        duck_sm[i] = dv
    sample_idx = np.clip((np.arange(n_samples) * fps / SR).astype(np.int32), 0, len(duck_sm) - 1)
    duck_curve = duck_sm[sample_idx]
    music *= duck_curve[None, :]

    # SFX cravados nas cenas e palavras-chave
    sfx = np.zeros((2, n_samples), dtype=np.float64)
    for sc in ts["scenes"]:
        sid = sc["id"]
        if sid != "hook":
            add_stereo(sfx, max(0.0, sc["start"] - 0.12), whoosh(0.26, 0.22))
        if sid == "bpe":
            for k in range(5):
                add_stereo(sfx, sc["start"] + 0.5 + k * 0.45, pluck(640 + k * 90, 0.12, 0.12))
        elif sid == "locks":
            add_stereo(sfx, sc["start"] + 1.8, lock_clack(0.26))
        elif sid == "surgery":
            add_stereo(sfx, sc["start"] + 2.4, lock_clack(0.28))
        elif sid == "backprop":
            add_stereo(sfx, sc["start"] + 1.8, reverse_whoosh(0.95, 0.26))
        elif sid == "cta":
            add_stereo(sfx, max(0.0, sc["end"] - 1.2), win_chime(0.22))

    # Busca palavra "bum" / "não" no duelo para cravar o BOOM!
    for w in ts["words"]:
        clean = w["word"].lower().strip(".,!?:;\"'")
        if clean == "bum":
            add_stereo(sfx, w["start"], boom_bum(0.55))

    # Mix final: voz mono no centro + trilha ducked + sfx
    mix = music + sfx
    mix[0] += voice
    mix[1] += voice

    # Normalização para ~-14 dB RMS + limitador soft-knee -1.0 dBFS
    mix = mix - np.mean(mix, axis=1, keepdims=True)
    rms = np.sqrt(np.mean(mix ** 2))
    target_rms = 10.0 ** (-14.0 / 20.0)
    mix *= target_rms / max(1e-8, rms)
    ceil = 10.0 ** (-1.0 / 20.0)
    peak = np.max(np.abs(mix))
    if peak > ceil:
        mix = np.tanh(mix / ceil) * ceil
    mix = np.clip(mix, -ceil, ceil)

    # Salva WAV 24-bit
    out_wav = os.path.join(OUT_DIR, "master_audio.wav")
    inter = np.empty((mix.shape[1] * 2,), dtype=np.int32)
    scale24 = (2 ** 23) - 1
    inter[0::2] = np.clip(np.round(mix[0] * scale24), -scale24, scale24).astype(np.int32)
    inter[1::2] = np.clip(np.round(mix[1] * scale24), -scale24, scale24).astype(np.int32)
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(3)
        wf.setframerate(SR)
        wf.writeframes(inter.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())

    # Exporta SRT por cenas
    srt_path = os.path.join(OUT_DIR, "prisma_viral_ptbr.srt")
    with open(srt_path, "w", encoding="utf-8") as f:
        for idx, sc in enumerate(ts["scenes"], 1):
            f.write(f"{idx}\n{format_srt_time(sc['start'])} --> {format_srt_time(sc['end'])}\n{sc['text']}\n\n")

    final_rms = 20 * np.log10(max(1e-9, np.sqrt(np.mean(mix ** 2))))
    final_peak = 20 * np.log10(max(1e-9, np.max(np.abs(mix))))
    print(f"VIRAL_MASTER_AUDIO_READY: {out_wav} ({total_sec:.2f}s) | RMS={final_rms:.2f} dB | Peak={final_peak:.2f} dBFS")
    print(f"SRT_READY: {srt_path}")


if __name__ == "__main__":
    main()
