"""Crumbs app icon: pages of a recipe collection fanned behind a bowl, ink crumbs beside it.

Writes the master SVGs into this folder. Run: python3 make_icon.py
Colours: palette 1 "Seashell & Indigo".
"""
import math
import os

IND, SEA, P1, P2, PAPER = '#22223B', '#F2E9E4', '#E6D5CF', '#DDD3DA', '#FBF7F4'
HERE = os.path.dirname(os.path.abspath(__file__))


def line(d, w, fill='none'):
    return (f'<path d="{d}" fill="{fill}" stroke="{IND}" stroke-width="{w}" '
            'stroke-linecap="round" stroke-linejoin="round"/>')


def crumb(cx, cy, s, rot, w, k=(1.0, .84, .92)):
    # the user's crumb: a soft, lopsided hollow triangle drawn as one ink line
    s *= 1.4
    p = [(cx + s * kk * math.cos(math.radians(rot - 90 + i * 120)),
          cy + s * kk * math.sin(math.radians(rot - 90 + i * 120))) for i, kk in enumerate(k)]
    m = [((p[i][0] + p[(i + 1) % 3][0]) / 2, (p[i][1] + p[(i + 1) % 3][1]) / 2) for i in range(3)]
    d = f'M{m[2][0]:.1f} {m[2][1]:.1f}' + ''.join(
        f' Q{p[i][0]:.1f} {p[i][1]:.1f} {m[i][0]:.1f} {m[i][1]:.1f}' for i in range(3))
    return f'<path d="{d}Z" fill="none" stroke="{IND}" stroke-width="{w}" stroke-linejoin="round"/>'


def arc(cx, cy, w):
    return f'<path d="M{cx-6} {cy+4} Q{cx} {cy-6} {cx+6} {cy+3}" fill="none" stroke="{IND}" stroke-width="{w}" stroke-linecap="round"/>'


def dot(cx, cy, r):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{IND}"/>'


def page(x, y, w, h, sw, fill, lines=0):
    r = 12
    s = line(f'M{x+r} {y} H{x+w-r} Q{x+w} {y} {x+w} {y+r} V{y+h-r} Q{x+w} {y+h} {x+w-r} {y+h} '
             f'H{x+r} Q{x} {y+h} {x} {y+h-r} V{y+r} Q{x} {y} {x+r} {y}Z', sw, fill)
    for i in range(lines):
        s += line(f'M{x+18} {y+26+i*20} H{x+w-(18 if i < lines-1 else 40)}', sw)
    return s


def fan(cx, y, w, h, sw, lines):
    # three pages rotate around one point below them, like cards in a hand;
    # the back pages start a little lower so their corners stay hidden behind the front page
    px, py = cx, y + h + 10
    s = ''
    for a, fill, drop, n in ((-16, P2, 10, 0), (16, P1, 10, 0), (0, PAPER, 0, lines)):
        s += f'<g transform="rotate({a} {px} {py})">' + page(cx - w / 2, y + drop, w, h - drop, sw, fill, n) + '</g>'
    return s


def bowl(cx, y, rx, dep, sw):
    return (line(f'M{cx-rx} {y} C{cx-rx} {y+dep*1.33} {cx+rx} {y+dep*1.33} {cx+rx} {y} Z', sw, P1)
            + line(f'M{cx-rx*.32} {y+dep+4} H{cx+rx*.32}', sw))


def art_full():
    w = 6.5
    return (fan(128, 74, 66, 92, w, 2) + bowl(128, 144, 66, 46, w)
            + crumb(42, 188, 10, 4, w) + dot(66, 192.5, 4.5)
            + arc(192, 190, w) + crumb(214, 188, 10, -5, w))


def art_small():
    # for 16–48 px: heavier line, no text lines, one bigger crumb per side, motif fills the tile
    w = 12
    s = fan(128, 52, 78, 104, w, 0) + bowl(128, 134, 84, 58, w)
    s += crumb(40, 192, 12, 4, w) + crumb(216, 192, 12, -5, w)
    return s


def svg(body, size=256, bg=True, rounded=True, scale=1.0):
    tile = ''
    if bg:
        tile = f'<rect width="256" height="256" rx="{57 if rounded else 0}" fill="{SEA}"/>'
    inner = body if scale == 1 else f'<g transform="translate(128 128) scale({scale}) translate(-128 -128)">{body}</g>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 256 256">'
            f'<title>Crumbs</title>{tile}{inner}</svg>\n')


def write(name, text):
    with open(os.path.join(HERE, name), 'w') as f:
        f.write(text)


if __name__ == '__main__':
    write('crumbs-icon.svg', svg(art_full()))                                   # rounded tile, for README/About
    write('crumbs-icon-square.svg', svg(art_full(), rounded=False))             # full-bleed: iOS/macOS round it themselves
    write('crumbs-icon-maskable.svg', svg(art_full(), rounded=False, scale=.8))  # content inside the PWA safe zone
    write('crumbs-icon-mark.svg', svg(art_full(), bg=False))                    # no tile, transparent
    write('crumbs-favicon.svg', svg(art_small()))                               # small-size cut
    # self-check: the maskable content must stay inside the 40 % safe circle (radius 102.4 of 256)
    far = max(math.hypot(x - 128, y - 128) * .8 for x, y in [(28, 188), (228, 188), (128, 64), (60, 80), (196, 80)])
    assert far <= 102.4, f'maskable content outside safe zone: {far:.1f}'
    print('ok, max distance in maskable:', round(far, 1))
