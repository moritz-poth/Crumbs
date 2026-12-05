# Crumbs – App-Icon

Pages of the recipe collection fanned behind a bowl; ink crumbs lie left and right of it.
Thin ink line in Space Indigo `#22223B` on Seashell `#F2E9E4` (palette 1). Pastels `#E6D5CF`, `#DDD3DA`, paper `#FBF7F4`.

`make_icon.py` writes every SVG master; PNGs are rendered from them.

| File | Use |
|---|---|
| `crumbs-icon.svg`, `crumbs-icon-1024.png` | rounded tile – README, About, presentations |
| `crumbs-icon-square.svg` | full-bleed square – iOS/macOS round the corners themselves |
| `crumbs-icon-maskable.svg` | content at 80 % – Android/PWA maskable safe zone |
| `crumbs-icon-mark.svg` | motif without tile, transparent |
| `crumbs-favicon.svg` | small-size cut for 16–48 px: heavier line, no text lines, one crumb per side |
| `web/` | favicon.ico/.svg/16/32/48, apple-touch-icon (180), icon-192/512, maskable-512, site.webmanifest, head-snippet.html |

Rules: keep the crumbs as drawn (hollow soft triangle, small arc, dot); crumbs always relate to something (here: beside the bowl, on the bowl's baseline). Below 64 px use the small-size cut.
