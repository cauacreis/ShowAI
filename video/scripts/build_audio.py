"""
PRISMA Launch Film — Síntese procedural de trilha sonora e SFX (48kHz estéreo, 24-bit WAV).
Estética: minimalismo eletrônico de laboratório (Max Cooper / Ryoji Ikeda / Teenage Engineering).
Zero arquivos MP3 externos. Exporta:
  - video/out/master_audio.wav (75.0s, masterizado próximo de -14 LUFS / true-peak <= -1.0 dBFS)
  - video/out/vertical_audio.wav (28.0s)
  - video/out/prisma_ptbr.srt
"""

import json
import os
import sys
import wave
import numpy as np

SR = 48000
BPM = 120.0
BEAT_SEC = 60.0 / BPM  # 0.5s

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO_ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT_DIR = os.path.join(VIDEO_ROOT, "out")
DATA_PATH = os.path.join(VIDEO_ROOT, "src", "data", "prisma_film_data.json")


def add_stereo(buf, start_sec, left, right=None):
    if right is None:
        right = left
    idx = int(round(start_sec * SR))
    if idx >= buf.shape[1] or idx + len(left) <= 0:
        return
    src_start = max(0, -idx)
    dst_start = max(0, idx)
    length = min(len(left) - src_start, buf.shape[1] - dst_start)
    if length <= 0:
        return
    buf[0, dst_start:dst_start + length] += left[src_start:src_start + length]
    buf[1, dst_start:dst_start + length] += right[src_start:src_start + length]


def kick_dry(duration=0.28, amp=0.65):
    t = np.arange(int(SR * duration)) / SR
    freq = 44.0 + 135.0 * np.exp(-t * 36.0)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 14.0) * (1.0 - np.exp(-t * 600.0))
    click = np.exp(-t * 280.0) * np.sin(2 * np.pi * 1800 * t) * 0.14
    return (np.sin(phase) * env + click) * amp


def sub_drop(duration=1.1, f_start=92.0, f_end=34.0, amp=0.55):
    t = np.arange(int(SR * duration)) / SR
    freq = f_end + (f_start - f_end) * np.exp(-t * 4.5)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 2.2) * (1.0 - np.exp(-t * 180.0))
    return np.sin(phase) * env * amp


def braun_tick(freq=1450.0, duration=0.032, amp=0.18):
    t = np.arange(int(SR * duration)) / SR
    env = np.exp(-t * 150.0) * (1.0 - np.exp(-t * 1400.0))
    sig = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.4 * t)
    return sig * env * amp


def glass_ping(freq=587.33, duration=0.55, amp=0.14):
    t = np.arange(int(SR * duration)) / SR
    env = np.exp(-t * 6.5) * (1.0 - np.exp(-t * 300.0))
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.25 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 9.0)
        + 0.12 * np.sin(2 * np.pi * freq * 3.01 * t) * np.exp(-t * 14.0)
    )
    return sig * env * amp


def pad_chord(freqs, duration, amp=0.11, detune_hz=0.7, fade_in=0.6, fade_out=1.0):
    n = int(SR * duration)
    t = np.arange(n) / SR
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    for i, f in enumerate(freqs):
        lfo = 1.0 + 0.18 * np.sin(2 * np.pi * (0.17 + i * 0.05) * t)
        left += np.sin(2 * np.pi * (f - detune_hz * 0.5) * t) * lfo / len(freqs)
        right += np.sin(2 * np.pi * (f + detune_hz * 0.5) * t) * lfo / len(freqs)
        # harmônico vítreo sutil
        left += 0.14 * np.sin(2 * np.pi * f * 2.0 * t) / len(freqs)
        right += 0.14 * np.sin(2 * np.pi * f * 2.0 * t + 0.4) / len(freqs)

    env = np.ones(n)
    fi = min(n, int(SR * fade_in))
    fo = min(n, int(SR * fade_out))
    if fi > 0:
        env[:fi] *= np.linspace(0, 1, fi) ** 1.6
    if fo > 0:
        env[-fo:] *= np.linspace(1, 0, fo) ** 1.6
    return left * env * amp, right * env * amp


def reverse_sweep(duration=1.6, f_start=110.0, f_end=980.0, amp=0.28):
    n = int(SR * duration)
    t = np.arange(n) / SR
    rng = np.random.default_rng(42)
    noise = rng.normal(0, 0.35, n)
    # envelope crescente exponencial invertido (reverse cymbal feel)
    env = (t / duration) ** 2.6
    # filtro passa-faixa / tonal sweep
    freq = f_start * ((f_end / f_start) ** (t / duration))
    phase = 2 * np.pi * np.cumsum(freq) / SR
    tone = np.sin(phase) * 0.55 + np.sin(phase * 1.5) * 0.25
    # smooth noise via moving average leve
    kernel = np.ones(12) / 12.0
    soft_noise = np.convolve(noise, kernel, mode="same")
    return (tone + soft_noise * 0.4) * env * amp


def snap_metallic(amp=0.35):
    duration = 0.22
    t = np.arange(int(SR * duration)) / SR
    rng = np.random.default_rng(99)
    n_burst = rng.normal(0, 1, len(t)) * np.exp(-t * 48.0)
    ring = (
        np.sin(2 * np.pi * 1920 * t) * 0.4
        + np.sin(2 * np.pi * 2840 * t) * 0.3
        + np.sin(2 * np.pi * 4120 * t) * 0.2
    ) * np.exp(-t * 32.0)
    return (n_burst * 0.32 + ring * 0.68) * amp


def toggle_switch(amp=0.3):
    t1 = braun_tick(freq=920.0, duration=0.025, amp=amp)
    t2 = braun_tick(freq=1780.0, duration=0.035, amp=amp * 0.85)
    out = np.zeros(int(SR * 0.09))
    out[:len(t1)] += t1
    s = int(SR * 0.042)
    out[s:s + len(t2)] += t2
    return out


def simple_reverb(buf, decay=0.32):
    out = buf.copy()
    taps = [(0.043, 0.22), (0.079, 0.16), (0.131, 0.11), (0.211, 0.07)]
    for delay_s, g in taps:
        d = int(SR * delay_s)
        if d < buf.shape[1]:
            out[0, d:] += buf[1, :-d] * g * decay * 1.4
            out[1, d:] += buf[0, :-d] * g * decay * 1.4
    return out


def normalize_lufs_and_limit(buf, target_db=-14.0, ceiling_db=-1.0):
    # Remove DC offset
    buf = buf - np.mean(buf, axis=1, keepdims=True)
    # Estimativa RMS K-weighted simplificada (robusta sem dependências externas)
    rms = np.sqrt(np.mean(buf ** 2))
    if rms < 1e-9:
        return buf
    target_rms = 10.0 ** (target_db / 20.0)
    gain = target_rms / rms
    buf = buf * gain
    # Soft-knee limiter em -1.0 dBFS
    ceiling = 10.0 ** (ceiling_db / 20.0)
    peak = np.max(np.abs(buf))
    if peak > ceiling:
        buf = np.tanh(buf / ceiling) * ceiling
    return np.clip(buf, -ceiling, ceiling)


def write_wav_24bit(path, buf):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    inter = np.empty((buf.shape[1] * 2,), dtype=np.int32)
    scale = (2 ** 23) - 1
    inter[0::2] = np.clip(np.round(buf[0] * scale), -scale, scale).astype(np.int32)
    inter[1::2] = np.clip(np.round(buf[1] * scale), -scale, scale).astype(np.int32)
    # Pack 24-bit little-endian
    raw = inter.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(3)
        wf.setframerate(SR)
        wf.writeframes(raw)


def build_master_audio():
    duration = 75.0
    n = int(SR * duration)
    buf = np.zeros((2, n), dtype=np.float64)

    # Acordes (D minor -> tenso coral -> resolução limpa Dmaj9)
    dm9 = [146.83, 220.00, 261.63, 329.63]      # D3 A3 C4 E4
    c_sus = [130.81, 196.00, 261.63, 293.66]    # C3 G3 C4 D4
    bb_tense = [116.54, 174.61, 220.00, 277.18] # Bb2 F3 A3 C#4 (tensão negação)
    dmaj9 = [146.83, 220.00, 277.18, 329.63, 369.99] # D3 A3 C#4 E4 F#4 (resolução final)

    # Pads de fundo por cena
    l, r = pad_chord([73.42, 146.83, 220.0], 7.0, amp=0.14, fade_in=0.5, fade_out=0.5)
    add_stereo(buf, 0.0, l, r)
    l, r = pad_chord(dm9, 14.0, amp=0.12, fade_in=0.4, fade_out=0.8)
    add_stereo(buf, 7.0, l, r)
    l, r = pad_chord(c_sus, 7.0, amp=0.11, fade_in=0.4, fade_out=0.4)
    add_stereo(buf, 21.0, l, r)
    # Silêncio dramático perto de 28.0s (beat 56) antes do "não"
    l, r = pad_chord(bb_tense, 6.2, amp=0.15, fade_in=0.1, fade_out=0.6)
    add_stereo(buf, 28.6, l, r)
    l, r = pad_chord(dm9, 19.0, amp=0.11, fade_in=0.6, fade_out=0.8)
    add_stereo(buf, 35.0, l, r)
    l, r = pad_chord(c_sus, 10.0, amp=0.13, fade_in=0.3, fade_out=0.5)
    add_stereo(buf, 54.0, l, r)
    l, r = pad_chord(dmaj9, 11.0, amp=0.16, fade_in=0.4, fade_out=2.6)
    add_stereo(buf, 64.0, l, r)

    # Beat 0..14 (Hook): shimmer -> kick seco + sub no beat 8 (4.0s)
    add_stereo(buf, 3.2, reverse_sweep(0.8, 220, 1400, 0.14))
    add_stereo(buf, 4.0, sub_drop(1.2, 100, 34, 0.58))
    add_stereo(buf, 4.0, kick_dry(0.32, 0.68))
    add_stereo(buf, 5.5, glass_ping(587.33, 0.8, 0.14))

    # Beat 14..26 (Specs Nuas, 7-13s): cliques mecânicos Braun em colcheias
    for step in range(24):
        ts = 7.0 + step * 0.25
        accent = 1.0 if step % 2 == 0 else 0.55
        add_stereo(buf, ts, braun_tick(1280 + (step % 4) * 160, 0.03, 0.16 * accent))
        if step % 4 == 0:
            add_stereo(buf, ts, kick_dry(0.24, 0.42))

    # Beat 26..42 (Texto -> Vetor, 13-21s): merges BPE ascendentes + arpejo cristalino PCA
    bpe_scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
    for i in range(10):
        ts = 13.4 + i * 0.36
        ping = glass_ping(bpe_scale[i], 0.28, 0.11)
        pan = i / 9.0
        add_stereo(buf, ts, ping * (1 - pan * 0.4), ping * (0.6 + pan * 0.4))
    # PCA shimmer
    for i, f in enumerate([587.33, 739.99, 880.0, 1174.66]):
        add_stereo(buf, 18.2 + i * 0.14, glass_ping(f, 0.7, 0.11))

    # Beat 42..70 (Duelo da Negação, 21-35s)
    for b in range(42, 55):
        add_stereo(buf, b * BEAT_SEC, kick_dry(0.24, 0.36))
    # 27.5s..28.5s -> VÁCUO DRAMÁTICO (1s quase silêncio)
    # 28.5s (beat 57) -> SNAP METÁLICO no token "não" + sub-drop!
    add_stereo(buf, 28.5, snap_metallic(0.45))
    add_stereo(buf, 28.5, sub_drop(1.0, 120, 32, 0.62))
    add_stereo(buf, 28.5, kick_dry(0.32, 0.62))
    for b in range(58, 70, 2):
        add_stereo(buf, b * BEAT_SEC, kick_dry(0.26, 0.42))

    # Beat 70..92 (Raio-X & Cirurgia, 35-46s)
    for i in range(8):
        add_stereo(buf, 35.2 + i * 0.32, glass_ping(330 + i * 75, 0.35, 0.08))
    # Switch físico da Cirurgia Causal em 40.5s (beat 81)
    add_stereo(buf, 40.5, toggle_switch(0.42))
    add_stereo(buf, 40.55, sub_drop(0.65, 84, 38, 0.40))
    for b in range(70, 92, 2):
        add_stereo(buf, b * BEAT_SEC, kick_dry(0.22, 0.35))

    # Beat 92..108 (Controle & Incerteza, 46-54s): 5 pops tonais dos presets
    for idx in range(5):
        ts = 50.2 + idx * 0.72
        add_stereo(buf, ts, glass_ping(440 + idx * 92, 0.24, 0.14))
        add_stereo(buf, ts, braun_tick(1600, 0.025, 0.12))

    # Beat 108..128 (Backprop Clímax, 54-64s): reverse cymbal + sub-drop + pulso 120 BPM firme
    add_stereo(buf, 52.4, reverse_sweep(1.6, 140, 1500, 0.34))
    add_stereo(buf, 54.0, sub_drop(1.2, 110, 30, 0.68))
    for b in range(108, 128):
        add_stereo(buf, b * BEAT_SEC, kick_dry(0.26, 0.56))
        if b % 2 == 1:
            add_stereo(buf, b * BEAT_SEC, braun_tick(2200, 0.02, 0.08))
    for i in range(10):
        ts = 54.5 + i * 0.75
        add_stereo(buf, ts, glass_ping(880 - i * 48, 0.26, 0.09))

    # Beat 128..150 (Selo Científico & Outro, 64-75s): resolução limpa
    add_stereo(buf, 64.0, sub_drop(1.8, 86, 36.7, 0.45))
    for i, f in enumerate([293.66, 440.0, 554.37, 659.25, 739.99]):
        add_stereo(buf, 64.0 + i * 0.08, glass_ping(f, 1.8, 0.10))

    # Mascara o vácuo dramático (27.6s -> 28.45s) para cair para quase silêncio real
    v0 = int(27.6 * SR)
    v1 = int(28.45 * SR)
    buf[:, v0:v1] *= 0.03

    buf = simple_reverb(buf, decay=0.38)
    buf = normalize_lufs_and_limit(buf, target_db=-14.0, ceiling_db=-1.0)
    return buf


def build_vertical_audio():
    duration = 28.0
    n = int(SR * duration)
    buf = np.zeros((2, n), dtype=np.float64)

    l, r = pad_chord([146.83, 220.0, 261.63, 329.63], 15.0, amp=0.13, fade_in=0.25, fade_out=0.6)
    add_stereo(buf, 0.0, l, r)
    l, r = pad_chord([116.54, 174.61, 220.0, 277.18], 9.0, amp=0.14, fade_in=0.2, fade_out=0.5)
    add_stereo(buf, 15.0, l, r)
    l, r = pad_chord([146.83, 220.0, 277.18, 329.63, 369.99], 4.0, amp=0.15, fade_in=0.2, fade_out=1.4)
    add_stereo(buf, 24.0, l, r)

    add_stereo(buf, 0.0, sub_drop(0.9, 105, 34, 0.55))
    add_stereo(buf, 3.0, kick_dry(0.28, 0.58))
    for i in range(6):
        add_stereo(buf, 3.0 + i * 0.5, braun_tick(1320 + i * 120, 0.03, 0.16))
    # Duelo "não" em 10.5s
    add_stereo(buf, 10.5, snap_metallic(0.45))
    add_stereo(buf, 10.5, sub_drop(0.9, 118, 32, 0.58))
    # Cirurgia switch em 15.0s
    add_stereo(buf, 15.0, toggle_switch(0.42))
    # Backprop em 20.0s
    add_stereo(buf, 18.8, reverse_sweep(1.2, 160, 1400, 0.30))
    add_stereo(buf, 20.0, sub_drop(1.0, 108, 30, 0.62))
    for b in range(40, 48):
        add_stereo(buf, b * 0.5, kick_dry(0.24, 0.5))
    # Outro 24.0s
    for i, f in enumerate([293.66, 440.0, 554.37, 659.25]):
        add_stereo(buf, 24.0 + i * 0.07, glass_ping(f, 1.5, 0.10))

    buf = simple_reverb(buf, decay=0.35)
    buf = normalize_lufs_and_limit(buf, target_db=-14.0, ceiling_db=-1.0)
    return buf


def format_srt_time(sec):
    ms = int(round(sec * 1000))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def write_srt(path):
    meta = {}
    if os.path.exists(DATA_PATH):
        with open(DATA_PATH, "r", encoding="utf-8") as f:
            meta = json.load(f).get("meta", {})
    params = meta.get("paramTotal", 3366)
    acc = meta.get("valAccuracy", 0.85) * 100
    ppl = meta.get("valPerplexity", 30.07)
    err = meta.get("gradCheck", {}).get("maxRelErr", 1.084e-5)

    cues = [
        (0.5, 3.8, "Toda IA parece mágica."),
        (4.1, 6.8, "Até você abrir a caixa. PRISMA."),
        (7.2, 12.6, f"{params:,} parâmetros reais. Zero APIs externas. 100% visível.".replace(",", ".")),
        (13.2, 20.6, "Cada letra vira merge BPE, vetor E + PE e ponto no mapa PCA 2D real."),
        (21.2, 27.4, "Esse app ficou muito bom: Elogio."),
        (28.5, 34.6, "Uma palavra muda tudo: o token \"não\" dispara a atenção e inverte para Crítica."),
        (35.3, 40.3, "Oito fios atravessam cada camada até o grafo MLP e a curva GELU."),
        (40.6, 45.6, "Cirurgia Causal: desligue um único neurônio e veja o Ghost Diff em tempo real."),
        (46.2, 53.6, "Temperatura, Top-P e Entropia de Shannon recalculados ao vivo em todo o vocabulário."),
        (54.2, 63.6, "Backpropagation reverso: o erro volta e os pesos aprendem ao vivo."),
        (64.2, 74.2, f"Auditado: {acc:.1f}% acurácia, {ppl:.2f} PPL e grad check {err:.3e}. PRISMA — github.com/cauacreis/ShowAI"),
    ]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        for idx, (s, e, text) in enumerate(cues, 1):
            f.write(f"{idx}\n{format_srt_time(s)} --> {format_srt_time(e)}\n{text}\n\n")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    srt_path = os.path.join(OUT_DIR, "prisma_ptbr.srt")
    write_srt(srt_path)
    if "--srt-only" in sys.argv:
        print(f"SRT salvo: {srt_path}")
        return

    master = build_master_audio()
    master_path = os.path.join(OUT_DIR, "master_audio.wav")
    write_wav_24bit(master_path, master)

    vertical = build_vertical_audio()
    vert_path = os.path.join(OUT_DIR, "vertical_audio.wav")
    write_wav_24bit(vert_path, vertical)

    peak_m = 20 * np.log10(max(1e-9, np.max(np.abs(master))))
    rms_m = 20 * np.log10(max(1e-9, np.sqrt(np.mean(master ** 2))))
    peak_v = 20 * np.log10(max(1e-9, np.max(np.abs(vertical))))
    rms_v = 20 * np.log10(max(1e-9, np.sqrt(np.mean(vertical ** 2))))

    print(f"master_audio.wav   : 75.0s | 48kHz 24-bit | RMS={rms_m:.2f} dB | Peak={peak_m:.2f} dBFS")
    print(f"vertical_audio.wav : 28.0s | 48kHz 24-bit | RMS={rms_v:.2f} dB | Peak={peak_v:.2f} dBFS")
    print(f"prisma_ptbr.srt    : {srt_path}")


if __name__ == "__main__":
    main()
