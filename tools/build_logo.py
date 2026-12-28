"""Cuts brand/original/logo-4-court-cards.svg into gold versions.

The site uses the spade and the favicon. The full logo and the cards go to brand/gold.

Red becomes gold, and the K, Q and J indices become outlines so that they
render without the Anton font. To go back to the red logo, set GOLD_ON_CARD
and GOLD_ON_DARK to "#CE1730" and run it again:

    pip install fonttools brotli
    python3 tools/build_logo.py
"""
import re
import xml.etree.ElementTree as ET
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "assets"
GOLD_DIR = ROOT / "brand" / "gold"
RED = "#CE1730"
GOLD_ON_CARD = "#B5862A"
GOLD_ON_DARK = "#D3A94C"
SVG = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG)

font = TTFont(ROOT / "tools" / "anton.woff2")
glyphs, cmap, upem = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm


def outline(text):
    """An SVG <text> with one centred letter, as a path."""
    glyph = glyphs[cmap[ord(text.text.strip())]]
    pen = SVGPathPen(glyphs, lambda v: f"{v:.0f}")
    glyph.draw(pen)
    scale = float(text.get("font-size")) / upem
    x = float(text.get("x")) - glyph.width * scale / 2
    path = ET.Element(f"{{{SVG}}}path", {
        "fill": text.get("fill"), "d": pen.getCommands(),
        "transform": f"translate({x:.2f} {text.get('y')}) scale({scale:.5f} {-scale:.5f})",
    })
    return path


def outline_all(node):
    for i, child in enumerate(list(node)):
        if child.tag.endswith("}text"):
            node[i] = outline(child)
        else:
            outline_all(child)


def dump(el):
    return re.sub(r'\sxmlns="[^"]+"', "", ET.tostring(el, encoding="unicode")).strip()


def write(name, viewbox, body, gold):
    path = (OUT if name == "spade.svg" else GOLD_DIR) / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f'<svg xmlns="{SVG}" viewBox="{viewbox}">{body.replace(RED, gold)}</svg>\n')


root = ET.parse(ROOT / "brand/original/logo-4-court-cards.svg").getroot()
outline_all(root)
defs, *cards, spade = list(root)
defs = dump(defs)

names = [f"{rank}-{suit}" for suit in ("spades", "hearts", "clubs", "diamonds")
         for rank in ("king", "queen", "jack")]
for name, card in zip(names, cards):
    body = "".join(dump(c) for c in card)
    used = "".join(m for m in re.findall(r"<pattern.*?</pattern>|<clipPath.*?</clipPath>", defs, re.S)
                   if f'url(#{re.search(chr(34) + "(.*?)" + chr(34), m[m.index("id="):]).group(1)})' in body)
    write(f"cards/{name}.svg", "0 0 250 350", f"<defs>{used}</defs>{body}", GOLD_ON_CARD)

spade_paths = "".join(dump(c) for c in spade)
write("spade.svg", "0 0 400 440", spade_paths, GOLD_ON_DARK)

ring = "".join(dump(c) for c in cards).replace(RED, GOLD_ON_CARD)
write("logo.svg", "-292 -292 584 584", defs.replace(RED, GOLD_ON_CARD) + ring + dump(spade), GOLD_ON_DARK)

# The back of a card, for the "in review" state.
back = f"""<defs><pattern id="l" width="20" height="28" patternUnits="userSpaceOnUse"><path d="M10 0 20 14 10 28 0 14Z" fill="none" stroke="{GOLD_ON_DARK}" stroke-width="1.3"/><path d="M10 9 13.500 14 10 19 6.500 14Z" fill="{GOLD_ON_DARK}"/></pattern></defs>
<rect width="250" height="350" rx="22" fill="#F3EFE8"/><rect x="13" y="13" width="224" height="324" rx="12" fill="#0D0B0B"/>
<rect x="25" y="21" width="200" height="308" fill="url(#l)"/><rect x="25" y="21" width="200" height="308" fill="none" stroke="{GOLD_ON_DARK}" stroke-width="2"/>
<circle cx="125" cy="175" r="66" fill="#0D0B0B" stroke="{GOLD_ON_DARK}" stroke-width="2"/><circle cx="125" cy="175" r="60" fill="none" stroke="#F3EFE8" stroke-width="1"/>
<g transform="translate(83 129) scale(.21)">{spade_paths}</g>"""
write("cards/back.svg", "0 0 250 350", back, GOLD_ON_DARK)

# Small sizes: the plain spade, because the detail inside it is lost there.
plain = spade[0].get("d")
(OUT / "favicon.svg").write_text(
    f'<svg xmlns="{SVG}" viewBox="0 0 440 440"><rect width="440" height="440" rx="88" fill="#0D0B0B"/>'
    f'<path transform="translate(52 44) scale(.84)" fill="{GOLD_ON_DARK}" d="{plain}"/></svg>\n')
print("wrote", len(names) + 4, "files")
