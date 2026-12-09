# Generator of js/icons.js (copied from the design session; output paths still point to its scratch folder).
# Run with python3; it measures every icon in headless Chrome and writes icons7.json, which became js/icons.js.
# Crumbs recipe icons, round 2: 9 kept + 12 reworked, all normalised to one optical size
import json, subprocess, sys, re
INK, F = "#22223B", "#FBF7F4"
def p(d, fill=F): return f'<path d="{d}" fill="{fill}"/>'
def l(d): return f'<path d="{d}" fill="none"/>'
def c(x, y, r, fill=F): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>'
def dbl(d): return (f'<path d="{d}" fill="none" stroke-width="{{W10}}"/>'
                    f'<path d="{d}" fill="none" stroke="{F}" stroke-width="{{W4}}"/>')
def dots(*xy, r=1.6): return "".join(c(x, y, r, INK).replace('/>', ' stroke="none"/>') for x, y in xy)

def clip(seg, poly):
    """Cyrus-Beck: segment clipped to a convex polygon (clockwise or not)."""
    (x0, y0), (x1, y1) = seg
    t0, t1 = 0.0, 1.0
    n = len(poly)
    cx = sum(q[0] for q in poly) / n; cy = sum(q[1] for q in poly) / n
    for i in range(n):
        ax, ay = poly[i]; bx, by = poly[(i + 1) % n]
        nx, ny = by - ay, ax - bx
        if nx * (cx - ax) + ny * (cy - ay) < 0: nx, ny = -nx, -ny  # inward normal
        den = nx * (x1 - x0) + ny * (y1 - y0)
        num = nx * (x0 - ax) + ny * (y0 - ay)
        if den == 0:
            if num < 0: return None
        elif den > 0: t0 = max(t0, -num / den)
        else: t1 = min(t1, -num / den)
    if t0 >= t1: return None
    return (x0 + t0 * (x1 - x0), y0 + t0 * (y1 - y0)), (x0 + t1 * (x1 - x0), y0 + t1 * (y1 - y0))
def hatch(poly, step=8, inset=0):
    out = []
    for k in range(-8, 12):
        for sgn in (1, -1):
            x = 20 + k * step
            s = clip(((x, 0), (x + sgn * 60, 100)), poly)
            if s: out.append(f"M{s[0][0]:.1f} {s[0][1]:.1f} L{s[1][0]:.1f} {s[1][1]:.1f}")
    return l(" ".join(out))

import math
cone = [(45, 40), (75, 40), (60, 78)]
EGG = "M36 34 C32 22 48 18 54 24 C62 18 74 26 70 36 C76 44 68 58 56 54 C48 62 34 56 38 46 C30 44 30 36 36 34 Z"
def grp(body, x, y, k, rot=0, cx=0, cy=0):
    """24-unit icon geometry placed at x,y scaled by k; stroke kept at 3.5 via the {K:k} token"""
    r = f" rotate({rot} {cx} {cy})" if rot else ""
    return f'<g transform="translate({x} {y}) scale({k}){r}" stroke-width="{{K:{k}}}">{body}</g>'
def lp(d, fill=F): return f'<path d="{d}" fill="{fill}"/>'
V = lambda *a: a
def along(p0, p1, t, off):
    (x0, y0), (x1, y1) = p0, p1
    L = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L, (y1 - y0) / L
    return (x0 + dx * L * t - dy * off, y0 + dy * L * t + dx * off)
def stalk(p0, p1, w0, w1, n=12):
    left = [along(p0, p1, i / n, w0 + (w1 - w0) * i / n) for i in range(n + 1)]
    right = [along(p0, p1, i / n, -(w0 + (w1 - w0) * i / n)) for i in range(n + 1)][::-1]
    pts = left + right
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"
def seg(p0, p1, t, off0, off1):
    a = along(p0, p1, t, off0); b = along(p0, p1, t, off1)
    return f"M{a[0]:.1f} {a[1]:.1f} L{b[0]:.1f} {b[1]:.1f}"
def leaf(base, ang, length, width):
    a = math.radians(ang); tip = (base[0] + math.cos(a) * length, base[1] + math.sin(a) * length)
    nx, ny = -math.sin(a) * width, math.cos(a) * width
    m = (base[0] + math.cos(a) * length * .5, base[1] + math.sin(a) * length * .5)
    return (f"M{base[0]:.1f} {base[1]:.1f} Q{m[0] + nx:.1f} {m[1] + ny:.1f} {tip[0]:.1f} {tip[1]:.1f} "
            f"Q{m[0] - nx:.1f} {m[1] - ny:.1f} {base[0]:.1f} {base[1]:.1f} Z")

KEPT = [
 ("schuessel", "Schüssel", "Standard", p("M14 30 C14 70 106 70 106 30 Z") + l("M48 66 H72")),
 ("muffin", "Muffin", "Nachtisch", p("M44 44 L76 44 L71 72 H49 Z") + l("M52 47 L54 70 M60 47 V70 M68 47 L66 70")
   + p("M40 46 C34 34 46 24 55 27 C58 18 70 18 72 27 C82 26 88 38 80 46 Z") + c(66, 17, 4) + l("M50 36 l3 -2 M62 33 l3 1 M72 38 l2 -3")),
 ("keks", "Keks", "Kekse", p("M78 33.4 A22 22 0 1 0 81.9 47.9 Q75 47 75.5 40.5 Q70 37 78 33.4 Z")
   + l("M48 38 l5 -1 l-2 4 z M60 54 l5 -1 l-2 4 z M66 40 l4 0 l-2 3 z M50 50 l3 1 l-3 2 z")
   + l("M88 74 l5 -1 l-2 4 z M98 70 l3 0 l-1.5 3 z M27 74 l4 0 l-2 3 z")),
 ("brot", "Brot", "Backwaren", p("M24 66 C18 42 38 30 60 30 C82 30 102 42 96 66 Z") + l("M42 42 l7 10 M56 38 l7 10 M70 40 l7 10")),
 ("reis", "Reisschale", "Curry, Reis", p("M32 44 C34 28 86 28 88 44 Z") + l("M48 36 h3 M60 33 h3 M70 37 h3 M54 40 h3")
   + l("M72 34 L106 12 M76 39 L108 20") + p("M28 44 C28 70 92 70 92 44 Z") + l("M52 67 H68")),
 ("fisch", "Fisch", "Fisch", p("M84 46 L102 30 L98 46 L102 62 Z") + p("M18 46 C34 24 70 24 86 46 C70 68 34 68 18 46 Z")
   + c(32, 42, 2.5, INK) + l("M46 34 C51 41 51 51 46 58") + l("M60 40 q4 4 0 8 M70 40 q4 4 0 8")),
 ("pizza", "Pizza", "Pizza", p("M60 76 L34 20 Q60 10 86 20 Z") + l("M38 29 Q60 21 82 29") + l("M55 38 a4 4 0 1 0 0.1 0 M66 48 a3.5 3.5 0 1 0 0.1 0 M57 58 a3 3 0 1 0 0.1 0")),
 ("burger", "Burger", "Fastfood", p("M32 58 H88 V62 C88 68 84 70 80 70 H40 C36 70 32 68 32 62 Z") + p("M32 46 h56 a4 4 0 0 1 0 8 h-56 a4 4 0 0 1 0 -8 z")
   + l("M28 44 Q33 40 38 44 Q43 48 48 44 Q53 40 58 44 Q63 48 68 44 Q73 40 78 44 Q83 48 92 43")
   + p("M32 40 C32 20 88 20 88 40 Z") + l("M48 30 l3 -1 M60 27 l3 0 M71 30 l3 1")),
 ("getraenk", "Glas", "Getränk", l("M66 30 L74 6 H86") + p("M42 20 H78 L72 74 H48 Z") + l("M44 34 H76")
   + l("M56 48 a2.2 2.2 0 1 0 0.1 0 M64 58 a1.8 1.8 0 1 0 0.1 0 M58 64 a1.4 1.4 0 1 0 0.1 0")),
 ("eis", "Eiswaffel", "Eis", p("M68 30 L86 10 L91 15 L73 35 Z") + p("M45 40 L75 40 L60 78 Z") + hatch(cone)
   + p("M41 42 C38 16 82 16 79 42 Q75 47 71 42 Q68 50 64 42 Q60 46 56 42 Q52 48 49 42 Q45 46 41 42 Z") + l("M50 28 q4 -5 10 -6")),
 ("kuchen", "Tortenstück", "Kuchen, Torte", p("M18 44 L78 24 L102 34 Z") + p("M18 44 L102 34 V72 H18 Z") + l("M18 54 Q30 50 42 53 Q56 56 70 51 Q86 47 102 46")
   + l("M18 64 Q34 60 50 63 Q66 66 82 61 Q92 58 102 58") + p("M76 26 C70 18 74 10 82 14 C90 10 94 18 88 26 C85 30 79 30 76 26 Z") + l("M82 14 l-2 -5 M82 14 l4 -4")),
 ("suppe", "Suppenschale", "Suppe", l("M40 24 c-4 -5 4 -9 0 -14 M52 22 c-4 -5 4 -9 0 -14") + p("M20 38 C22 62 40 72 60 72 C80 72 98 62 100 38 Z")
   + f'<ellipse cx="60" cy="38" rx="40" ry="9" fill="{F}"/>' + f'<ellipse cx="60" cy="39" rx="31" ry="5" fill="#F2CC8F"/>'
   + p("M70 38 L94 10 L98 13 L74 40 Z") + f'<ellipse cx="68" cy="40" rx="8" ry="3.5" fill="{F}"/>'),
 ("vorspeise", "Häppchen", "Vorspeise", p("M10 60 H110 a5 5 0 0 1 0 10 H10 a5 5 0 0 1 0 -10 Z") + l("M24 46 V24 M60 46 V18 M96 46 V24")
   + p("M14 50 H34 V60 H14 Z") + p("M14 50 C16 42 32 42 34 50 Z") + c(24, 26, 4)
   + p("M50 50 H70 V60 H50 Z") + p("M50 50 C52 40 68 40 70 50 Z") + p("M55 20 L65 18 L62 25 Z")
   + p("M86 50 H106 V60 H86 Z") + p("M86 50 C88 42 104 42 106 50 Z") + c(96, 26, 4)),
 ("haube", "Servierhaube", "Hauptspeise", p("M14 66 C20 72 100 72 106 66 Z") + p("M22 62 C20 18 100 18 98 62 Z") + c(60, 25, 4.5) + l("M34 52 C34 40 42 33 52 31") + l("M10 62 H110")),
]

TOM = "#E8A598"  # soft tomato tone, only for the salad slice
def rleaf(base, ang, L, W, n=4, a=2.0, k=36):
    """ruffled lettuce leaf: wavy edge, pointed base"""
    pts_l, pts_r = [], []
    for i in range(k + 1):
        t = i / k
        w = W * math.sin(math.pi * min(t * 1.15, 1)) ** .7
        r = a * abs(math.sin(n * math.pi * t)) * (t > .15)
        pts_l.append(along(base, tip(base, ang, L), t, w + r))
        pts_r.append(along(base, tip(base, ang, L), t, -(w + r)))
    pts = pts_l + pts_r[::-1]
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"
def tip(base, ang, L):
    a = math.radians(ang); return (base[0] + math.cos(a) * L, base[1] + math.sin(a) * L)
def rib(base, ang, L, t=.8):
    e = along(base, tip(base, ang, L), t, 0); return f"M{base[0]:.1f} {base[1]:.1f} L{e[0]:.1f} {e[1]:.1f}"
def tslice(x, y, r):
    """tomato slice: rind, paler flesh, five thin seed chambers around a core"""
    ch = []
    for a in range(-90, 270, 72):
        u, v = math.cos(math.radians(a)), math.sin(math.radians(a))
        px, py = -v, u
        b = (x + u * r * .18, y + v * r * .18); t = (x + u * r * .62, y + v * r * .62); m = (x + u * r * .46, y + v * r * .46)
        ch.append(f"M{b[0]:.1f} {b[1]:.1f} Q{m[0] + px * r * .3:.1f} {m[1] + py * r * .3:.1f} {t[0]:.1f} {t[1]:.1f} Q{m[0] - px * r * .3:.1f} {m[1] - py * r * .3:.1f} {b[0]:.1f} {b[1]:.1f} Z")
    return (c(x, y, r, TOM) + f'<circle cx="{x}" cy="{y}" r="{r * .74:.1f}" fill="#F3C8BE" stroke-width="{{K:2.2}}"/>'
            + f'<path d="{" ".join(ch)}" fill="{TOM}" stroke-width="{{K:2.6}}"/>')
def cherry(x, y, r):
    """cherry tomato with a small calyx"""
    return c(x, y, r, TOM) + f'<path fill="none" stroke-width="{{K:2.2}}" d="' + (f"M{x - r * .5:.1f} {y - r * .75:.1f} L{x:.1f} {y - r * .55:.1f} L{x + r * .5:.1f} {y - r * .75:.1f} M{x:.1f} {y - r * .55:.1f} V{y - r * 1.05:.1f}") + '"/>'
def brokkoli(x, y, s=1.0):
    g = (p("M-5 2 L-6 22 Q0 25 6 22 L5 2 Z") + l("M0 10 L-9 0 M0 12 L9 1")
         + p("M-22 2 C-28 2 -30 -8 -24 -12 C-26 -22 -14 -26 -10 -20 C-8 -30 8 -30 10 -20 C14 -26 26 -22 24 -12 C30 -8 28 2 22 2 Z")
         + f'<path d="M-14 -6 q3 -3 6 0 M2 -12 q3 -3 6 0 M10 -4 q3 -3 6 0" fill="none" stroke-width="{{K:{s * 1.6:.2f}}}"/>')
    return f'<g transform="translate({x} {y}) scale({s})" stroke-width="{{K:{s}}}">{g}</g>'
def moehre(x, y, s=1.0, rot=0):
    g = (p("M-2 -18 C-12 -22 -16 -36 -12 -40 C-6 -38 -2 -30 -1 -20 Z") + p("M0 -18 C-2 -30 2 -42 6 -44 C10 -38 6 -26 2 -18 Z")
         + p("M2 -17 C8 -28 18 -32 22 -28 C20 -22 10 -18 3 -16 Z")
         + p("M-9 -18 C-9 -20 9 -20 9 -18 C9 0 3 24 0 30 C-3 24 -9 0 -9 -18 Z") + l("M-8 -6 h5 M3 2 h5 M-6 12 h4"))
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})" stroke-width="{{K:{s}}}">{g}</g>'
def kartoffel(x, y, s=1.0, rot=0):
    g = p("M-16 -2 C-18 -12 -6 -14 2 -13 C12 -12 18 -8 17 0 C16 10 6 12 -2 12 C-12 12 -15 6 -16 -2 Z") + f'<path d="M-8 -4 l3 1 M6 4 l3 -1 M3 -8 l2 1" fill="none" stroke-width="{{K:{s * 1.8:.2f}}}"/>'
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})" stroke-width="{{K:{s}}}">{g}</g>'
def lauch(x, y, s=1.0, rot=0):
    g = (p("M-9 -40 C-16 -52 -18 -60 -16 -66 C-8 -60 -4 -50 -2 -38 Z") + p("M9 -40 C14 -54 20 -62 24 -64 C22 -54 14 -46 2 -36 Z")
         + p("M-6 -42 C-8 -54 -2 -66 2 -70 C6 -60 6 -50 6 -42 Z")
         + p("M-7 -42 H7 V26 a7 5 0 0 1 -14 0 Z") + l("M-7 -10 H7 M-2 -6 V20 M3 -30 V-16") + l("M-4 32 l-2 5 M0 32 v6 M4 32 l2 5"))
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})" stroke-width="{{K:{s}}}">{g}</g>'

NEST = ""
PLATE = p("M10 62 C14 72 106 72 110 62 Z") + l("M6 62 H114")


def crumb(x, y, k=1.0, rot=0):
    """small soft ink crumb, hollow triangle like the app icon"""
    return f'<path d="M0 -2.6 L2.6 1.8 L-2.6 1.8 Z" transform="translate({x} {y}) rotate({rot}) scale({k})" fill="{F}" stroke-width="{{K:{k * 1.4:.2f}}}"/>'
def wavy(x0, x1, y, amp=2.2, per=9, tilt=0, ph=0):
    pts = []; n = max(int((x1 - x0) / 1.5), 2)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        pts.append((x, y + tilt * (x - x0) + amp * math.sin((x - x0) / per * 2 * math.pi + ph)))
    return "M" + " L".join(f"{a:.1f} {b:.1f}" for a, b in pts)
def heap_lines(cx, cy, rx, ry, rows, margin=4):
    out = []
    for i, (y, ph, tilt) in enumerate(rows):
        h = (cy - y) / ry
        if not 0 <= h < 1: continue
        half = rx * math.sqrt(1 - h * h) - margin
        out.append(wavy(cx - half, cx + half, y, 2.6, 16 + i % 3 * 3, tilt, ph))
    return " ".join(out)
def nest(cx, cy, R, loops):
    """top-view spaghetti: wobbly closed loops of different size and phase"""
    out = []
    for r, k, a, ph in loops:
        pts = [(cx + (r + a * math.sin(k * t + ph)) * math.cos(t), cy + (r + a * math.sin(k * t + ph)) * math.sin(t)) for t in [i / 72 * 2 * math.pi for i in range(73)]]
        out.append("M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts))
    return " ".join(out)
def sauce_blob(cx, cy, r):
    pts = [(cx + (r + r * .14 * math.sin(5 * t)) * math.cos(t), cy + (r + r * .14 * math.sin(5 * t)) * math.sin(t) * .8) for t in [i / 60 * 2 * math.pi for i in range(61)]]
    return f'<path d="M{" L".join(f"{x:.1f} {y:.1f}" for x, y in pts)} Z" fill="{TOM}"/>'
def fork_handle(x, y, L, ang, w=7):
    return f'<rect x="{x - w / 2}" y="{y - L}" width="{w}" height="{L}" rx="{w / 2}" transform="rotate({ang} {x} {y})" fill="{F}"/>'

# toast in local coords 0..30 x 0..34, bite = one round arc at the top-right corner
TOAST6 = "M0 34 V10 C-4 8 -4 0 6 0 H17 A12 12 0 0 0 30 13 V34 Z"
TOAST6_CRUST = "M4.5 30 V12.5 C1 10.5 1.5 5 7 5 H13"
PASTA_SIDE = ("M18 60 C18 40 36 30 60 30 C84 30 102 40 102 60 Z")
LEG = "M48 56 C44 44 58 38 70 40 C78 41 84 42 90 40 L92 47 C86 49 80 53 72 57 C62 62 50 62 48 56 Z"
NEW = [
 ("fruehstueck", "Frühstück · alles auf dem Teller", "Spiegelei und angebissener Toast auf einem Teller, ein paar Krümel",
   c(60, 40, 38) + c(60, 40, 32, "none")
   + f'<g transform="translate(40 44) scale(.72) translate(-53 -39)" stroke-width="{3.5 / .72:.2f}">{p(EGG)}{c(54, 38, 7, "#F2CC8F")}</g>'
   + f'<g transform="translate(56 25) rotate(10 15 17) scale(.86)" stroke-width="{3.5 / .86:.2f}">{p(TOAST6)}{l(TOAST6_CRUST)}</g>'
   + crumb(86, 30, 1.1, 15) + crumb(90, 39, .8, -30) + crumb(83, 22, .7, 60)),
 ("salat", "Salat · Schüssel", "Unterschiedliche Blätter, Tomate halb in der Schüssel, eine Scheibe fällt schräg hinein",
   p(rleaf((42, 50), -146, 40, 12, n=4, a=2.4)) + l(rib((42, 50), -146, 40))
   + p(rleaf((54, 50), -98, 42, 11, n=6, a=1.8)) + l(rib((54, 50), -98, 42))
   + p("M64 44 A12 12 0 0 1 88 44 Z", TOM) + f'<path d="M68.5 44 A7.5 7.5 0 0 1 83.5 44" fill="#F3C8BE" stroke-width="{{K:2.2}}"/>'
   + p(rleaf((82, 50), -40, 28, 9, n=3, a=2.6)) + l(rib((82, 50), -40, 28))
   + p("M16 44 C16 76 104 76 104 44 Z") + l("M50 74 H70")
   + f'<g transform="translate(102 12) rotate(-28) scale(1 .55)">{c(0, 0, 11, TOM)}<circle cx="0" cy="0" r="7.5" fill="#F3C8BE" stroke-width="{{K:1.6}}"/></g>'
   + l("M88 4 q-3 3 0 6 M116 24 q2 3 0 5")),
 ("pasta-a", "Pasta A · Teller von der Seite", "Spaghetti-Berg mit Tomatensauce, Gabel dreht sich darin, ein Faden hängt über den Rand",
   fork_handle(76, 32, 34, 28) + p(PASTA_SIDE)
   + l("M24 56 C32 44 46 54 54 44 C60 36 72 40 78 48 C84 54 92 50 98 56 M28 48 C38 38 50 46 58 38 C66 30 78 34 88 42 M38 58 C48 50 60 58 70 50 C78 44 88 48 96 60 M34 40 C42 34 50 38 58 33")
   + sauce_blob(52, 32, 13) + l("M46 30 q4 -3 8 0") + l("M24 60 C22 66 26 70 22 74") + PLATE),
 ("pasta-b", "Pasta B · Teller von oben", "Spaghetti-Nest aus wenigen dicken Fäden, Tomatensauce in der Mitte, Gabel daneben",
   c(52, 40, 38) + c(52, 40, 30, "none")
   + l(nest(52, 40, 0, [(21, 5, 3, 0), (15, 7, 3, 1.3)]))
   + sauce_blob(52, 40, 9) + fork_handle(106, 76, 44, 0, 7)
   + p("M97 4 V16 C97 26 115 26 115 16 V4", "none") + l("M103 4 V16 M109 4 V16")),
 ("steak", "Fleisch A · Rib-Eye", "Rib-Eye von oben: heller Fettrand, rosa Fleisch, Fettader um das Auge, Kappe rechts",
   p("M20 44 C16 26 34 14 56 16 C74 17 82 10 96 16 C110 22 108 44 98 54 C86 66 62 68 42 64 C28 61 22 54 20 44 Z")
   + f'<path d="M28 45 C26 32 38 24 56 24 C72 24 80 18 92 22 C102 26 102 42 94 50 C84 60 64 60 46 58 C36 56 30 52 28 45 Z" fill="#E8B4A6" stroke-width="{{K:1.6}}"/>'
   + f'<path d="M38 54 C32 42 44 32 58 34 C72 36 78 46 72 56" fill="none" stroke-width="{{K:1.3}}"/>'
   + f'<path d="M84 30 L90 36 M92 44 L86 48" fill="none" stroke-width="{{K:1.6}}"/>'),
 ("haehnchen", "Fleisch B · Brathähnchen", "Keule liegt flach am Körper, Knochen geht nach vorn statt nach oben",
   p("M12 56 C10 38 28 26 54 26 C80 26 98 36 100 52 C100 62 84 66 58 66 C34 66 14 64 12 56 Z")
   + l("M24 44 C28 36 38 32 48 32") + l("M74 32 C84 34 90 40 92 46")
   + p(LEG) + dbl("M91 44 L101 41") + p("M100 36 C104 33 110 35 109 39 C112 41 111 46 107 46 C104 47 101 45 100 43 Z") + PLATE),
 ("sauciere", "Sauce · Sauciere", "Schwungvolle Form mit gebogenem Ausguss, Henkel als Schleife, schlanker Fuß",
   l("M92 32 C104 18 120 28 110 40 C104 46 96 46 92 42")
   + p("M8 20 C14 20 22 28 30 34 C46 38 78 36 94 28 C96 46 84 56 62 56 C44 56 34 50 28 44 C22 38 16 26 8 20 Z")
   + p("M30 34 C48 40 80 37 94 28 C80 24 48 28 30 34 Z", "#F2CC8F")
   + p("M54 56 C57 60 57 62 52 64 H74 C69 62 69 60 72 56 Z") + p("M46 64 C46 70 80 70 80 64 Z")),
 ("beilage-a", "Beilage A · in einer Reihe", "Lauch aufrecht und groß, daneben Möhre, Brokkoli, Kartoffel, nichts überlappt",
   lauch(12, 70 - 37 * .72, .72) + moehre(44, 70 - 30 * .78, .78) + brokkoli(78, 70 - 24 * .7, .7) + kartoffel(114, 70 - 12 * .82, .82, -4)
   + l("M0 72 H130")),
 ("beilage-b", "Beilage B · gruppiert", "Lauch aufrecht links, Brokkoli und Kartoffel rechts, Möhre liegt davor",
   lauch(14, 74 - 37 * .72, .72) + brokkoli(54, 26, .72) + kartoffel(96, 32, .82, -6) + moehre(74, 66, .8, -90)),
]
ALL = [("kept",) + k for k in KEPT] + [("new",) + n for n in NEW]


R6 = {n[0]: n for n in NEW}
KEPT = KEPT + [(*R6["salat"][:1], "Salat", "Salat", R6["salat"][3]), ("pasta", "Pasta", "Pasta", R6["pasta-a"][3])]
MEAT, LIGHT = "#E8B4A6", F
def light(d, k): return f'<path d="{d}" fill="none" stroke="{LIGHT}" stroke-width="{{K:{k}}}"/>'
def thin(d, k=2.4): return f'<path d="{d}" fill="none" stroke-width="{{K:{k}}}"/>'
def basket():
    return (p("M22 46 H98 L90 74 H30 Z") + thin("M26 56 H94 M28 65 H92 M40 46 L42 74 M56 46 V74 M72 46 V74 M86 46 L84 74", 2.2)
            + p("M18 42 H102 a4 4 0 0 1 0 8 H18 a4 4 0 0 1 0 -8 Z"))
NEW = [
 ("fruehstueck", "Frühstück · großer Teller", "Teller größer, Ei und Toast liegen mit Luft darauf",
   c(60, 40, 40) + c(60, 40, 33, "none")
   + f'<g transform="translate(46 44) scale(.5)" stroke-width="{3.5 / .5:.2f}">' + f'<g transform="translate(-53 -39)">{p(EGG)}{c(54, 38, 7, "#F2CC8F")}</g></g>'
   + f'<g transform="translate(58 25) rotate(10 15 17) scale(.74)" stroke-width="{3.5 / .74:.2f}">{p(TOAST6)}{l(TOAST6_CRUST)}</g>'
   + crumb(86, 31, .7, 15) + crumb(88, 38, .55, -30) + crumb(82, 24, .5, 60)),
 ("steak", "Fleisch · Rib-Eye", "Dicke Scheibe schräg von oben: unregelmäßige Form, Fleischfelder mit Fettadern, schmale Schnittkante",
   p("M12 30 V40 C13 52 20 60 32 60 C44 60 52 64 66 64 C88 64 106 58 108 46 V36 C106 48 88 54 66 54 C52 54 44 50 32 50 C20 50 13 42 12 30 Z")
   + thin("M22 50 q2 3 0 6 M46 56 q2 3 0 5 M84 56 q2 3 0 5 M100 50 q2 3 0 4", 2.4)
   + p("M12 30 C10 18 30 8 50 12 C60 14 66 10 78 10 C98 10 110 22 108 36 C106 48 88 54 66 54 C52 54 44 50 32 50 C20 50 13 42 12 30 Z")
   + f'<path d="M12 30 C10 18 30 8 50 12 C60 14 66 10 78 10 C98 10 110 22 108 36 C106 48 88 54 66 54 C52 54 44 50 32 50 C20 50 13 42 12 30 Z" transform="translate(60 32) scale(.82) translate(-60 -32)" fill="{MEAT}" stroke-width="{{K:1.6}}"/>'
   + light("M22 36 C26 22 46 16 62 22 C74 26 80 36 76 46", 1.0)
   + light("M38 14 L42 24 L34 32 M42 24 L54 28 M70 14 L68 24 L80 28 M90 20 L86 30 L96 36 M50 38 L58 44 M62 34 L70 42 M88 40 L84 46", 1.9)),
 ("sauciere", "Sauce · Sauciere", "Bauchige Form, lang gezogener Ausguss, geschwungener Rand, großer Henkel, flacher Fuß",
   l("M94 30 C106 20 120 28 114 42 C110 52 98 56 86 56")
   + p("M6 22 C22 16 40 26 60 22 C76 19 88 20 96 24 C98 44 88 58 66 60 C46 62 34 52 30 42 C24 32 16 26 6 22 Z")
   + p("M14 23 C30 20 44 28 60 25 C76 22 88 22 95 25 C88 31 72 33.5 56 33.5 C39 33.5 25 29.5 14 23 Z", "#F2CC8F")
   + thin("M44 39 C44 46 48 51 54 54 M83 37 C82 44 78 49 72 52", 2.2)
   + p("M42 64 C42 70 86 70 86 64 C86 60 42 60 42 64 Z")),
 ("beilage", "Beilage · Stillleben", "Lauch und Möhre lehnen schräg, Brokkoli und Kartoffel liegen locker davor",
   lauch(28, 76 - 37 * .7, .7, -12) + brokkoli(52, 72 - 24 * .66, .66) + moehre(86, 42, .86, 26) + kartoffel(108, 70, .76, -14)),
 (R6["haehnchen"][0], "Fleisch · Brathähnchen (unverändert)", "Aus Runde 6, falls Huhn ein eigenes Icon bekommt", R6["haehnchen"][3]),
]
KEPT = KEPT + [(n[0], "Beilage", "Beilage", n[3]) for n in NEW if n[0] == "beilage"]
NEW = [n for n in NEW if n[0] != "beilage"]
ALL = [("kept",) + k for k in KEPT] + [("new",) + n for n in NEW]
# measure bounding boxes in headless Chrome
raw = lambda b: re.sub(r"\{K:([\d.]+)\}", lambda m: f"{3.5 / float(m.group(1)):.3f}", b.replace("{W10}", "10").replace("{W4}", "4"))
page = "".join(f'<svg id="i{i}" width="120" height="80" viewBox="0 0 120 80" stroke="{INK}" stroke-width="3.5"><g>{raw(a[4])}</g></svg>' for i, a in enumerate(ALL))
page += "<pre id=out></pre><script>document.getElementById('out').textContent=JSON.stringify([...document.querySelectorAll('svg > g')].map(g=>{const b=g.getBBox();return [b.x,b.y,b.width,b.height]}))</script>"
open("measure.html", "w").write(f"<body>{page}</body>")
dom = subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless", "--disable-gpu", "--dump-dom",
                      "file:///private/tmp/claude-501/s/110554755203/scratchpad/measure.html"], capture_output=True, text=True).stdout
boxes = json.loads(re.search(r'<pre id="out">(.*?)</pre>', dom).group(1))

TARGET, MAXW, MAXH = 60, 98, 66
OPT = {"spiegelei": 1.12, "schuessel": .9, "haube": .93, "brot": .94, "fisch": .95}  # by eye: wide flat shapes look bigger  # optical size = sqrt(area); caps keep it inside 120x80
final = {}
for (kind, key, name, use, body), (x, y, w, h) in zip(ALL, boxes):
    s = min(TARGET * OPT.get(key, 1) / (w * h) ** .5, MAXW / w, MAXH / h)
    cx, cy = x + w / 2, y + h / 2
    b = body.replace("{W10}", f"{10 / s:.2f}").replace("{W4}", f"{4 / s:.2f}")
    final[key] = (kind, name, use, f'<g transform="translate(60 40) scale({s:.3f}) translate({-cx:.1f} {-cy:.1f})" stroke-width="{3.5 / s:.2f}">{b}</g>')
    print(f"{key:12} {w:5.1f}x{h:5.1f}  scale {s:.2f}", file=sys.stderr)
json.dump({k: v[3] for k, v in final.items()}, open("icons2.json", "w"), ensure_ascii=False, indent=1)

TARGET, MAXW, MAXH = 60, 104, 72  # room for the larger meal icons; muffin OPT keeps its old size
OPT = {"schuessel": .9, "muffin": .965, "getraenk": .89, "eis": .94, "haube": .95, "brot": .94, "fisch": .95, "keks": 1.14, "reis": 1.3, "vorspeise": .95, "suppe": 1.15, "salat": 1.15, "pasta": 1.15, "beilage": 1.15, "fruehstueck": 1.12, "steak": 1.12, "haehnchen": 1.1}
final = {}
for (kind, key, name, use, body), (x, y, w, h) in zip(ALL, boxes):
    s = min(TARGET * OPT.get(key, 1) / (w * h) ** .5, MAXW / w, MAXH / h)
    cx, cy = x + w / 2, y + h / 2
    b = re.sub(r"\{K:([\d.]+)\}", lambda m: f"{3.5 / (float(m.group(1)) * s):.3f}", body.replace("{W10}", f"{10 / s:.2f}").replace("{W4}", f"{4 / s:.2f}"))
    final[key] = (kind, name, use, f'<g transform="translate(60 40) scale({s:.3f}) translate({-cx:.1f} {-cy:.1f})" stroke-width="{3.5 / s:.2f}">{b}</g>')
json.dump({k: v[3] for k, v in final.items()}, open("icons7.json", "w"), ensure_ascii=False, indent=1)
def svg(body, w):
    return (f'<svg width="{w}" height="{w*2/3:.0f}" viewBox="0 0 120 80" stroke="{INK}" stroke-width="3.5" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true">{body}</svg>')
tint = lambda i: "#E6D5CF" if i % 2 == 0 else "#DDD3DA"
def card(i, name, use, body):
    return f'''<div style="display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:18px;background:#FFFFFF;border:1px solid #E2D5CE">
      <div style="display:flex;gap:10px;align-items:flex-end"><div style="width:180px;height:160px;border-radius:22px;background:{tint(i)};display:flex;align-items:center;justify-content:center">{svg(body, 86)}</div><div style="width:48px;height:48px;border-radius:12px;background:{tint(i)};display:flex;align-items:center;justify-content:center">{svg(body, 26)}</div></div>
      <span style="font-size:15px;font-weight:700">{name}</span>
      <p style="margin:0;font-size:13px;line-height:1.4;color:#5C5A72">{use}</p>
    </div>'''
kept = [v for v in final.values() if v[0] == "kept"]; new = [v for v in final.values() if v[0] == "new"]
tile = lambda i, v: f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><div style="width:104px;height:94px;border-radius:18px;background:{tint(i)};display:flex;align-items:center;justify-content:center">{svg(v[3], 56)}</div><span style="font-size:13px;color:#5C5A72">{v[1]}</span></div>'
W, H = 1720, 1180
html = f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Crumbs – Rezept-Icons 7</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{{margin:0}}
</style>
</helmet>
<div style="width:{W}px;height:{H}px;box-sizing:border-box;background:#FBF7F4;font-family:-apple-system,'SF Pro Text',Inter,system-ui,sans-serif;color:#22223B;padding:48px 56px;display:flex;flex-direction:column;gap:24px">
  <div>
    <p style="margin:0;font-size:14px;font-weight:600;color:#5C5A72">Runde 7 · Salat, Pasta und Beilage übernommen · Mahlzeit-Icons größer</p>
    <h1 style="margin:4px 0 0;font-size:32px;font-weight:700;letter-spacing:-0.4px">Rezept-Icons – 17 fertig, 4 Entwürfe</h1>
  </div>
  <h2 style="margin:8px 0 0;font-size:20px;font-weight:700">Fertig</h2>
  <div style="display:flex;flex-wrap:wrap;gap:14px">{"".join(tile(i, v) for i, v in enumerate(kept))}</div>
  <h2 style="margin:8px 0 0;font-size:20px;font-weight:700">Zur Wahl</h2>
  <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px">{"".join(card(i, *v[1:]) for i, v in enumerate(new))}</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open("canvas/project/Rezept-Icons-7.dc.html", "w").write(html)
cells = "".join(f'<div style="width:180px;height:150px;background:{tint(i)};border-radius:16px;display:flex;align-items:center;justify-content:center">{svg(v[3], 170)}</div>' for i, v in enumerate(new))
open("big7.html", "w").write(f'<body style="margin:8px;background:#fff;display:grid;grid-template-columns:repeat(7,180px);gap:8px">{cells}</body>')
