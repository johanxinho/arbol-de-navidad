#!/usr/bin/env python3
"""Genera og-image.png (1200x630): la tarjeta de presentación para redes sociales."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math, random

W, H = 2400, 1260  # supersample 2x
S = 2

sky_top = (7, 13, 31)
sky_mid = (22, 38, 79)
sky_bot = (11, 21, 48)

img = Image.new('RGB', (W, H), sky_top)
d = ImageDraw.Draw(img)

# ── Cielo degradado ──
for y in range(H):
    t = y / H
    if t < 0.5:
        k = t / 0.5
        c = tuple(int(a + (b - a) * k) for a, b in zip(sky_top, sky_mid))
    else:
        k = (t - 0.5) / 0.5
        c = tuple(int(a + (b - a) * k) for a, b in zip(sky_mid, sky_bot))
    d.line([(0, y), (W, y)], fill=c)

# Resplandores suaves
glow = Image.new('RGB', (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([W*0.55, -H*0.3, W*1.15, H*0.5], fill=(60, 40, 110))
gd.ellipse([-W*0.2, H*0.05, W*0.35, H*0.75], fill=(20, 70, 90))
glow = glow.filter(ImageFilter.GaussianBlur(180))
img = Image.blend(img, Image.blend(img, glow, 0.0).composite if False else img, 0.0)
# mezcla aditiva simple
from PIL import ImageChops
img = ImageChops.add(img, glow.point(lambda p: int(p * 0.9)))
d = ImageDraw.Draw(img)

# ── Estrellas ──
random.seed(42)
for _ in range(220):
    x, y = random.randint(0, W - 1), random.randint(0, int(H * 0.85))
    r = random.choice([1, 1, 2, 2, 3])
    col = random.choice([(255, 255, 255), (255, 255, 255), (255, 233, 163), (188, 216, 255)])
    a = random.randint(70, 220)
    d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(min(255, int(c * a / 255) + int(c * 0.2)) for c in col) if False else col)

# ── Luna (a la izquierda, para no chocar con el título) ──
moon_c = (W * 0.075, H * 0.18)
halo = Image.new('RGB', (W, H), (0, 0, 0))
hd = ImageDraw.Draw(halo)
hd.ellipse([moon_c[0] - 200, moon_c[1] - 200, moon_c[0] + 200, moon_c[1] + 200], fill=(70, 62, 40))
halo = halo.filter(ImageFilter.GaussianBlur(120))
img = ImageChops.add(img, halo)
d = ImageDraw.Draw(img)
mr = 78
d.ellipse([moon_c[0] - mr, moon_c[1] - mr, moon_c[0] + mr, moon_c[1] + mr], fill=(255, 253, 242))
d.ellipse([moon_c[0] - mr * 0.55, moon_c[1] - mr * 0.55, moon_c[0] + mr * 0.1, moon_c[1] + mr * 0.1], fill=(242, 232, 201))

# ── Nieve en el suelo ──
snow_layer = Image.new('RGB', (W, H), (0, 0, 0))
sd = ImageDraw.Draw(snow_layer)
sd.ellipse([W * 0.05, H * 0.82, W * 0.95, H * 1.25], fill=(52, 60, 82))
snow_layer = snow_layer.filter(ImageFilter.GaussianBlur(30))
img = ImageChops.add(img, snow_layer)
d = ImageDraw.Draw(img)

# ── Árbol ──
cx, base_y, top_y = 700, 1120, 190
half_max = 430

def frond(apex_y, base_y_, half_w, drop=46, scallops=5):
    """Polígono de una rama con borde inferior ondulado."""
    pts = [(cx, apex_y), (cx - half_w, base_y_)]
    step = (2 * half_w) / scallops
    for i in range(scallops):
        x0 = cx - half_w + i * step
        xm = x0 + step / 2
        pts.append((xm, base_y_ + drop))
        pts.append((x0 + step, base_y_ - 14))
    return [(cx, apex_y), (cx + half_w, base_y_)] + [(cx - half_w, base_y_)]  # placeholder

def frond_pts(apex_y, base_y_, half_w, drop=42, scallops=5):
    pts = [(cx, apex_y)]
    left, right = cx - half_w, cx + half_w
    step = (right - left) / scallops
    # borde inferior de izquierda a derecha con festones
    pts.append((left, base_y_))
    for i in range(scallops):
        x0 = left + i * step
        pts.append(((x0 + x0 + step) / 2, base_y_ + drop))
        pts.append((x0 + step, base_y_ - 10))
    pts.append((right, base_y_))
    return pts

layers = [
    (top_y + 10, 470, 150),
    (top_y + 120, 640, 235),
    (top_y + 235, 820, 320),
    (top_y + 355, 1000, 385),
    (top_y + 480, 1150, 440),
]
for apex, base, hw in layers:
    d.polygon(frond_pts(apex, base, hw), fill=(29, 91, 56))
    # brillo del borde superior
    d.line([ (cx, apex), (cx - hw, base) ], fill=(47, 125, 79), width=6)
    d.line([ (cx, apex), (cx + hw, base) ], fill=(47, 125, 79), width=6)

# Guirnaldas de luces
garlands = [(480, 560, 120), (640, 700, 190), (790, 860, 250), (960, 1030, 300)]
for gy0, gy1, hw in garlands:
    n = 16
    for i in range(n):
        t = i / (n - 1)
        x = cx - hw + 2 * hw * t
        y = gy0 + (gy1 - gy0) * math.sin(t * math.pi) + 26 * math.sin(t * math.pi * 3)
        r = 7
        col = (255, 233, 140) if i % 2 == 0 else (255, 190, 120)
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)

# Bolas de colores
balls = [(cx - 90, 500, 30, (255, 107, 125)), (cx + 95, 545, 28, (126, 200, 255)),
         (cx - 160, 690, 32, (255, 210, 74)), (cx + 170, 715, 30, (166, 140, 255)),
         (cx - 250, 900, 34, (143, 240, 181)), (cx + 250, 930, 34, (255, 157, 107)),
         (cx - 60, 940, 30, (126, 200, 255)), (cx + 70, 970, 30, (255, 107, 125))]
for bx, by, br, col in balls:
    d.ellipse([bx - br, by - br, bx + br, by + br], fill=col)
    d.ellipse([bx - br * 0.45, by - br * 0.6, bx - br * 0.05, by - br * 0.05], fill=(255, 255, 255, 120))
    d.rectangle([bx - 8, by - br - 12, bx + 8, by - br + 2], fill=(244, 201, 93))

# Estrella punta con halo
star_c = (cx, top_y - 55)
halo2 = Image.new('RGB', (W, H), (0, 0, 0))
h2 = ImageDraw.Draw(halo2)
h2.ellipse([star_c[0] - 160, star_c[1] - 160, star_c[0] + 160, star_c[1] + 160], fill=(120, 100, 40))
halo2 = halo2.filter(ImageFilter.GaussianBlur(90))
img = ImageChops.add(img, halo2)
d = ImageDraw.Draw(img)

def star_points(scx, scy, R, r):
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = R if i % 2 == 0 else r
        pts.append((scx + rad * math.cos(ang), scy + rad * math.sin(ang)))
    return pts

d.polygon(star_points(star_c[0], star_c[1], 95, 38), fill=(255, 233, 163), outline=(179, 119, 31))

# Regalos
def gift(x, y, w, h, box, ribbon=(244, 201, 93)):
    d.rectangle([x, y, x + w, y + h], fill=box)
    d.rectangle([x + w / 2 - 7, y, x + w / 2 + 7, y + h], fill=ribbon)
    d.rectangle([x - 8, y - 16, x + w + 8, y], fill=tuple(max(0, c - 40) for c in box))
    d.rectangle([x + w / 2 - 7, y - 16, x + w / 2 + 7, y], fill=ribbon)

gift(cx - 330, 1085, 150, 95, (214, 69, 80))
gift(cx + 190, 1095, 130, 85, (47, 111, 179))
gift(cx - 60, 1105, 115, 75, (47, 125, 79), ribbon=(244, 241, 232))

# ── Textos ──
f_pre = ImageFont.truetype('/tmp/ogfonts/Quicksand.ttf', 36)
f_pre.set_variation_by_axes([700])
f_title = ImageFont.truetype('/tmp/ogfonts/Christmas-Bold.ttf', 190)
f_sub = ImageFont.truetype('/tmp/ogfonts/Quicksand.ttf', 52)
f_sub.set_variation_by_axes([500])
f_url = ImageFont.truetype('/tmp/ogfonts/Quicksand.ttf', 40)
f_url.set_variation_by_axes([600])

tx = 1310  # columna de texto

def center_text(y, text, font, fill, anchor_x=None, letter_sp=0):
    if letter_sp:
        total = 0
        widths = []
        for ch in text:
            wch = d.textlength(ch, font=font)
            widths.append(wch)
            total += wch + letter_sp
        x0 = (anchor_x if anchor_x is not None else tx + 440) - total / 2
        x = x0
        for ch, wch in zip(text, widths):
            d.text((x, y), ch, font=font, fill=fill)
            x += wch + letter_sp
    else:
        d.text((anchor_x if anchor_x is not None else tx + 440, y), text, font=font, fill=fill, anchor='ma')

center_text(120, 'UN REGALO HECHO DE DESEOS · 25 DE DICIEMBRE', f_pre, (255, 233, 163), letter_sp=3)

# Título con sombra suave
title1, title2 = 'El árbol', 'de Navidad'
d.text((tx + 444 + 6, 224 + 8), title1, font=f_title, fill=(60, 45, 10), anchor='ma')
d.text((tx + 444, 224), title1, font=f_title, fill=(255, 217, 138), anchor='ma')
d.text((tx + 444 + 6, 434 + 8), title2, font=f_title, fill=(60, 45, 10), anchor='ma')
d.text((tx + 444, 434), title2, font=f_title, fill=(255, 217, 138), anchor='ma')

center_text(690, 'Decora el árbol y cuelga un', f_sub, (244, 241, 232))
center_text(760, 'mensaje lindo este 25 de diciembre', f_sub, (244, 241, 232))

# puntitos decorativos
for i, col in enumerate([(255, 107, 125), (255, 210, 74), (126, 200, 255), (143, 240, 181), (166, 140, 255)]):
    bx = tx + 440 - 120 + i * 60
    d.ellipse([bx - 12, 880 - 12, bx + 12, 880 + 12], fill=col)

center_text(1010, 'johanxinho.github.io/arbol-de-navidad', f_url, (188, 200, 230))

# ── Nieve flotante ──
random.seed(7)
for _ in range(160):
    x, y = random.randint(0, W - 1), random.randint(0, H - 1)
    r = random.choice([2, 3, 4, 5])
    d.ellipse([x - r, y - r, x + r, y + r], fill=(235, 240, 250))

# ── Exportar ──
img = img.resize((1200, 630), Image.LANCZOS)
img.save('/home/ubuntu/arbol-de-navidad/og-image.png', optimize=True)
print('og-image.png generada')
