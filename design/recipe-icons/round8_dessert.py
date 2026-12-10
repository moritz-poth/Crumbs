import json
F="var(--surface)"; Y="#F2CC8F"; T="#E8A598"
def p(d, fill=F, extra=""): return f'<path d="{d}" fill="{fill}"{extra}/>'
def l(d, w=None): return f'<path d="{d}" fill="none"{"" if w is None else f" stroke-width=\"{w}\""}/>'
def c(x, y, r, fill=F): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>'
V = {}
# A: Pudding mit Karamell auf Teller, Kirsche
V["a"] = ("Pudding",
  p("M18 69 C18 63 102 63 102 69 C102 75 18 75 18 69 Z") +
  p("M36 67 C38 54 41 42 45 31 C48 25 72 25 75 31 C79 42 82 54 84 67 C70 71 50 71 36 67 Z") +
  p("M45 31 C48 25 72 25 75 31 C77 35 76 41 73 39 C71 46 66 46 66 38 C62 42 57 42 54 38 C53 47 47 47 47 39 C45 38 44 34 45 31 Z", Y) +
  c(60, 19, 5.5, T) + l("M61 13.5 C62 9 65 6 70 5"))
# B: Dessertglas mit Sahne, Beeren-Schicht, Löffel
V["b"] = ("Dessertglas",
  l("M70 30 L94 6") + p("M91 9 C89 3 98 0 98 6 C99 10 94 12 91 9 Z") +
  p("M36 30 C34 18 46 14 52 18 C55 9 67 9 69 17 C76 13 87 19 84 30 Z") +
  p("M32 30 H88 C88 46 76 52 60 52 C44 52 32 46 32 30 Z") +
  p("M33.5 38 H86.5 C84 47 74 51 60 51 C46 51 36 47 33.5 38 Z", T, ' stroke="none"') +
  p("M32 30 H88 C88 46 76 52 60 52 C44 52 32 46 32 30 Z", "none") + l("M33.5 38 H86.5") +
  l("M60 52 V68") + p("M44 72 C44 66 76 66 76 72 Z") + c(60, 9, 5, T))
# C: Creme brulee im Foermchen, Loeffel bricht die Kruste
V["c"] = ("Crème brûlée",
  p("M20 40 V58 C20 70 100 70 100 58 V40 Z") +
  l("M32 46 V64 M46 48 V67 M60 48 V68 M74 48 V67 M88 46 V64", "2.2") +
  p("M20 40 C20 32 100 32 100 40 C100 48 20 48 20 40 Z", Y) +
  l("M52 38 L58 41 L56 44 M58 41 L64 39", "2.2") +
  p("M66 37 C66 30 80 28 82 34 C83 39 70 42 66 37 Z") + l("M80 32 L104 14"))
json.dump(V, open("dessert.json", "w"), ensure_ascii=False)
ref = json.load(open("icons7.json"))
def tile(body, name, bg="#E6D5CF"):
    return f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px;font:13px -apple-system;color:#5C5A72"><div style="width:156px;height:132px;border-radius:24px;background:{bg};display:flex;align-items:center;justify-content:center"><svg width="140" viewBox="0 0 120 80" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">{body}</svg></div>{name}</div>'
html = '<!doctype html><meta charset="utf-8"><body style="margin:0;padding:24px;background:#FBF7F4;--text:#22223B;--surface:#FBF7F4"><div style="display:flex;gap:16px;flex-wrap:wrap">'
html += "".join(tile(b, n) for n, b in V.values())
html += "".join(tile(ref[k], k, "#DDD5E0") for k in ["muffin", "kuchen", "eis", "keks"]) + "</div>"
open("dessert.html", "w").write(html)
