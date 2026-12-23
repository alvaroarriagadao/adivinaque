"""Dibuja un cartel con un nombre en grande, para lo que el generador de imágenes no puede hacer."""
import hashlib
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

LADO = 1024
TINTA = (15, 42, 48)
FUENTE = Path(__file__).resolve().parents[2] / "assets/fonts/LuckiestGuy-Regular.ttf"
EMOJI = "/System/Library/Fonts/Apple Color Emoji.ttc"
# Fondo, rayos y letras
COLORES = [((229, 50, 45), (240, 92, 78), (255, 255, 255)), ((255, 201, 40), (255, 219, 110), (229, 50, 45)),
           ((24, 128, 211), (62, 156, 230), (255, 214, 60)), ((21, 153, 126), (54, 178, 152), (255, 255, 255)),
           ((139, 69, 211), (163, 102, 227), (255, 214, 60)), ((26, 26, 38), (48, 48, 66), (255, 96, 160)),
           ((240, 98, 160), (247, 138, 187), (255, 255, 255)), ((245, 130, 32), (250, 160, 80), (255, 255, 255))]


def hacer_cartel(nombre, emoji=""):
    fondo, rayos, letras = COLORES[int(hashlib.md5(nombre.encode()).hexdigest(), 16) % len(COLORES)]
    im = Image.new("RGB", (LADO, LADO), fondo)
    d = ImageDraw.Draw(im)
    for i in range(12):
        a, b = math.tau * i / 12, math.tau * (i + 0.5) / 12
        d.polygon([(512, 512), (512 + 900 * math.cos(a), 512 + 900 * math.sin(a)),
                   (512 + 900 * math.cos(b), 512 + 900 * math.sin(b))], fill=rayos)
    lineas = nombre.upper().split()
    alto = 560 if emoji else 860
    tamano = 330
    while tamano > 40:
        f = ImageFont.truetype(str(FUENTE), tamano)
        if max(f.getlength(l) for l in lineas) <= 880 and tamano * 1.02 * len(lineas) <= alto:
            break
        tamano -= 4
    bloque = tamano * 1.02 * len(lineas)
    y = (LADO - bloque - (300 if emoji else 0)) / 2 + (300 if emoji else 0) + tamano * 0.55
    if emoji:
        dibujo = Image.new("RGBA", (220, 220))
        ImageDraw.Draw(dibujo).text((110, 110), emoji, font=ImageFont.truetype(EMOJI, 160), embedded_color=True, anchor="mm")
        dibujo = dibujo.crop(dibujo.getbbox())
        k = 260 / max(dibujo.size)
        dibujo = dibujo.resize((round(dibujo.width * k), round(dibujo.height * k)), Image.LANCZOS)
        im.paste(dibujo, ((LADO - dibujo.width) // 2, round((LADO - bloque - 300) / 2)), dibujo)
    for i, l in enumerate(lineas):
        p = (512, y + i * tamano * 1.02)
        d.text((p[0], p[1] + tamano * 0.06), l, font=f, fill=TINTA, anchor="mm", stroke_width=14, stroke_fill=TINTA)
        d.text(p, l, font=f, fill=letras, anchor="mm", stroke_width=10, stroke_fill=TINTA)
    return im.resize((512, 512), Image.LANCZOS)
