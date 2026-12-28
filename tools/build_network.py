"""Draws the network pictures that are plain files: python3 tools/build_network.py

Every point on the circle has the same place and the same number of links.
The links never touch the middle, so together they form an inner circle.
"""
from math import cos, pi, sin
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "site" / "assets"
SVG = 'xmlns="http://www.w3.org/2000/svg"'
GOLD, SILVER = "#D3A94C", "#A6ABB2"


def point(i, n, r, c=0):
    a = 2 * pi * i / n - pi / 2
    return f"{c + r * cos(a):.1f}", f"{c + r * sin(a):.1f}"


def links(n, step, r):
    return "".join("M{} {}L{} {}".format(*point(i, n, r), *point(i + step, n, r)) for i in range(n))


def network():
    n, r = 84, 480
    dots = "".join('<circle cx="{}" cy="{}" r="3.200"/>'.format(*point(i, n, r)) for i in range(n))
    gold = "".join("M{} {}L{} {}".format(*point(i, n, r), *point(i + 26, n, r)) for i in (3, 17, 31, 44, 58, 73))
    return (f'<svg {SVG} viewBox="-500 -500 1000 1000" fill="none"><path stroke="{SILVER}" stroke-opacity=".12" d="{links(n, 17, r)}"/>'
            f'<path stroke="{SILVER}" stroke-opacity=".26" d="{links(n, 26, r)}"/><path stroke="{GOLD}" stroke-width="1.400" d="{gold}"/>'
            f'<g fill="{GOLD}">{dots}</g></svg>\n')


def step(stage):
    """Eleven people and one open place. Gold is you: outside, on your way, connected."""
    n, r, c, you = 12, 84, 120, 1
    others = [i for i in range(n) if i != you]
    mesh = "".join("M{} {}L{} {}".format(*point(i, n, r, c), *point(j, n, r, c)) for i in others for j in others if i < j)
    x, y = point(you, n, r, c)
    body = f'<path stroke="{SILVER}" stroke-opacity=".34" d="{mesh}"/><g fill="{SILVER}">'
    body += "".join('<circle cx="{}" cy="{}" r="5"/>'.format(*point(i, n, r, c)) for i in others) + "</g>"
    if stage < 3:
        body += f'<circle cx="{x}" cy="{y}" r="8" fill="#17171A" stroke="{GOLD}" stroke-width="1.600" stroke-dasharray="3 3"/>'
    if stage == 1:
        body += f'<circle cx="222" cy="14" r="9" fill="{GOLD}"/>'
    if stage == 2:
        body += f'<path stroke="{GOLD}" stroke-width="1.600" stroke-dasharray="4 5" d="M222 14L{x} {y}"/><circle cx="194" cy="30" r="9" fill="{GOLD}"/>'
    if stage == 3:
        mine = "".join("M{} {}L{} {}".format(x, y, *point(i, n, r, c)) for i in others)
        body += f'<path stroke="{GOLD}" stroke-width="1.500" d="{mine}"/><circle cx="{x}" cy="{y}" r="9" fill="{GOLD}"/>'
    return f'<svg {SVG} viewBox="0 0 240 240" fill="none">{body}</svg>\n'


(OUT / "network.svg").write_text(network())
for stage in (1, 2, 3):
    (OUT / f"step-{stage}.svg").write_text(step(stage))
