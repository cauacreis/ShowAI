"""
Monta contact_sheet.png (grid 4x2 com timestamps) a partir dos stills em video/out/stills/
e salva video/out/prisma_poster.png (1920x1080) a partir da cena de abertura.
"""

import os
import shutil
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO_ROOT = os.path.abspath(os.path.join(HERE, ".."))
STILLS_DIR = os.path.join(VIDEO_ROOT, "out", "stills")
OUT_SHEET = os.path.join(VIDEO_ROOT, "out", "contact_sheet.png")
OUT_POSTER = os.path.join(VIDEO_ROOT, "out", "prisma_poster.png")

CELLS = [
    ("s0_hook.png", "00:05.3  |  0. Hook & Lockup PRISMA"),
    ("s1_specs.png", "00:10.3  |  1. Specs Nuas (3.366 params)"),
    ("s2_embed.png", "00:18.7  |  2. BPE -> E+PE -> PCA 2D"),
    ("s3_duel.png", "00:31.3  |  3. Duelo da Negação"),
    ("s4_xray.png", "00:42.7  |  4. MLP + Cirurgia Ghost Diff"),
    ("s5_control.png", "00:49.3  |  5. Temperatura, Top-P & Entropia"),
    ("s6_backprop.png", "00:58.7  |  6. Backprop Reverso"),
    ("s7_outro.png", "01:11.3  |  7. Selo & Outro"),
]

def main():
    cw, ch = 640, 360
    pad = 16
    bar_h = 34
    cols, rows = 4, 2
    sheet_w = cols * cw + (cols + 1) * pad
    sheet_h = rows * (ch + bar_h) + (rows + 1) * pad
    sheet = Image.new("RGB", (sheet_w, sheet_h), (6, 6, 8))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 15)
    except Exception:
        font = ImageFont.load_default()

    for idx, (fname, caption) in enumerate(CELLS):
        p = os.path.join(STILLS_DIR, fname)
        if not os.path.exists(p):
            print(f"MISSING: {p}")
            continue
        im = Image.open(p).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
        r = idx // cols
        c = idx % cols
        x = pad + c * (cw + pad)
        y = pad + r * (ch + bar_h + pad)
        sheet.paste(im, (x, y))
        draw.rectangle([x, y, x + cw, y + ch], outline=(48, 48, 58), width=1)
        draw.text((x + 6, y + ch + 8), caption, fill=(212, 212, 216), font=font)

    sheet.save(OUT_SHEET, optimize=True)
    print(f"CONTACT_SHEET_SAVED: {OUT_SHEET} ({sheet.width}x{sheet.height})")

    poster_src = os.path.join(STILLS_DIR, "s0_hook.png")
    if os.path.exists(poster_src):
        shutil.copy2(poster_src, OUT_POSTER)
        print(f"POSTER_SAVED: {OUT_POSTER}")

if __name__ == "__main__":
    main()
