"""Draws the app icons from the logo's t. Needs Pillow: python3 scripts/gen_icons.py"""
import os

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
GROUND = "#ffb41f"
MARK = "#c22e00"


def curve(a, b, c, steps=40):
    return [
        tuple((1 - t) ** 2 * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k] for k in (0, 1))
        for t in (i / steps for i in range(1, steps + 1))
    ]


T = [(20, 10), (28, 10), (28, 20), (37, 20), (37, 27), (28, 27), (28, 34)]
T += curve((28, 34), (28, 38), (36, 36)) + [(36, 43)]
T += curve((36, 43), (20, 47), (20, 34)) + [(20, 27), (13, 27), (13, 20), (20, 20)]


def icon(size, name, maskable=False):
    big = size * 4
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Maskable icons fill the square and keep the t inside the safe middle.
    d.rounded_rectangle([0, 0, big, big], radius=0 if maskable else big * 13 / 48, fill=GROUND)
    k = big / 48 * (0.8 if maskable else 1)
    shift = (big - 48 * k) / 2
    d.polygon([(x * k + shift, y * k + shift) for x, y in T], fill=MARK)
    img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name))


icon(192, "icon-192.png")
icon(512, "icon-512.png")
icon(512, "icon-maskable-512.png", maskable=True)
