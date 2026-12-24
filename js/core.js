// Pure logic without DOM: ingredient parsing, scaling, matching, merging. Tested in tests/core.test.mjs.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const now = () => new Date().toISOString();

export const emptyData = () => ({ version: 1, recipes: [], books: [], bundles: [], pantry: [], shopping: [], shopLists: [], shopOrder: { keys: [], updatedAt: '' }, staples: { list: DEFAULT_STAPLES.slice(), updatedAt: '' } });
export const DEFAULT_STAPLES = ['Salz', 'Pfeffer', 'Öl', 'Olivenöl', 'Wasser', 'Zucker'];

// the units offered in the recipe form, in the order of the dropdown (metric, spoons, pieces, US)
export const UNIT_GROUPS = [
  ['metric', ['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l']],
  ['spoons', ['TL', 'EL', 'Msp.', 'Prise', 'Tropfen', 'Spritzer']],
  ['pieces', ['Stk.', 'Zehe', 'Scheibe', 'Bund', 'Zweig', 'Blatt', 'Stange', 'Handvoll', 'Würfel', 'Dose', 'Pck.', 'Becher', 'Glas', 'Tasse']],
  ['us', ['cup', 'tbsp', 'tsp', 'fl oz', 'oz', 'lb', 'pt', 'qt', 'stick', 'pinch', 'dash']],
];
const UNIT_ALIAS = {
  gramm: 'g', gr: 'g', kilo: 'kg', kilogramm: 'kg', milliliter: 'ml', liter: 'l', el: 'EL', essl: 'EL', esslöffel: 'EL', tl: 'TL', teel: 'TL', teelöffel: 'TL',
  msp: 'Msp.', messerspitze: 'Msp.', prisen: 'Prise', tropfen: 'Tropfen', spritzer: 'Spritzer', stück: 'Stk.', stk: 'Stk.', st: 'Stk.',
  zehen: 'Zehe', scheiben: 'Scheibe', stängel: 'Stängel', stiele: 'Stiel', stiel: 'Stiel', bünde: 'Bund', zweige: 'Zweig', blätter: 'Blatt', stangen: 'Stange', dosen: 'Dose',
  packung: 'Pck.', packungen: 'Pck.', pck: 'Pck.', pkg: 'Pck.', päckchen: 'Pck.', tassen: 'Tasse', gläser: 'Glas',
  cups: 'cup', tablespoon: 'tbsp', tablespoons: 'tbsp', teaspoon: 'tsp', teaspoons: 'tsp', ounce: 'oz', ounces: 'oz', pound: 'lb', pounds: 'lb', lbs: 'lb',
  pfund: 'lb', pint: 'pt', pints: 'pt', quart: 'qt', quarts: 'qt', sticks: 'stick',
};
for (const [, list] of UNIT_GROUPS) for (const u of list) UNIT_ALIAS[u.toLowerCase().replace(/\.$/, '')] = u;
// "el", "Esslöffel", "Stück" → "EL", "EL", "Stk."; unknown units stay as written
export const normalizeUnit = (u) => UNIT_ALIAS[String(u ?? '').trim().toLowerCase().replace(/\.$/, '')] || String(u ?? '').trim();
const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

// amount field of the form: "500", "0,5", "1/2", "2 1/2", "1½", "½" → number; empty or unreadable → null
export function parseAmount(text) {
  const s = String(text ?? '').trim();
  let m;
  if ((m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)) && Number(m[3])) return Number(m[1] || 0) + Number(m[2]) / Number(m[3]);
  if ((m = s.match(/^(\d+(?:[.,]\d+)?)?\s*([½¼¾⅓⅔⅛])?$/)) && (m[1] || m[2])) return Number((m[1] || '0').replace(',', '.')) + (m[2] ? FRACTIONS[m[2]] : 0);
  return null;
}

// "2-3", "2 – 3", "1/2 bis 1" → { amount, amountMax }; a single amount (or none) has no amountMax
export function parseRange(text) {
  const m = String(text ?? '').match(/^(.+?)\s*(?:-|–|—|bis)\s*(.+)$/);
  const a = m && parseAmount(m[1]);
  const b = m && parseAmount(m[2]);
  return a !== null && b !== null && b > a ? { amount: a, amountMax: b } : { amount: parseAmount(text) };
}

// "400 ml Kokosmilch" → { amount: 400, unit: 'ml', name: 'Kokosmilch' }; accepts "1/2", "1,5", "1½", "½", bullets.
// "Wasser 200 ml", "Fischsauce 2 EL (vegan: Salz)": amount after the name, as cookbooks print it in columns →
// "200 ml Wasser". Only with a known unit after the number: "Mehl Type 405" and "Gewürz Nr 5" stay as written
function trailingAmount(s) {
  const m = s.match(/^(.+?)\s+((?:\d+(?:[.,]\d+)?|\d+\s*\/\s*\d+|[½¼¾⅓⅔⅛])(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)(?:\s*([A-Za-zÄÖÜäöüß]+)\.?)?\s*(\([^()]*\))?$/);
  if (!m || /[\d\-–/]\s*$/.test(m[1])) return null; // "Chili 1 TL - 1 EL": two amounts, leave as written
  if (m[3] && !UNIT_ALIAS[m[3].toLowerCase()] && !UNIT_ALIAS[m[3].toLowerCase().replace(/\.$/, '')]) return null;
  if (!m[3]) return null;
  return parseIngredient(`${m[2]} ${m[3] || ''} ${m[1]}${m[4] ? ' ' + m[4] : ''}`.replace(/\s+/g, ' '), true);
}

export function parseIngredient(line, noTrailing = false) {
  let s = String(line).trim().replace(/^[-*•·]\s*/, '');
  if (!s) return null;
  if (!noTrailing && !/^[\d½¼¾⅓⅔⅛]/.test(s)) { const t = trailingAmount(s); if (t) return t; }
  let amount = null;
  let max = null;
  let m;
  if ((m = s.match(/^(\d+)\s*\/\s*(\d+)\s*/))) {
    amount = Number(m[1]) / Number(m[2]);
  } else if ((m = s.match(/^(\d+(?:[.,]\d+)?)\s*([½¼¾⅓⅔⅛])?(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*/))) {
    amount = Number(m[1].replace(',', '.')) + (m[2] ? FRACTIONS[m[2]] : 0);
    if (m[3] && Number(m[3].replace(',', '.')) > amount) max = Number(m[3].replace(',', '.'));
  } else if ((m = s.match(/^([½¼¾⅓⅔⅛])\s*/))) {
    amount = FRACTIONS[m[1]];
  }
  if (m) s = s.slice(m[0].length);
  let unit = '';
  const u = s.match(/^([A-Za-zÄÖÜäöüß]+)\.?(\s+|$)/);
  if (amount !== null && u && UNIT_ALIAS[u[1].toLowerCase()]) {
    unit = normalizeUnit(u[1]);
    s = s.slice(u[0].length);
  }
  const name = s.trim();
  if (!name) return { amount: null, unit: '', name: String(line).trim() };
  return { amount, unit, name, ...(max !== null ? { amountMax: max } : {}) };
}

export function formatAmount(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  if (n > 0 && n < 0.095) return String(Math.max(0.01, Number(n.toFixed(2)))).replace('.', ','); // not "0" when scaled far down
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  const sym = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']].find(([v]) => Math.abs(frac - v) < 0.02);
  if (frac < 0.02) return String(whole);
  if (sym && n < 10) return (whole ? whole : '') + sym[1];
  return String(n < 10 ? Number(n.toFixed(1)) : Math.round(n)).replace('.', ',');
}

// "2", "2–3"
export const formatRange = (ing, factor = 1) => formatAmount(ing.amount * factor) + (ing.amountMax ? `–${formatAmount(ing.amountMax * factor)}` : '');

// "500 g", "2–3 Stk." – an amount without unit counts pieces
// units are stored in the singular; shown in the plural above 1 ("3 Blätter", "1½ Zehen"). Abbreviations and
// units that do not change (Bund, Becher, Würfel, Stängel …) are not listed
const PLURAL = { Zehe: 'Zehen', Scheibe: 'Scheiben', Zweig: 'Zweige', Blatt: 'Blätter', Stange: 'Stangen', Dose: 'Dosen', Tasse: 'Tassen',
  Glas: 'Gläser', Prise: 'Prisen', Stiel: 'Stiele', cup: 'cups', stick: 'sticks', pinch: 'pinches', dash: 'dashes' };

export function formatIngredient(ing, factor = 1) {
  const has = ing.amount !== null && ing.amount !== undefined;
  const unit = normalizeUnit(ing.unit) || (has ? 'Stk.' : '');
  const many = has && (ing.amountMax ?? ing.amount) * factor > 1;
  return [has ? formatRange(ing, factor) : '', (many && PLURAL[unit]) || unit].filter(Boolean).join(' ');
}

// --- matching "what can I cook" ---

const SYNONYMS = {
  lauchzwiebel: 'frühlingszwiebel', schalotte: 'zwiebel', hühnchen: 'hähnchen', huhn: 'hähnchen', hähnchenbrust: 'hähnchen',
  paradeiser: 'tomate', erdapfel: 'kartoffel', schlagsahne: 'sahne', obers: 'sahne', topfen: 'quark', karfiol: 'blumenkohl',
  porree: 'lauch', knoblauchzehe: 'knoblauch', paprikaschote: 'paprika', zucchino: 'zucchini', limone: 'limette', zitronegras: 'zitronengras',
};

const stem = (w) => (w.length > 4 ? w.replace(/(en|n|e|s)$/, '') : w);
// look synonyms up by stem, so plural and singular both hit ("Lauchzwiebeln" → frühlingszwiebel)
const SYN_STEM = Object.fromEntries(Object.entries(SYNONYMS).map(([k, v]) => [stem(k), stem(v)]));

export function terms(name) {
  return String(name).toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-zäöüß ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !['frisch', 'frische', 'frischer', 'gehackt', 'gehackte', 'klein', 'kleine', 'große', 'groß', 'rot', 'rote', 'grün', 'grüne', 'oder', 'und', 'nach', 'geschmack', 'etwas'].includes(w))
    .map((w) => SYN_STEM[stem(w)] || stem(w));
}

// Does a pantry entry ("Zwiebeln") cover an ingredient ("1 rote Zwiebel", "Frühlingszwiebeln")?
// German compounds put the head noun last, so a long pantry stem may sit inside an ingredient word.
export function covers(pantryName, ingredientName) {
  const p = terms(pantryName);
  const ing = terms(ingredientName);
  if (!p.length || !ing.length) return false;
  return p.every((pt) => ing.some((it) => it === pt || it.startsWith(pt) || (pt.length >= 4 && it.includes(pt))));
}

export function checkRecipe(recipe, pantryNames, staples) {
  const have = [];
  const missing = [];
  for (const ing of recipe.ingredients || []) {
    const ok = staples.some((s) => covers(s, ing.name)) || pantryNames.some((p) => covers(p, ing.name));
    (ok ? have : missing).push(ing);
  }
  return { have, missing };
}

// Recipes sorted into "ready now" and "with a small purchase" (1–2 missing); a recipe needs at least one pantry hit.
export function suggest(recipes, pantryNames, staples, maxMissing = 2) {
  const now_ = [];
  const soon = [];
  if (!pantryNames.length) return { now: now_, soon };
  for (const r of recipes) {
    if (r.deleted || !(r.ingredients || []).length) continue;
    const hits = (r.ingredients || []).filter((ing) => pantryNames.some((p) => covers(p, ing.name))).length;
    if (!hits) continue;
    const { missing } = checkRecipe(r, pantryNames, staples);
    if (missing.length === 0) now_.push({ recipe: r, missing, hits });
    else if (missing.length <= maxMissing) soon.push({ recipe: r, missing, hits });
  }
  const order = (a, b) => a.missing.length - b.missing.length || b.hits - a.hits || a.recipe.title.localeCompare(b.recipe.title, 'de');
  return { now: now_.sort(order), soon: soon.sort(order) };
}

// --- comparing the variants of one dish: the same ingredient of every recipe in one row ---

// heads too broad to match by word ending: "Chiliöl" is no "Öl", "Sojabohnen" are no "schwarze Bohnen"
const BROAD = new Set(['öl', 'ei', 'eis', 'reis', 'sauce', 'paste', 'saft', 'brühe', 'milch', 'pulver', 'stärke', 'bohnen', 'zwiebel', 'kartoffel', 'butter',
  'essig', 'käse', 'zucker', 'mehl', 'pfeffer', 'fleisch', 'nuss', 'wurzel', 'blätter', 'samen', 'creme', 'wein', 'brot', 'kohl', 'lauch'].map(stem));

// the noun that names an ingredient, as a stem: "frischer Ingwer, gerieben" → ingwer. German nouns are capitalised
// and the last one is the head; hyphenated compounds count as one word ("Thai-Chili-Paste" → thaichilipaste)
function headNoun(text, needNoun = false) {
  const s = text.replace(/^\s*oder\s+/, '').replace(/\bSaft\s+(?:von|einer|eines)\s+(?:[\d½¼]+\s+|einer\s+)?(\p{L}+?)n?(?=[\s,]|$)/u, '$1nsaft')
    .split(/[,;+/]|\s(?:zum|zur|nach|oder|und|aus|für|in|mit|ohne|von|Type?)\s/)[0];
  const nouns = s.match(/(?<![\p{L}-])\p{Lu}[\p{L}-]*/gu) || (needNoun ? [] : s.match(/\p{L}[\p{L}-]*/gu)) || [];
  if (!nouns.length) return '';
  const w = nouns[nouns.length - 1].toLowerCase().replace(/-/g, '').replace(/so(ß|ss)e/, 'sauce').replace(/^(?:thai)?(?:süß)?(?=chili)/, '').replace('pfefferkorn', 'pfeffer').replace(/^rinder?hack(?:fleisch)?$/, 'rindfleisch')
    .replace(/^eier$/, 'ei').replace(/^(?:speise|pflanzen|raps|sonnenblumen)öl$/, 'öl')
    .replace(/^(?:hähnchen|hühner|hühnchen)(?:brust|brüste|keulen?|schenkel|flügel|filets?|brustfilets?)$/, 'hähnchen')
    .replace(/(?<=\p{L}{5})(?:zehen?|stängel|stangen?|knollen?)$/u, '');
  return SYN_STEM[stem(w)] || stem(w);
}

// head noun plus, if there is one, the other name in brackets: "Douchi (fermentierte schwarze Bohnen)"
function nameKeys(name) {
  const inner = (name.match(/\(([^()]*)\)/) || [])[1] || '';
  const alias = /\d|^\s*(?:aus|mit|in|ohne|für|zum|zur|nach)\s/.test(inner) ? '' : headNoun(inner, true);
  return [headNoun(name.replace(/\(.*?\)/g, ' ')) || name.trim().toLowerCase(), alias].filter(Boolean);
}
const endsIn = (a, b) => b.length >= 4 && !BROAD.has(b) && a.endsWith(b);

const ML = { ml: 1, cl: 10, dl: 100, l: 1000, TL: 5, EL: 15, Tasse: 240, cup: 240, tbsp: 15, tsp: 5, 'fl oz': 30, pt: 473, qt: 946 };
const GRAM = { g: 1, kg: 1000, mg: 0.001, oz: 28.35, lb: 453.6 };
const SPOONS = ['TL', 'EL', 'tsp', 'tbsp'];

// different units of the same kind become one: spoons → TL, other volumes → ml, weights → g. Other units stay.
function sameUnits(cells) {
  const all = cells.flat().filter((i) => i.amount !== null && i.amount !== undefined);
  for (const table of [ML, GRAM]) {
    const own = all.filter((i) => normalizeUnit(i.unit) in table);
    const units = new Set(own.map((i) => normalizeUnit(i.unit)));
    if (units.size < 2) continue;
    const to = table === GRAM ? 'g' : [...units].every((u) => SPOONS.includes(u)) ? 'TL' : 'ml';
    for (const i of own) {
      const k = table[normalizeUnit(i.unit)] / table[to];
      i.amount *= k;
      if (i.amountMax) i.amountMax *= k;
      i.unit = to;
    }
  }
}

const unitOf = (i) => normalizeUnit(i.unit) || 'Stk.';

// → { servings, rows, factors, pinned }: every row holds one cell per recipe, a cell the matching ingredients (none = []; two when
// the recipe uses it twice). `index` is the ingredient's place in its recipe. Amounts are scaled to the largest servings (scaling down gives half eggs). What most recipes share comes first.
// pin = { recipe, index, name, unit, amount }: this ingredient gets this amount, and so does the same ingredient of the
// other recipes; each recipe is scaled as a whole. `factors` holds the scaling per recipe, null = no comparable amount
// there, that recipe stays at `servings`. A pin that no longer fits (recipe edited) is ignored: factors = null.
export function compareIngredients(recipes, pin = null) {
  const servings = Math.max(...recipes.map((r) => r.servings || 2));
  const rows = [];
  recipes.forEach((r, n) => {
    const factor = servings / (r.servings || 2);
    for (const [index, ing] of (r.ingredients || []).entries()) {
      const keys = nameKeys(ing.name);
      const row = rows.find((x) => keys.some((k) => x.keys.includes(k)))
        || rows.find((x) => keys.some((k) => x.keys.some((o) => endsIn(k, o) || endsIn(o, k))));
      const scaled = { ...ing, index, amount: (ing.amount ?? null) === null ? null : ing.amount * factor, ...(ing.amountMax ? { amountMax: ing.amountMax * factor } : {}) };
      if (row) { row.keys.push(...keys); row.cells[n].push(scaled); }
      else rows.push({ keys, cells: recipes.map((_, c) => (c === n ? [scaled] : [])) });
    }
  });
  const shared = (cells) => cells.filter((c) => c.length).length;
  const out = rows.map((x) => x.cells).sort((a, b) => shared(b) - shared(a));
  out.filter((c) => shared(c) > 1).forEach(sameUnits);
  const col = pin ? recipes.findIndex((r) => r.id === pin.recipe) : -1;
  const row = col < 0 ? null : out.find((c) => c[col].some((i) => i.index === pin.index));
  const own = row && row[col].find((i) => i.index === pin.index);
  if (!own || !own.amount || own.name !== pin.name || unitOf(own) !== pin.unit) return { servings, rows: out, factors: null, pinned: null };
  const factors = row.map((cell, c) => {
    const sum = c === col ? own.amount : cell.filter((i) => unitOf(i) === pin.unit).reduce((a, i) => a + (i.amount || 0), 0);
    return sum ? pin.amount / sum : null;
  });
  for (const cells of out) {
    cells.forEach((cell, c) => cell.forEach((i) => {
      if (factors[c] === null || (i.amount ?? null) === null) return;
      i.amount *= factors[c];
      if (i.amountMax) i.amountMax *= factors[c];
    }));
  }
  return { servings, rows: out, factors, pinned: row };
}

// --- sync: every list item carries id + updatedAt; deletions stay as tombstones so they win on other devices ---

export function mergeLists(a = [], b = []) {
  const byId = new Map();
  for (const item of [...a, ...b]) {
    const prev = byId.get(item.id);
    if (!prev || (item.updatedAt || '') > (prev.updatedAt || '')) byId.set(item.id, item);
  }
  return [...byId.values()];
}

export function mergeData(local, remote) {
  if (!remote) return local;
  const l = { ...emptyData(), ...local };
  const r = { ...emptyData(), ...remote };
  return {
    version: 1,
    recipes: mergeLists(l.recipes, r.recipes),
    books: mergeLists(l.books, r.books),
    bundles: mergeLists(l.bundles, r.bundles),
    pantry: mergeLists(l.pantry, r.pantry),
    shopping: mergeLists(l.shopping, r.shopping),
    shopLists: mergeLists(l.shopLists, r.shopLists),
    staples: (l.staples.updatedAt || '') >= (r.staples.updatedAt || '') ? l.staples : r.staples,
    shopOrder: (l.shopOrder.updatedAt || '') >= (r.shopOrder.updatedAt || '') ? l.shopOrder : r.shopOrder,
  };
}

export const BOOK_COLORS = ['grape', 'indigo', 'almond', 'lilac', 'rose', 'mist'];
const PRESET = { grape: '#4A4E69', indigo: '#22223B', almond: '#C9ADA7', lilac: '#9A8C98', rose: '#E6D5CF', mist: '#DDD3DA' };
const HEX = /^#[0-9a-fA-F]{6}$/;
const INK = '#22223B', PAPER = '#FFFFFF';

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => {
  const [r, g, b] = rgbOf(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const mix = (hex, to, k) => '#' + rgbOf(hex).map((v, i) => Math.round(v + (rgbOf(to)[i] - v) * k).toString(16).padStart(2, '0')).join('');

// colours of a cookbook: preset name or own "#rrggbb" → background, text colour (the better contrast)
// and a tone of the same colour for the cover icon: lighter on dark covers, darker on light ones
export function bookPalette(color) {
  const bg = HEX.test(color) ? color.toUpperCase() : PRESET[color] || PRESET.grape;
  const dark = contrast(bg, PAPER) > contrast(bg, INK);
  return { bg, fg: dark ? PAPER : INK, tone: dark ? mix(bg, '#FFFFFF', 0.45) : mix(bg, '#000000', 0.3) };
}

// Recipes of a book; cat undefined = whole book, '' = without (existing) category, else that category.
export function recipesIn(recipes, book, cat) {
  const cats = new Set((book.categories || []).map((c) => c.id));
  return recipes.filter((r) => !r.deleted && (r.places || []).some((p) => p.book === book.id && (
    cat === undefined || (cat === '' ? !p.cat || !cats.has(p.cat) : p.cat === cat))));
}

export function togglePlace(places, book, cat) {
  const has = (places || []).some((p) => p.book === book && p.cat === cat);
  return has ? places.filter((p) => !(p.book === book && p.cat === cat)) : [...(places || []), { book, cat }];
}

export const ICON_KEY = /^[a-z][a-z-]{1,23}$/;

// Placeholder icon from tags and title. German compounds end in their head noun ("Kartoffelsalat" is a salad),
// so a word ending in a keyword wins over one starting with it. Tags are read in order (the analyzer puts the
// course first); broad courses only count when nothing more specific matched.
const ICON_WORDS = [
  ['fruehstueck', ['pfannkuchen', 'pancake', 'frühstück', 'brunch', 'porridge', 'müsli', 'granola', 'omelett', 'rührei', 'spiegelei']],
  ['pizza', ['pizza', 'flammkuchen']],
  ['burger', ['burger', 'sandwich', 'fastfood', 'wrap']],
  ['pasta', ['pasta', 'nudel', 'nudeln', 'spaghetti', 'lasagne', 'gnocchi', 'tagliatelle', 'penne', 'ravioli']],
  ['reis', ['reis', 'risotto', 'curry', 'wok', 'paella', 'dal']],
  ['suppe', ['suppe', 'eintopf', 'brühe', 'ramen', 'chili']],
  ['salat', ['salat', 'bowl']],
  ['fisch', ['fisch', 'lachs', 'thunfisch', 'garnele', 'garnelen', 'meeresfrüchte', 'shrimp', 'kabeljau', 'forelle']],
  ['haehnchen', ['hähnchen', 'huhn', 'hühnchen', 'chicken', 'geflügel', 'pute', 'ente']],
  ['steak', ['steak', 'rib', 'ribeye', 'schnitzel', 'kotelett', 'fleisch', 'rind', 'rindfleisch', 'schwein', 'lamm', 'beef', 'braten', 'gulasch', 'hackfleisch']],
  ['sauciere', ['sauce', 'soße', 'dip', 'dressing', 'pesto', 'hummus', 'aufstrich']],
  ['getraenk', ['getränk', 'cocktail', 'smoothie', 'drink', 'limonade', 'saft', 'tee', 'kaffee', 'shake']],
  ['eis', ['eis', 'sorbet', 'gelato', 'eiscreme']],
  ['pudding', ['pudding', 'flan', 'panna', 'cotta']],
  ['dessert', ['dessert', 'mousse', 'creme', 'crème', 'tiramisu', 'trifle', 'parfait']],
  ['muffin', ['muffin', 'muffins', 'cupcake']],
  ['kuchen', ['kuchen', 'torte', 'cheesecake', 'tarte', 'brownie']],
  ['keks', ['keks', 'kekse', 'cookie', 'cookies', 'plätzchen']],
  ['brot', ['brot', 'brötchen', 'baguette', 'focaccia', 'zopf']],
  ['vorspeise', ['vorspeise', 'fingerfood', 'tapas', 'antipasti', 'häppchen']],
  ['beilage', ['beilage', 'gemüse', 'kartoffel', 'kartoffeln', 'pommes']],
];
const ICON_COURSES = [['haube', ['hauptspeise', 'hauptgericht']], ['dessert', ['nachtisch', 'nachspeise', 'süßes']], ['vorspeise', ['snack']], ['brot', ['backwaren']]];
const words = (s) => String(s).toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean);
function iconIn(text, table) {
  const ws = words(text);
  for (const end of [true, false]) {
    for (const [icon, keys] of table) {
      if (ws.some((w) => keys.some((k) => (end ? w.endsWith(k) : w.startsWith(k))))) return icon;
    }
  }
  return null;
}
export function iconFor(recipe, known) {
  const ok = (k) => k && (!known || k in known);
  if (ok(recipe.icon)) return recipe.icon;
  const texts = [...(recipe.tags || []), recipe.title || ''];
  for (const x of texts) { const k = iconIn(x, ICON_WORDS); if (k) return k; }
  for (const x of texts) { const k = iconIn(x, ICON_COURSES); if (k) return k; }
  return 'schuessel';
}

export const PHOTO_PATH = /^photos\/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/;

// One ingredient from any source: "400 ml Kokosmilch", { text, group } (video analyzer) or { amount, unit, name, group }.
function cleanIngredient(i) {
  let out = null;
  if (typeof i === 'string') out = parseIngredient(i);
  else if (i && typeof i === 'object' && typeof i.text === 'string') out = parseIngredient(i.text);
  else if (i && typeof i === 'object') {
    out = { amount: Number.isFinite(i.amount) ? i.amount : null, unit: String(i.unit || ''), name: String(i.name || '') };
    if (out.amount !== null && Number.isFinite(i.amountMax) && i.amountMax > out.amount) out.amountMax = i.amountMax;
    if (out.amount === null && !out.unit) out = trailingAmount(out.name.trim()) || out; // imports before 0.16.2 kept "Wasser 200 ml" as name
  }
  if (out && i && typeof i === 'object' && i.group) out.group = String(i.group);
  return out;
}

// Accepts a Crumbs backup or a bare list of recipes (e.g. from the video analyzer); returns clean data or throws.
export function normalizeImport(raw) {
  const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const data = Array.isArray(obj) ? { recipes: obj } : obj;
  if (!data || typeof data !== 'object' || !Array.isArray(data.recipes || [])) throw new Error('format');
  const stamp = now();
  const clean = (list, fn) => (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object').map(fn);
  return {
    version: 1,
    recipes: clean(data.recipes, (r) => ({
      id: String(r.id || uid()),
      title: String(r.title || 'Ohne Titel'),
      time: String(r.time || ''),
      servings: Number(r.servings) > 0 ? Number(r.servings) : 2,
      tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
      sourceUrl: String(r.sourceUrl || r.url || ''),
      ingredients: (Array.isArray(r.ingredients) ? r.ingredients : []).map(cleanIngredient).filter((i) => i && i.name),
      steps: (Array.isArray(r.steps) ? r.steps : []).map(String).filter(Boolean),
      notes: String(r.notes || ''),
      // only a file inside the data repo's photos/ folder; anything else (URLs, ../) is dropped
      ...(typeof r.photo === 'string' && PHOTO_PATH.test(r.photo) ? { photo: r.photo } : {}),
      // placeholder icon picked by hand (0.12.0); any short slug survives, so icons of newer versions are kept
      ...(typeof r.icon === 'string' && ICON_KEY.test(r.icon) ? { icon: r.icon } : {}),
      // where the recipe sits: any number of { book, cat }; cat '' = in the book without a category
      places: (Array.isArray(r.places) ? r.places : []).filter((x) => x && typeof x.book === 'string' && x.book)
        .map((x) => ({ book: String(x.book), cat: typeof x.cat === 'string' ? x.cat : '' })),
      // variants of the same dish share a bundle id (see bundles)
      ...(typeof r.bundle === 'string' && r.bundle ? { bundle: r.bundle } : {}),
      createdAt: String(r.createdAt || stamp),
      updatedAt: String(r.updatedAt || stamp),
      ...(r.deleted ? { deleted: true } : {}),
    })),
    pantry: clean(data.pantry, (p) => ({ id: String(p.id || uid()), name: String(p.name || ''), updatedAt: String(p.updatedAt || stamp), ...(p.deleted ? { deleted: true } : {}) })),
    books: clean(data.books, (b) => ({
      id: String(b.id || uid()),
      title: String(b.title || 'Kochbuch'),
      color: BOOK_COLORS.includes(b.color) || HEX.test(b.color) ? b.color : BOOK_COLORS[0],
      ...(typeof b.photo === 'string' && PHOTO_PATH.test(b.photo) ? { photo: b.photo } : {}),
      ...(typeof b.icon === 'string' && ICON_KEY.test(b.icon) ? { icon: b.icon } : {}),
      categories: (Array.isArray(b.categories) ? b.categories : []).filter((c) => c && typeof c === 'object')
        .map((c) => ({ id: String(c.id || uid()), title: String(c.title || '') })).filter((c) => c.title),
      createdAt: String(b.createdAt || stamp),
      updatedAt: String(b.updatedAt || stamp),
      ...(b.deleted ? { deleted: true } : {}),
    })),
    // a bundle groups variants of one dish: its own title, notes and the favourite variant
    bundles: clean(data.bundles, (v) => ({
      id: String(v.id || uid()),
      title: String(v.title || 'Gericht'),
      notes: String(v.notes || ''),
      favorite: typeof v.favorite === 'string' ? v.favorite : '',
      createdAt: String(v.createdAt || stamp),
      updatedAt: String(v.updatedAt || stamp),
      ...(v.deleted ? { deleted: true } : {}),
    })),
    shopping: clean(data.shopping, (s) => ({
      id: String(s.id || uid()), name: String(s.name || ''), qty: String(s.qty || ''), recipeId: s.recipeId ? String(s.recipeId) : null,
      done: !!s.done, list: typeof s.list === 'string' ? s.list : '', ...(Number.isFinite(s.order) ? { order: s.order } : {}),
      updatedAt: String(s.updatedAt || stamp), ...(s.deleted ? { deleted: true } : {}),
    })),
    // one list per shop (0.16.0); an item whose list is gone shows in the general list
    shopLists: clean(data.shopLists, (l) => ({
      id: String(l.id || uid()), title: String(l.title || 'Liste'), ...(Number.isFinite(l.order) ? { order: l.order } : {}), createdAt: String(l.createdAt || stamp),
      updatedAt: String(l.updatedAt || stamp), ...(l.deleted ? { deleted: true } : {}),
    })),
    // order of the cards on the shopping page (0.19.2): 'recipe:<id>', 'other', 'gone', 'list:<id>'; newest order wins
    shopOrder: data.shopOrder && Array.isArray(data.shopOrder.keys)
      ? { keys: data.shopOrder.keys.map(String).slice(0, 500), updatedAt: String(data.shopOrder.updatedAt || stamp) }
      : { keys: [], updatedAt: '' },
    staples: data.staples && Array.isArray(data.staples.list)
      ? { list: data.staples.list.map(String), updatedAt: String(data.staples.updatedAt || stamp) }
      : { list: DEFAULT_STAPLES.slice(), updatedAt: '' },
  };
}

export function sourceLabel(url) {
  if (!url) return '';
  if (/instagram\.com/i.test(url)) return 'Instagram';
  if (/youtu\.?be/i.test(url)) return 'YouTube';
  if (/tiktok\.com/i.test(url)) return 'TikTok';
  return 'Web';
}

// --- sending to another Crumbs user: a file with copies. The receiver gets fresh ids, so nothing of theirs is overwritten
// and sending the same recipe twice gives two copies (like sending a document twice). Photos travel as data URLs. ---

// book: the book being sent (or null for single recipes); cat: undefined = whole book, '' = without category, else one category
export function makeShare(recipes, book = null, cat = undefined) {
  const cats = !book ? [] : cat === undefined ? book.categories : book.categories.filter((c) => c.id === cat);
  const sent = new Set(cats.map((c) => c.id));
  return {
    app: 'Crumbs', kind: 'share', version: 1,
    books: book ? [{ id: book.id, title: book.title, color: book.color, ...(book.icon ? { icon: book.icon } : {}), categories: cats.map((c) => ({ id: c.id, title: c.title })) }] : [],
    recipes: recipes.map((r) => ({
      id: r.id, title: r.title, time: r.time, servings: r.servings, tags: r.tags, sourceUrl: r.sourceUrl,
      ingredients: r.ingredients, steps: r.steps, notes: r.notes, ...(r.photo ? { photo: r.photo } : {}), ...(r.icon ? { icon: r.icon } : {}),
      places: !book ? [] : [...new Set((r.places || []).filter((p) => p.book === book.id).map((p) => (sent.has(p.cat) ? p.cat : '')))]
        .map((c) => ({ book: book.id, cat: c })),
    })),
  };
}

const PHOTO_DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// returns null when the file is no share (then it may be a backup); throws on broken JSON
export function unpackShare(raw) {
  const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!obj || obj.kind !== 'share') return null;
  const data = normalizeImport({ recipes: obj.recipes, books: obj.books }); // same sanitizing as every import
  const stamp = now();
  const ids = new Map();
  const fresh = (key) => (ids.has(key) || ids.set(key, uid()), ids.get(key));
  const books = data.books.filter((b) => !b.deleted).map((b) => ({
    ...b, id: fresh(`b:${b.id}`), categories: b.categories.map((c) => ({ ...c, id: fresh(`c:${b.id}:${c.id}`) })), createdAt: stamp, updatedAt: stamp,
  }));
  const photos = {};
  const recipes = data.recipes.filter((r) => !r.deleted).map((r) => {
    const { photo, ...rest } = r;
    const id = fresh(`r:${r.id}`);
    const src = photo && obj.photos && obj.photos[photo];
    if (typeof src === 'string' && PHOTO_DATA.test(src)) photos[id] = src;
    const places = r.places.filter((p) => ids.has(`b:${p.book}`))
      .map((p) => ({ book: ids.get(`b:${p.book}`), cat: ids.get(`c:${p.book}:${p.cat}`) || '' }));
    return { ...rest, id, places, createdAt: stamp, updatedAt: stamp };
  });
  return { recipes, books, photos };
}
