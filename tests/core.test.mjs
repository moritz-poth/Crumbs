import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIngredient, parseRange, formatIngredient, formatAmount, covers, checkRecipe, suggest, mergeData, normalizeImport, sourceLabel, iconFor, makeShare, compareIngredients } from '../js/core.js';
import { ICONS } from '../js/icons.js';
import { de } from '../js/i18n.js';

test('parseIngredient reads amounts, units and names', () => {
  assert.deepEqual(parseIngredient('400 ml Kokosmilch'), { amount: 400, unit: 'ml', name: 'Kokosmilch' });
  assert.deepEqual(parseIngredient('1/2 TL Salz'), { amount: 0.5, unit: 'TL', name: 'Salz' });
  assert.deepEqual(parseIngredient('1,5 kg Kartoffeln'), { amount: 1.5, unit: 'kg', name: 'Kartoffeln' });
  assert.deepEqual(parseIngredient('1½ EL. Butter'), { amount: 1.5, unit: 'EL', name: 'Butter' });
  assert.deepEqual(parseIngredient('½ Spitzkohl'), { amount: 0.5, unit: '', name: 'Spitzkohl' });
  assert.deepEqual(parseIngredient('- 2 Zwiebeln'), { amount: 2, unit: '', name: 'Zwiebeln' });
  assert.deepEqual(parseIngredient('Salz nach Geschmack'), { amount: null, unit: '', name: 'Salz nach Geschmack' });
  assert.deepEqual(parseIngredient('2-3 Knoblauchzehen'), { amount: 2, unit: '', name: 'Knoblauchzehen', amountMax: 3 });
  assert.deepEqual(parseIngredient('2 Liter Hafermilch'), { amount: 2, unit: 'l', name: 'Hafermilch' });
  assert.equal(parseIngredient('   '), null);
});

test('formatAmount prints friendly numbers', () => {
  assert.equal(formatAmount(400), '400');
  assert.equal(formatAmount(0.5), '½');
  assert.equal(formatAmount(1.5), '1½');
  assert.equal(formatAmount(2.4), '2,4');
  assert.equal(formatAmount(37.5), '38');
  assert.equal(formatAmount(null), '');
});

test('covers matches German plurals, compounds and synonyms', () => {
  assert.ok(covers('Zwiebeln', '1 rote Zwiebel'));
  assert.ok(covers('Zwiebel', 'Frühlingszwiebeln'));
  assert.ok(covers('Hähnchen', 'Hähnchenschenkel'));
  assert.ok(covers('Huhn', 'Hähnchenbrust'));
  assert.ok(covers('Tomaten', 'Tomate'));
  assert.ok(covers('Eier', 'Eier'));
  assert.ok(!covers('Ei', 'Reis'));
  assert.ok(!covers('Reis', 'Eier'));
  assert.ok(covers('Lauchzwiebeln', 'Frühlingszwiebel'));
});

const curry = { id: 'c', title: 'Rotes Curry', ingredients: ['600 g Hähnchenschenkel', '½ Spitzkohl', '400 ml Kokosmilch', '2 EL Rote Currypaste', '1 TL Salz'].map(parseIngredient) };
const rice = { id: 'r', title: 'Gebratener Reis', ingredients: ['250 g Reis', '2 Eier', '1 Zwiebel', '2 EL Öl'].map(parseIngredient) };
const cake = { id: 'k', title: 'Kuchen', ingredients: ['200 g Mehl', '3 Eier', '100 g Butter', '1 Prise Salz', '50 g Mandeln', '1 Zitrone'].map(parseIngredient) };

test('checkRecipe separates have and missing, staples count as present', () => {
  const { have, missing } = checkRecipe(curry, ['Hähnchen', 'Spitzkohl'], ['Salz']);
  assert.deepEqual(missing.map((i) => i.name), ['Kokosmilch', 'Rote Currypaste']);
  assert.equal(have.length, 3);
});

test('suggest sorts ready recipes and small-purchase recipes', () => {
  const s = suggest([curry, rice, cake, { ...rice, id: 'x', deleted: true }], ['Hähnchen', 'Spitzkohl', 'Reis', 'Eier', 'Zwiebeln'], ['Salz', 'Öl']);
  assert.deepEqual(s.now.map((x) => x.recipe.id), ['r']);
  assert.deepEqual(s.soon.map((x) => x.recipe.id), ['c']);
  assert.deepEqual(suggest([curry], [], ['Salz']), { now: [], soon: [] });
});

test('mergeData keeps the newer item and keeps deletions', () => {
  const local = { recipes: [{ id: 'a', title: 'A neu', updatedAt: '2026-12-05T10:00:00Z' }, { id: 'b', title: 'B', updatedAt: '2026-12-05T09:00:00Z', deleted: true }], pantry: [], shopping: [] };
  const remote = { recipes: [{ id: 'a', title: 'A alt', updatedAt: '2026-12-05T08:00:00Z' }, { id: 'b', title: 'B', updatedAt: '2026-12-05T08:00:00Z' }, { id: 'c', title: 'C', updatedAt: '2026-12-05T08:00:00Z' }], pantry: [], shopping: [] };
  const m = mergeData(local, remote);
  const byId = Object.fromEntries(m.recipes.map((r) => [r.id, r]));
  assert.equal(byId.a.title, 'A neu');
  assert.equal(byId.b.deleted, true);
  assert.ok(byId.c);
});

test('normalizeImport accepts backups and bare recipe lists, rejects junk', () => {
  const d = normalizeImport(JSON.stringify([{ title: 'Dal', ingredients: ['250 g rote Linsen'], steps: ['Kochen'] }]));
  assert.equal(d.recipes[0].ingredients[0].name, 'rote Linsen');
  assert.equal(d.recipes[0].servings, 2);
  assert.throws(() => normalizeImport('{"recipes": 5}'));
  assert.throws(() => normalizeImport('kein json'));
  const evil = normalizeImport({ recipes: [{ title: '<img src=x onerror=alert(1)>', ingredients: [{ name: 'x', amount: 'NaN' }] }] });
  assert.equal(evil.recipes[0].ingredients[0].amount, null);
});

test('sourceLabel names the platform', () => {
  assert.equal(sourceLabel('https://www.instagram.com/reel/abc'), 'Instagram');
  assert.equal(sourceLabel('https://youtu.be/x'), 'YouTube');
  assert.equal(sourceLabel(''), '');
});

test('every German string key is a non-empty string', () => {
  for (const [k, v] of Object.entries(de)) assert.ok(typeof v === 'string' || typeof v === 'function', k);
});

import { readFileSync } from 'node:fs';
test('every t() key used in the app exists in German', () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const keys = [...src.matchAll(/\bt\('([A-Za-z_]+)'/g)].map((m) => m[1]);
  const dynamic = ['syncError_auth', 'syncError_notfound', 'syncError_conflict', 'syncError_network', 'syncError_server'];
  for (const k of [...keys.filter((k) => !k.endsWith('_')), ...dynamic]) assert.ok(k in de, `missing text: ${k}`);
});

test('normalizeImport turns hostile field types into safe values', () => {
  const d = normalizeImport({ recipes: [], shopping: [{ name: 'x', done: '"><img src=x onerror=alert(1)>', qty: { a: 1 } }], pantry: [{ name: 5 }] });
  assert.equal(d.shopping[0].done, true);
  assert.equal(typeof d.shopping[0].qty, 'string');
  assert.equal(d.pantry[0].name, '5');
});

test('normalizeImport takes analyzer ingredients with groups and only safe photo paths', () => {
  const d = normalizeImport({ recipes: [
    { id: 'va-1', title: 'Nudeln', photo: 'photos/va-1.jpg', ingredients: [{ text: '250 g Nudeln', group: 'Für die Nudeln' }, { text: '2 EL Sojasauce', group: 'Für die Sauce' }] },
    { id: 'x', title: 'Böse', photo: '../../etc/passwd', ingredients: [] },
    { id: 'y', title: 'Böse 2', photo: 'https://evil.example/a.jpg', ingredients: [] },
  ] });
  assert.deepEqual(d.recipes[0].ingredients[1], { amount: 2, unit: 'EL', name: 'Sojasauce', group: 'Für die Sauce' });
  assert.equal(d.recipes[0].photo, 'photos/va-1.jpg');
  assert.equal(d.recipes[1].photo, undefined);
  assert.equal(d.recipes[2].photo, undefined);
});

import { recipesIn, togglePlace } from '../js/core.js';
test('books: normalize, categories, places and merge', () => {
  const d = normalizeImport({
    books: [{ id: 'g', title: 'Gesund', color: 'red', categories: [{ id: 's', title: 'Suppen' }, { id: 'x', title: '' }] }],
    recipes: [
      { id: 'a', title: 'Tom Yum', places: [{ book: 'g', cat: 's' }, { book: 't' }, { cat: 'nobook' }] },
      { id: 'b', title: 'Müsli', places: [{ book: 'g', cat: 'gone' }] },
      { id: 'c', title: 'Pizza' },
    ],
  });
  const g = d.books[0];
  assert.equal(g.color, 'grape');
  assert.deepEqual(g.categories, [{ id: 's', title: 'Suppen' }]);
  assert.deepEqual(d.recipes[0].places, [{ book: 'g', cat: 's' }, { book: 't', cat: '' }]);
  assert.deepEqual(recipesIn(d.recipes, g).map((r) => r.id), ['a', 'b']);
  assert.deepEqual(recipesIn(d.recipes, g, 's').map((r) => r.id), ['a']);
  assert.deepEqual(recipesIn(d.recipes, g, '').map((r) => r.id), ['b']); // category was deleted → shows as uncategorized
  assert.deepEqual(togglePlace([{ book: 'g', cat: 's' }], 'g', 's'), []);
  assert.deepEqual(togglePlace([], 'g', ''), [{ book: 'g', cat: '' }]);
  const m = mergeData({ books: [{ ...g, title: 'Gesund neu', updatedAt: '2027-01-01T00:00:00.000Z' }] }, d);
  assert.equal(m.books[0].title, 'Gesund neu');
});

test('share: book category round trip gets fresh ids, keeps places, drops bad photos', async () => {
  const { makeShare, unpackShare } = await import('../js/core.js');
  const book = { id: 'b1', title: 'Suppen & mehr', color: 'rose', categories: [{ id: 'c1', title: 'Suppen' }, { id: 'c2', title: 'Brot' }] };
  const r = { id: 'r1', title: 'Dal', servings: 2, ingredients: [{ amount: 200, unit: 'g', name: 'Linsen' }], steps: ['Kochen'], photo: 'photos/r1.jpg',
    places: [{ book: 'b1', cat: 'c1' }, { book: 'b1', cat: 'c2' }, { book: 'other', cat: '' }] };
  const share = makeShare([r], book, 'c1');
  assert.deepEqual(share.books[0].categories, [{ id: 'c1', title: 'Suppen' }]);
  assert.deepEqual(share.recipes[0].places, [{ book: 'b1', cat: 'c1' }, { book: 'b1', cat: '' }]);
  share.photos = { 'photos/r1.jpg': 'data:image/jpeg;base64,/9j/AA==' };
  const got = unpackShare(JSON.stringify(share));
  const [b] = got.books, [x] = got.recipes;
  assert.notEqual(b.id, 'b1'); assert.notEqual(x.id, 'r1'); assert.notEqual(b.categories[0].id, 'c1');
  assert.deepEqual(x.places, [{ book: b.id, cat: b.categories[0].id }, { book: b.id, cat: '' }]);
  assert.equal(x.photo, undefined);
  assert.equal(got.photos[x.id], 'data:image/jpeg;base64,/9j/AA==');
  share.photos['photos/r1.jpg'] = 'javascript:alert(1)';
  assert.deepEqual(unpackShare(share).photos, {});
  assert.equal(unpackShare({ recipes: [] }), null); // a backup is no share
  assert.equal(makeShare([r]).recipes[0].places.length, 0); // single recipe: no places
});

test('units are normalized, amounts parsed, pieces get "Stk."', async () => {
  const { normalizeUnit, parseAmount, formatIngredient } = await import('../js/core.js');
  assert.deepEqual(['el', 'Esslöffel', 'Stück', 'gramm', 'cups', 'Prisen', 'Msp', 'fl oz', 'Schuss'].map(normalizeUnit), ['EL', 'EL', 'Stk.', 'g', 'cup', 'Prise', 'Msp.', 'fl oz', 'Schuss']);
  assert.deepEqual(['500', '0,5', '1/2', '1½', '½', '', 'etwas', '2 1/2'].map(parseAmount), [500, 0.5, 0.5, 1.5, 0.5, null, null, 2.5]);
  assert.equal(formatIngredient({ amount: 2, unit: '', name: 'Eier' }), '2 Stk.');
  assert.equal(formatIngredient({ amount: null, unit: '', name: 'Salz' }), '');
  assert.equal(formatIngredient({ amount: 1, unit: 'el', name: 'Öl' }, 2), '2 EL');
  assert.deepEqual(parseIngredient('2 Esslöffel Zucker'), { amount: 2, unit: 'EL', name: 'Zucker' });
});

test('cookbooks: own colours and cover photo survive normalizing, palette picks readable text', async () => {
  const { bookPalette } = await import('../js/core.js');
  const n = normalizeImport({ recipes: [], books: [
    { id: 'a', title: 'A', color: '#e07a5f', photo: 'photos/book-a-1.jpg' },
    { id: 'b', title: 'B', color: 'red', photo: 'https://evil.example/x.jpg' },
  ] });
  assert.equal(n.books[0].color, '#e07a5f');
  assert.equal(n.books[0].photo, 'photos/book-a-1.jpg');
  assert.equal(n.books[1].color, 'grape');
  assert.equal(n.books[1].photo, undefined);
  assert.deepEqual(bookPalette('indigo'), { bg: '#22223B', fg: '#FFFFFF', tone: '#858593' });
  assert.equal(bookPalette('#F2CC8F').fg, '#22223B'); // light cover: dark text, darker icon
  assert.equal(bookPalette('nonsense').bg, '#4A4E69');
});

test('bundles survive normalize and merge; a recipe keeps its bundle id', () => {
  const a = normalizeImport({ recipes: [{ id: 'r1', title: 'A', bundle: 'v1', updatedAt: '2026-01-01' }, { id: 'r2', title: 'B', bundle: 7 }],
    bundles: [{ id: 'v1', title: 'Shakshuka', notes: 'mehr Paprika', favorite: 'r1', updatedAt: '2026-01-01' }] });
  assert.equal(a.recipes[0].bundle, 'v1');
  assert.equal('bundle' in a.recipes[1], false);
  const b = normalizeImport({ recipes: [], bundles: [{ id: 'v1', title: 'Shakshuka', notes: 'neu', favorite: '', updatedAt: '2026-02-01' }] });
  const m = mergeData(a, b);
  assert.equal(m.bundles.length, 1);
  assert.equal(m.bundles[0].notes, 'neu');
  assert.deepEqual(mergeData(a, normalizeImport({ recipes: [] })).bundles.map((v) => v.title), ['Shakshuka']); // data without bundles keeps them
});

test('iconFor picks the placeholder from tags, title and a saved choice', () => {
  const f = (title, tags = [], icon) => iconFor({ title, tags, ...(icon ? { icon } : {}) }, ICONS);
  assert.equal(f('Kartoffelsalat', ['Salat']), 'salat');
  assert.equal(f('Nudelsalat'), 'salat'); // compound: the last part names the dish
  assert.equal(f('Lasagne', ['Hauptspeise', 'Pasta', 'Italienisch']), 'pasta');
  assert.equal(f('Milchreis'), 'reis');
  assert.equal(f('Schokoladeneis', ['Nachtisch', 'Eis']), 'eis');
  assert.equal(f('Pfannkuchen', ['Frühstück']), 'fruehstueck');
  assert.equal(f('Hähnchenbrust'), 'haehnchen');
  assert.equal(f('Etwas Feines', ['Hauptspeise']), 'haube');
  assert.equal(f('Etwas Feines', ['Nachtisch']), 'dessert');
  assert.equal(f('Etwas Feines', ['Süßes']), 'dessert');
  assert.equal(f('Vanillepudding'), 'pudding');
  assert.equal(f('Panna cotta'), 'pudding');
  assert.equal(f('Tiramisu', ['Nachtisch']), 'dessert');
  assert.equal(f('Blaubeermuffins', ['Nachtisch']), 'muffin');
  assert.equal(f('Etwas Feines'), 'schuessel');
  assert.equal(f('Lasagne', [], 'kuchen'), 'kuchen');
  assert.equal(f('Lasagne', [], 'unknown-icon'), 'pasta'); // an icon of a newer version falls back to the tags
  for (const [k, [label, body]] of Object.entries(ICONS)) assert.ok(label && body.startsWith('<g '), k);
});

test('the chosen icon survives import and sharing, junk is dropped', () => {
  const d = normalizeImport({ recipes: [{ id: 'a', title: 'A', icon: 'steak' }, { id: 'b', title: 'B', icon: '<svg>' }, { id: 'c', title: 'C', icon: 'neu-icon' }] });
  assert.equal(d.recipes[0].icon, 'steak');
  assert.equal('icon' in d.recipes[1], false);
  assert.equal(d.recipes[2].icon, 'neu-icon'); // unknown here, kept for a newer device
  assert.equal(makeShare(d.recipes).recipes[0].icon, 'steak');
  assert.equal('icon' in makeShare(d.recipes).recipes[1], false);  const b = normalizeImport({ books: [{ id: 'x', title: 'X', icon: 'kuchen' }, { id: 'y', title: 'Y', icon: 'Böse!' }] }).books;
  assert.equal(b[0].icon, 'kuchen');
  assert.equal('icon' in b[1], false);
  assert.equal(makeShare([], b[0]).books[0].icon, 'kuchen');
  assert.equal('icon' in makeShare([], b[1]).books[0], false);
});

test('amount ranges: parsed, scaled, kept on import, dropped when not a range', () => {
  assert.deepEqual(parseRange('2-3'), { amount: 2, amountMax: 3 });
  assert.deepEqual(parseRange('150 – 200'), { amount: 150, amountMax: 200 });
  assert.deepEqual(parseRange('1/2 bis 1'), { amount: 0.5, amountMax: 1 });
  assert.deepEqual(parseRange('3-2'), { amount: null }); // upside down is no range
  assert.deepEqual(parseRange('1,5'), { amount: 1.5 });
  assert.deepEqual(parseIngredient('2–3 Eier'), { amount: 2, unit: '', name: 'Eier', amountMax: 3 });
  assert.equal(formatIngredient({ amount: 2, amountMax: 3, unit: '' }), '2–3 Stk.');
  assert.equal(formatIngredient({ amount: 150, amountMax: 200, unit: 'g' }, 2), '300–400 g');
  const d = normalizeImport({ recipes: [{ id: 'a', title: 'A', ingredients: [
    { amount: 2, amountMax: 3, unit: '', name: 'Eier' }, { amount: 2, amountMax: 1, unit: '', name: 'Äpfel' }, { amount: null, amountMax: 3, unit: '', name: 'Salz' }] }] });
  assert.equal(d.recipes[0].ingredients[0].amountMax, 3);
  assert.equal('amountMax' in d.recipes[0].ingredients[1], false);
  assert.equal('amountMax' in d.recipes[0].ingredients[2], false);
});

test('shop lists and item order survive normalize and merge', () => {
  const d = normalizeImport({ recipes: [], shopLists: [{ id: 'L1', title: 'Edeka' }, 5],
    shopping: [{ id: 's1', name: 'Milch', list: 'L1', order: 2 }, { id: 's2', name: 'Brot', list: 7, order: 'x' }] });
  assert.deepEqual(d.shopLists.map((l) => [l.id, l.title]), [['L1', 'Edeka']]);
  assert.equal(d.shopping[0].list, 'L1');
  assert.equal(d.shopping[0].order, 2);
  assert.equal(d.shopping[1].list, '');
  assert.equal('order' in d.shopping[1], false);
  const m = mergeData({ shopLists: [{ id: 'L1', title: 'Edeka neu', updatedAt: '2027-01-01' }] }, d);
  assert.equal(m.shopLists[0].title, 'Edeka neu');
});

test('parseIngredient takes the amount after the name (cookbook columns)', () => {
  assert.deepEqual(parseIngredient('Wasser 200 ml'), { amount: 200, unit: 'ml', name: 'Wasser' });
  assert.deepEqual(parseIngredient('Galangal 5 Scheiben'), { amount: 5, unit: 'Scheibe', name: 'Galangal' });
  assert.deepEqual(parseIngredient('Zitronengras zerdrückt 2 Stängel'), { amount: 2, unit: 'Stängel', name: 'Zitronengras zerdrückt' });
  assert.deepEqual(parseIngredient('Fischsauce 2 EL (vegane Option: 1 TL Salz)'), { amount: 2, unit: 'EL', name: 'Fischsauce (vegane Option: 1 TL Salz)' });
  assert.deepEqual(parseIngredient('Weizenmehl Type 405'), { amount: null, unit: '', name: 'Weizenmehl Type 405' });
  assert.equal(parseIngredient('Chilipulver 1 TL - 1 EL (je nach Schärfe)').name, 'Chilipulver 1 TL - 1 EL (je nach Schärfe)');
  assert.deepEqual(parseIngredient('Rote Linsen 2-3 Tassen'), { amount: 2, amountMax: 3, unit: 'Tasse', name: 'Rote Linsen' });
  assert.deepEqual(parseIngredient('Salz'), { amount: null, unit: '', name: 'Salz' });
  assert.deepEqual(parseIngredient('400 ml Kokosmilch'), { amount: 400, unit: 'ml', name: 'Kokosmilch' });
  // names saved by older versions are fixed on load too
  const d = normalizeImport({ recipes: [{ title: 'T', ingredients: [{ name: 'Wasser 200 ml', amount: null, unit: '' }, { name: 'Gewürz Nr 5', amount: null, unit: '' }] }] });
  assert.deepEqual(d.recipes[0].ingredients.map((i) => [i.amount, i.unit, i.name]), [[200, 'ml', 'Wasser'], [null, '', 'Gewürz Nr 5']]);
});

test('formatIngredient shows units in the plural above 1', () => {
  assert.equal(formatIngredient({ amount: 3, unit: 'Blatt' }), '3 Blätter');
  assert.equal(formatIngredient({ amount: 1, unit: 'Blatt' }), '1 Blatt');
  assert.equal(formatIngredient({ amount: 0.5, unit: 'Zehe' }), '½ Zehe');
  assert.equal(formatIngredient({ amount: 1.5, unit: 'Zehe' }), '1½ Zehen');
  assert.equal(formatIngredient({ amount: 1, unit: 'Dose' }, 2), '2 Dosen'); // scaled with servings
  assert.equal(formatIngredient({ amount: 1, amountMax: 2, unit: 'Prise' }), '1–2 Prisen');
  assert.equal(formatIngredient({ amount: 3, unit: 'Bund' }), '3 Bund');
  assert.equal(formatIngredient({ amount: 3, unit: 'g' }), '3 g');
  assert.equal(parseIngredient('3 Blätter Lorbeer').unit, 'Blatt'); // stored singular
});

test('compareIngredients aligns the same ingredients, scales to the largest servings and unifies units', () => {
  const rec = (servings, list) => ({ servings, ingredients: list.map((x) => parseIngredient(x)) });
  const a = rec(2, ['4 Tassen Wasser', '2 EL Sojasauce', '1 EL Chiliöl', '3 Knoblauchzehen, gehackt', '1 EL Limettensaft', '1 EL Süße Chilipaste', '200 g Sojabohnen', '1 EL Maisstärke (mit 4 EL Wasser vermischt)']);
  const b = rec(1, ['1 Tomate', '1 l Wasser', '1 TL helle Sojasauce', '1 EL neutrales Öl', '1-2 Zehen Knoblauch', 'Saft von 1 Limette', '1 EL Nam Prik Pao (thailändische Chilipaste)', '1 EL Douchi (fermentierte schwarze Bohnen)', '1 EL warmes Wasser']);
  const before = JSON.stringify([a, b]);
  const { servings, rows } = compareIngredients([a, b]);
  const show = rows.map((r) => r.map((c) => c.map((i) => `${formatIngredient(i)} ${i.name}`.trim()).join(' / ')));
  assert.equal(servings, 2);
  assert.deepEqual(show, [
    ['960 ml Wasser', '2000 ml Wasser / 30 ml warmes Wasser'],
    ['6 TL Sojasauce', '2 TL helle Sojasauce'],
    ['3 Stk. Knoblauchzehen, gehackt', '2–4 Zehen Knoblauch'],
    ['1 EL Limettensaft', 'Saft von 1 Limette'],
    ['1 EL Süße Chilipaste', '2 EL Nam Prik Pao (thailändische Chilipaste)'],
    ['1 EL Chiliöl', ''],
    ['200 g Sojabohnen', ''],
    ['1 EL Maisstärke (mit 4 EL Wasser vermischt)', ''],
    ['', '2 Stk. Tomate'],
    ['', '2 EL neutrales Öl'],
    ['', '2 EL Douchi (fermentierte schwarze Bohnen)'],
  ]);
  assert.equal(compareIngredients([b, a]).servings, 2);
  assert.equal(compareIngredients([rec(2, ['20 g Lauch', '4 Knoblauchzehen'])]).rows.length, 2);
  assert.equal(compareIngredients([rec(2, ['1 EL Thai-Süßchili-Paste']), rec(2, ['1 EL Thai-Chili-Paste'])]).rows.length, 1);
  assert.equal(JSON.stringify([a, b]), before); // the recipes themselves stay untouched
});

test('compareIngredients with a pinned amount scales every recipe to it', () => {
  const rec = (id, servings, list) => ({ id, servings, ingredients: list.map((x) => parseIngredient(x)) });
  const list = [rec('a', 2, ['400 g Tofu, gewürfelt', '2 EL Sojasauce', 'Salz']), rec('b', 2, ['200 g weicher Tofu', '100 g Räuchertofu', '3-4 Chilis']), rec('c', 1, ['2 Stk. Tofu', '1 Chili'])];
  const pin = { recipe: 'a', index: 0, name: 'Tofu, gewürfelt', unit: 'g', amount: 600 };
  const { rows, factors, pinned } = compareIngredients(list, pin);
  const text = (cell) => cell.map((i) => formatIngredient(i)).join('+');
  assert.deepEqual(factors, [1.5, 2, null]);
  assert.deepEqual(pinned.map(text), ['600 g', '400 g+200 g', '4 Stk.']);
  assert.ok(rows.some((r) => r.map(text).join('|') === '3 EL||'));
  assert.ok(rows.some((r) => r.map(text).join('|') === '|6–8 Stk.|2 Stk.'));
  assert.equal(compareIngredients(list, { ...pin, name: 'Reis' }).factors, null); // recipe edited meanwhile
  assert.equal(formatAmount(0.03), '0,03');
  assert.equal(formatAmount(1.04), '1');
});
