"""
Gera capas virais vibrantes (9:16 e 16:9) combinando pris_shock_hero.png
com tipografia bold desenhada exclusivamente em código (zero texto gerado por IA).
"""

import os
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
VIRAL_ROOT = os.path.abspath(os.path.join(HERE, ".."))
HERO_PATH = os.path.join(VIRAL_ROOT, "assets", "generated", "pris_shock_hero.png")
OUT_DIR = os.path.join(VIRAL_ROOT, "out")

def load_font(size, bold=True):
    candidates = [
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/consolab.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def make_9x16():
    W, H = 1080, 1920
    im = Image.open(HERO_PATH).convert("RGB")
    im = ImageOps.fit(im, (W, H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.55))
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    # Vinheta escura no topo e embaixo para contraste máximo
    for y in range(620):
        a = int(215 * (1 - y / 620.0) ** 1.3)
        od.line([(0, y), (W, y)], fill=(6, 6, 10, a))
    for y in range(H - 520, H):
        t = (y - (H - 520)) / 520.0
        od.line([(0, y), (W, y)], fill=(6, 6, 10, int(230 * t ** 1.2)))
    im = Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(im)

    f_tag = load_font(42, True)
    f_big = load_font(126, True)
    f_coral = load_font(154, True)
    f_sub = load_font(44, True)

    draw.rounded_rectangle([68, 168, 430, 236], radius=16, fill=(56, 189, 248))
    draw.text((92, 178), "PRISMA · 100% LOCAL", fill=(6, 6, 8), font=load_font(28, True))

    draw.text((68, 268), "ABRI UMA IA", fill=(244, 244, 245), font=f_big, stroke_width=4, stroke_fill=(6, 6, 8))
    draw.text((68, 404), "POR DENTRO", fill=(56, 189, 248), font=f_big, stroke_width=4, stroke_fill=(6, 6, 8))

    # Badge dramático coral "NÃO" -> 99.7%
    draw.rounded_rectangle([68, 1410, 960, 1628], radius=28, fill=(24, 10, 16), outline=(251, 113, 133), width=5)
    draw.text((104, 1430), "NÃO", fill=(251, 113, 133), font=f_coral)
    draw.text((480, 1452), "→ Crítica", fill=(244, 244, 245), font=f_sub)
    draw.text((480, 1516), "99.7% REAL", fill=(251, 113, 133), font=load_font(64, True))

    out_path = os.path.join(OUT_DIR, "prisma_viral_thumb_9x16.png")
    im.save(out_path, optimize=True)
    print(f"THUMB_9x16_SAVED: {out_path}")

def make_16x9():
    W, H = 1920, 1080
    base = Image.new("RGB", (W, H), (8, 9, 13))
    im = Image.open(HERO_PATH).convert("RGB")
    hero = ImageOps.fit(im, (980, H), method=Image.Resampling.LANCZOS, centering=(0.5, 0.4))
    base.paste(hero, (940, 0))

    # Gradiente suave fundindo o lado esquerdo no preto
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for x in range(900, 1280):
        t = (x - 900) / 380.0
        od.line([(x, 0), (x, H)], fill=(8, 9, 13, int(255 * (1 - t) ** 1.2)))
    base = Image.alpha_composite(base.convert("RGBA"), ov).convert("RGB")
    draw = ImageDraw.Draw(base)

    draw.rounded_rectangle([96, 150, 500, 218], radius=14, fill=(56, 189, 248))
    draw.text((120, 162), "3.366 PARÂMETROS · LOCAL", fill=(6, 6, 8), font=load_font(26, True))

    draw.text((96, 260), "ABRI UMA IA", fill=(244, 244, 245), font=load_font(126, True))
    draw.text((96, 405), "POR DENTRO", fill=(56, 189, 248), font=load_font(126, True))

    draw.rounded_rectangle([96, 610, 880, 810], radius=24, fill=(28, 12, 18), outline=(251, 113, 133), width=5)
    draw.text((132, 636), "UM \"NÃO\"", fill=(251, 113, 133), font=load_font(78, True))
    draw.text((132, 728), "95.5% Elogio  →  99.7% Crítica", fill=(244, 244, 245), font=load_font(40, True))

    draw.text((96, 888), "PRISMA · github.com/cauacreis/ShowAI", fill=(161, 161, 170), font=load_font(34, False))

    out_path = os.path.join(OUT_DIR, "prisma_viral_thumb_16x9.png")
    base.save(out_path, optimize=True)
    print(f"THUMB_16x9_SAVED: {out_path}")

if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    make_9x16()
    make_16x9()
