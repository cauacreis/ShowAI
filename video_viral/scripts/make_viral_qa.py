"""
Monta contact_sheet.png e contact_sheet_safezones.png (grid 4x2 com guias Reels/TikTok)
a partir dos stills em video_viral/out/stills/.
"""

import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
VIRAL_ROOT = os.path.abspath(os.path.join(HERE, ".."))
STILLS_DIR = os.path.join(VIRAL_ROOT, "out", "stills")
OUT_DIR = os.path.join(VIRAL_ROOT, "out")

SCENES = [
    ("hook", "0. Hook"),
    ("specs", "1. Specs"),
    ("bpe", "2. BPE + PCA"),
    ("locks", "3. Cadeados"),
    ("duel", "4. Duelo NÃO"),
    ("surgery", "5. Cirurgia"),
    ("backprop", "6. Backprop"),
    ("cta", "7. Prova & CTA"),
]

def build_sheet(prefix, out_name):
    cw, ch = 360, 640
    pad = 16
    bar_h = 34
    cols, rows = 4, 2
    sheet = Image.new("RGB", (cols * cw + (cols + 1) * pad, rows * (ch + bar_h) + (rows + 1) * pad), (8, 9, 13))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/consola.ttf", 15)
    except Exception:
        font = ImageFont.load_default()

    for idx, (sid, label) in enumerate(SCENES):
        p = os.path.join(STILLS_DIR, f"{prefix}_{sid}.png")
        if not os.path.exists(p):
            print(f"MISSING: {p}")
            continue
        im = Image.open(p).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
        r = idx // cols
        c = idx % cols
        x = pad + c * (cw + pad)
        y = pad + r * (ch + bar_h + pad)
        sheet.paste(im, (x, y))
        draw.rectangle([x, y, x + cw, y + ch], outline=(52, 54, 66), width=1)
        draw.text((x + 6, y + ch + 8), label, fill=(212, 212, 216), font=font)

    out_path = os.path.join(OUT_DIR, out_name)
    sheet.save(out_path, optimize=True)
    print(f"SAVED: {out_path} ({sheet.width}x{sheet.height})")

def main():
    build_sheet("v", "contact_sheet.png")
    build_sheet("qa", "contact_sheet_safezones.png")

if __name__ == "__main__":
    main()
