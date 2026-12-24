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
- New data fields: an older app version drops fields it does not know when it normalizes and syncs back
  (data loss). Ship the app version that understands a field first, let every device update, only then write it.
- Video analyzer (~/Documents/GitHub/VideoAnalyzer, `to_crumbs`) writes recipes with id `va-<video id>`,
  ingredients as `{ text, group }` (parsed by `normalizeImport`) and photos to `photos/va-<id>.jpg` in the data repo.
  Photos load via the contents API with the token and are cached in Cache Storage `crumbs-photos`.
- PDF export: `js/pdf.js` writes the PDF itself (Helvetica/WinAnsi, JPEG photo cut to 8:5, columns flow onto
  further pages); `window.print()` is not used because it fails in iOS home-screen apps. Widths come from canvas
  `measureText` (Arial = Helvetica metrics). Delivery via `saveFile()`: share sheet on touch devices, download on the Mac.
- Sending: `makeShare`/`unpackShare` in `core.js`. File = JSON `{ kind: 'share', recipes, books, photos: { path: dataURL } }`.
  The receiver gets fresh ids (copies, never overwrites own data); photos are re-encoded through a canvas and uploaded
  only if sync is set up. Links were ruled out: on iOS they open Safari, whose storage is not the home-screen app's.
- Recipe form: ingredients as rows (product · unit dropdown from `UNIT_GROUPS` · amount via `parseAmount`), the empty
  last row grows a new one while typing; group rows keep `group`. An amount without unit is saved/shown as "Stk.".
  Units are normalized with `normalizeUnit` ("el" → "EL"). Steps: one numbered field each, Enter confirms and opens the next.
- Cookbooks (0.8.0): `color` is a preset name or an own `#rrggbb`; `photo` = cover in `photos/` (via `setBookPhoto`).
  `bookPalette()` gives background, readable text colour and a tone for the steaming-pot placeholder.
  Older versions (< 0.8.0) reset own colours to grape and drop `photo` when they sync – update all devices first.
- Start page (0.11.0) lists all recipes; the chip "Nicht in einem Buch" (only when books exist) hides those in a cookbook (a place whose book is deleted does not count). Search looks
  through all recipes. Tags of imported recipes come from the VideoAnalyzer (`classify`): course from a fixed list,
  kind of dish, cuisine – in that order, stored in the existing `tags` field.
- Variants (0.10.0): `bundles` = `{ id, title, notes, favorite }` (own collection, merged like books), a recipe in one carries
  `bundle: <id>`. Lists show the variants of one bundle as one stacked card (`#/v/<id>`: columns side by side, favourite
  first, "Als Vorlage" copies a variant into the bundle). Shares leave bundles out. Older versions (< 0.10.0) drop both
  when they sync – update all devices before bundling. The VideoAnalyzer keeps `bundle` when it re-sends a recipe.
- Comparing variants (0.20.0): button on the variants page (`ui.compare`, view state only, nothing saved).
  `compareIngredients()` in `core.js` scales to the largest servings of the variants, puts ingredients with the same head noun
  in one row and unifies units per row; the columns share the rows through CSS subgrid.
  Tapping an amount sets it (0.21.0, `ui.pin`, view state only): every recipe is scaled so that this ingredient has that
  amount; a recipe without a comparable amount stays at the common servings and says so.
- Placeholder icons (0.12.0): `js/icons.js` (23 ink icons, drawn on the canvas boards "Rezept-Icons", generator in
  `design/recipe-icons/`). `iconFor()` in `core.js` picks one from tags and title (compound words: the last part wins),
  a recipe may carry `icon: <key>` chosen in the form ("Bild ohne Foto"). Older versions (< 0.12.0) drop `icon`
  when they sync – update all devices before picking icons by hand.
  Cookbooks may carry `icon` too (0.13.0, book form; default the pot). Versions < 0.13.0 drop a book's `icon`.
  Photos are added and removed only in the edit forms, not on the recipe page.
- Amount ranges (0.15.0): an ingredient may carry `amountMax` (> amount), shown "2–3", scaled with servings;
  the shopping list takes the upper end. Versions < 0.15.0 drop `amountMax` – update all devices before entering ranges.
- Shop lists (0.16.0): `shopLists` = `{ id, title, createdAt }` (one per shop, merged like books); a shopping item carries
  `list` ('' = general list, grouped by recipe as before) and `order` (manual place). Since 0.18.0 no edit mode: circle =
  done, tap the name = inline fields for name + amount (blur/Enter saves, Escape cancels; `ui.shopEditing`), × deletes
  with undo, tap a list title = rename, its × deletes the list (items go back to Sonstiges). Moving rows uses SortableJS
  (`js/vendor/sortable.esm.js`, MIT, 1.15.7, vendored for offline use; `initShopSort()` after each render, group 'shop',
  hold 300 ms on touch, `forceFallback`), `S.moveShopping` stores list + order. Store-driven redraws wait while editing
  or dragging. Versions < 0.16.0 drop `list`, `order` and `shopLists` when they sync – update all devices first.
- No history entries (0.18.1): every page change goes through `go()` = `location.replace`, a window click handler does the same for `<a href="#…">`. The back swipe (iPhone) / two-finger swipe (Mac) then has nothing to go back to – use `go()`, never `location.hash =`.
- Card order + list delete (0.19.2): `shopOrder` = `{ keys, updatedAt }` (keys 'recipe:<id>', 'other', 'gone', 'list:<id>'; newest wins like `staples`) – every card on the shopping page is dragged by its title. Versions < 0.19.2 drop it (default order: recipes, Sonstiges, own lists). Deleting a list with items asks inline: items to Sonstiges (recipeId cleared) or deleted with it.
