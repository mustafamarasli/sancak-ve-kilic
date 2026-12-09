"""Kenney colormap dokularını tarihî paletle yeniden boyar (CC0; kaynak paket değişmez).

Kullanım: python3 tools/recolor.py  (public/models/*/Textures/colormap.png üzerine yazar;
özgün doku yoksa önce colormap.orig.png olarak saklar ve hep onu okur).
"""
import colorsys
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'models'


def town(h, s, v):
    deg = h * 360
    if 140 <= deg < 200 and s > 0.25:          # turkuaz çatı -> kiremit
        return 12 / 360, 0.58, v * 0.82
    if 200 <= deg < 285 and s > 0.12:          # mavi/mor taş -> açık kum taşı
        return 35 / 360, 0.14, min(1, v * 0.95)
    if (deg < 8 or deg >= 340) and s > 0.55:   # parlak kırmızı çatı -> koyu kiremit
        return 6 / 360, s * 0.72, v * 0.8
    return h, s, v


def castle(h, s, v):
    deg = h * 360
    if 200 <= deg < 285 and s > 0.15:          # mavi çatı -> arduvaz
        return 215 / 360, 0.18, v * 0.62
    if 10 <= deg < 45 and s > 0.2 and v > 0.55:  # turuncu duvar -> kum taşı
        return 36 / 360, s * 0.35, min(1, v * 0.96)
    return h, s, v


def recolor(kit: str, rule) -> None:
    path = ROOT / kit / 'Textures' / 'colormap.png'
    original = path.with_name('colormap.orig.png')
    if not original.exists():
        shutil.copy2(path, original)
    image = Image.open(original).convert('RGBA')
    pixels = image.load()
    for y in range(image.height):
        for x in range(image.width):
            r, g, b, a = pixels[x, y]
            h, s, v = rule(*colorsys.rgb_to_hsv(r / 255, g / 255, b / 255))
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            pixels[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)
    image.save(path)


if __name__ == '__main__':
    recolor('town-kit', town)
    recolor('castle-kit', castle)
