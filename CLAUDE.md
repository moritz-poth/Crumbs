# Crumbs – notes for Claude

Recipe PWA for the user (German UI only for now; strings in `js/i18n.js`, `t()` escapes every interpolated value).
Plain HTML/CSS/ES modules, no build step, hosted on GitHub Pages. Data: localStorage, optional sync to `crumbs.json`
in a private GitHub repo via the contents API (fine-grained token, Contents RW). Merge = per item by `updatedAt`,
deletions are tombstones (`deleted: true`).

- Look: mockup variant A with system font, palette 1 "Seashell & Indigo" (CSS variables in `css/app.css`).
  Canvas: https://claude.ai/artifact/9KXLjvfUEVaQZFWJ7T4H8e
- Icon: `design/icon/` (`make_icon.py` generates everything; crumbs = user's ink sketch, keep them as drawn).
- Every user value that reaches HTML goes through `esc()` or `t()` – imports are untrusted.
- Bump `VERSION` in `sw.js` and `js/app.js` on every release, otherwise phones keep old files.
- Tests: `npm test` (core logic + fake GitHub API). Visual check: headless Chrome screenshots at 390×844 and 1280×800.
- Commit/push only when the user asks; identity moritz-poth <mail@moritz-poth.com>.
