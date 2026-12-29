"""Cuts the logo for the site out of brand/original/logo-official.jpg.

The picture has the name under the circle. The site shows the name as text, so only the circle is
used, with nothing around it. To change the logo, replace the picture, check CENTRE and RADIUS, and run:

    pip install pillow
    python3 tools/cut_logo.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "assets"
CENTRE, RADIUS = (800.5, 609), 559  # of the ring, in pixels of the picture
SPADE = (600, 392, 1000, 822)  # the spade in the middle, with a little space around it
BLACK = (13, 11, 12)

picture = Image.open(ROOT / "brand/original/logo-official.jpg").convert("RGB")

# Everything outside the ring becomes see-through. Drawn four times larger, so the edge is smooth.
mask = Image.new("L", (picture.width * 4, picture.height * 4))
x, y = CENTRE
ImageDraw.Draw(mask).ellipse([(v + 0.5) * 4 for v in (x - RADIUS, y - RADIUS, x + RADIUS, y + RADIUS)], fill=255)
picture.putalpha(mask.resize(picture.size, Image.LANCZOS))
logo = picture.crop((round(x) - 560, round(y) - 560, round(x) + 560, round(y) + 560))


def small(image, size):
    return image.resize((size, size), Image.LANCZOS)


small(logo, 880).save(OUT / "logo.webp", quality=88, method=6)
small(logo, 144).save(OUT / "logo-small.webp", quality=92, method=6)

# Phones cut the corners of a home screen icon themselves and don't allow see-through parts.
home = Image.new("RGB", (512, 512), BLACK)
home.paste(small(logo, 472), (20, 20), small(logo, 472))
home.resize((180, 180), Image.LANCZOS).save(OUT / "icon-home.png", optimize=True)

# In a browser tab the cards are too small to see, so that icon is only the spade.
spade = picture.crop(SPADE).convert("RGB")
tab = Image.new("RGB", (max(spade.size),) * 2, BLACK)
tab.paste(spade, ((tab.width - spade.width) // 2, 0))
corners = Image.new("L", (384, 384))
ImageDraw.Draw(corners).rounded_rectangle((0, 0, 383, 383), 76, fill=255)
tab = small(tab, 96)
tab.putalpha(corners.resize((96, 96), Image.LANCZOS))
tab.save(OUT / "favicon.png", optimize=True)
