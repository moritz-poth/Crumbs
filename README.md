# Crumbs

Your recipe collection for iPhone and Mac – with "What can I cook?" and a shopping list you tick off like in Notes.

If you use Crumbs and like it, I would be glad if you [bought me a coffee](https://buymeacoffee.com/moritzpoth).

Crumbs is a web app (PWA): open it in Safari and add it to the Home Screen (iPhone) or the Dock (Mac). The interface is German for now; all texts live in `js/i18n.js`, so more languages can follow.

## Features
- Recipe collection with search, tags and a filter for recipes from Instagram/YouTube
- **Kochbücher** (cookbooks) with their own categories; a recipe can sit in several books
- Recipe view with servings scaling; with your pantry filled in it marks what is missing
- **Was koche ich?** – list what you have; Crumbs suggests recipes that work now or need one or two extra items
- **Einkauf** – shopping list grouped by recipe plus your own items, tick off with a tap
- Works offline; optional sync between devices through a private GitHub repo
- Photos and ingredient groups ("Für die Sauce:") – recipes from the video analyzer arrive with both
- Export / import of everything as one JSON file
- A recipe as a PDF (A4, photo, ingredients and steps side by side) – on iPhone through the share sheet
- Send a recipe, a cookbook or one category to another Crumbs user as a file (AirDrop, Messages, Mail); the receiver opens it under Settings and gets copies, photos included

## Sync between iPhone and Mac
1. On GitHub create a **private** repository, e.g. `CrumbsData` (empty is fine).
2. Create a *fine-grained personal access token*: Repository access → only `CrumbsData`; Permissions → Contents: **Read and write**.
3. In Crumbs → Einstellungen → Sync mit GitHub enter your GitHub name, the repo and the token. Do this once on every device.

The data lives in `crumbs.json` in that repo; every change is a commit, so GitHub keeps the full history. The token stays in the browser storage of that device only – anyone using your unlocked device can reach that one repo, nothing else.

## Development
No build step. Serve the folder (`python3 -m http.server`) and open it. Tests: `npm test` (Node 20+).

## License
GPL-3.0-or-later. Free software, without any warranty.
