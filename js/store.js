// App state: kept in localStorage (works offline), mirrored to GitHub when sync is set up.
import { emptyData, mergeData, normalizeImport, now, uid, parseIngredient, togglePlace as toggled } from './core.js';
import { pull, push, fetchPhoto, uploadPhoto, SyncError } from './github.js';

const DATA_KEY = 'crumbs.data';
const SYNC_KEY = 'crumbs.github';

let data = load();
let sha = localStorage.getItem('crumbs.sha') || null;
const listeners = new Set();
export const sync = { state: 'local', error: '', at: localStorage.getItem('crumbs.syncedAt') || '' };

function load() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    return raw ? normalizeImport(raw) : emptyData();
  } catch {
    return emptyData();
  }
}

function save() {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  listeners.forEach((fn) => fn());
  scheduleSync();
}

export const subscribe = (fn) => listeners.add(fn);
export const get = () => data;
const live = (list) => list.filter((x) => !x.deleted);

// --- recipes ---
export const recipes = () => live(data.recipes).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
export const recipe = (id) => live(data.recipes).find((r) => r.id === id);

export function saveRecipe(fields) {
  const stamp = now();
  const existing = data.recipes.find((r) => r.id === fields.id);
  const r = { ...(existing || { id: uid(), createdAt: stamp }), ...fields, updatedAt: stamp };
  data.recipes = existing ? data.recipes.map((x) => (x.id === r.id ? r : x)) : [...data.recipes, r];
  save();
  return r.id;
}

export function deleteRecipe(id) {
  data.recipes = data.recipes.map((r) => (r.id === id ? { id, deleted: true, updatedAt: now() } : r));
  save();
}

// --- cookbooks ---
export const books = () => live(data.books || []).sort((a, b) => a.title.localeCompare(b.title, 'de'));
export const book = (id) => live(data.books || []).find((b) => b.id === id);

export function saveBook(fields) {
  const stamp = now();
  const existing = (data.books || []).find((b) => b.id === fields.id);
  const b = { ...(existing || { id: uid(), createdAt: stamp, categories: [] }), ...fields, updatedAt: stamp };
  data.books = existing ? data.books.map((x) => (x.id === b.id ? b : x)) : [...(data.books || []), b];
  save();
  return b.id;
}

// recipes keep their place entries; places pointing at a deleted book are simply not shown
export function deleteBook(id) {
  data.books = data.books.map((b) => (b.id === id ? { id, deleted: true, updatedAt: now() } : b));
  save();
}

export function togglePlace(recipeId, bookId, cat) {
  const r = recipe(recipeId);
  if (r) saveRecipe({ id: recipeId, places: toggled(r.places || [], bookId, cat) });
}

// --- bundles: variants of the same dish ---
export const bundles = () => live(data.bundles || []);
export const bundle = (id) => live(data.bundles || []).find((v) => v.id === id);
export const variants = (id) => recipes().filter((r) => r.bundle === id);

export function saveBundle(fields) {
  const stamp = now();
  const existing = (data.bundles || []).find((v) => v.id === fields.id);
  const v = { ...(existing || { id: uid(), createdAt: stamp, notes: '', favorite: '' }), ...fields, updatedAt: stamp };
  data.bundles = existing ? data.bundles.map((x) => (x.id === v.id ? v : x)) : [...(data.bundles || []), v];
  save();
  return v.id;
}

// sets (or with null removes) the bundle of several recipes in one save
function setBundle(ids, bundleId) {
  const stamp = now();
  data.recipes = data.recipes.map((r) => {
    if (!ids.includes(r.id) || r.deleted) return r;
    const { bundle: _old, ...rest } = r;
    return { ...rest, ...(bundleId ? { bundle: bundleId } : {}), updatedAt: stamp };
  });
}

// put two recipes into one bundle; joins an existing bundle of either, two bundles become one. Returns the bundle id.
export function bundleWith(aId, bId) {
  const a = recipe(aId), b = recipe(bId);
  if (!a || !b) return null;
  const keep = bundle(a.bundle) ? a.bundle : bundle(b.bundle) ? b.bundle : null;
  const stamp = now();
  const id = keep || uid();
  if (!keep) data.bundles = [...(data.bundles || []), { id, title: a.title, notes: '', favorite: '', createdAt: stamp, updatedAt: stamp }];
  const other = bundle(b.bundle) && b.bundle !== id ? b.bundle : null;
  setBundle([aId, bId, ...(other ? variants(other).map((r) => r.id) : [])], id);
  if (other) data.bundles = data.bundles.map((v) => (v.id === other ? { id: other, deleted: true, updatedAt: stamp } : v));
  save();
  return id;
}

export function unbundle(recipeId) {
  const r = recipe(recipeId);
  if (!r || !r.bundle) return;
  const v = bundle(r.bundle);
  setBundle([recipeId], null);
  if (v && v.favorite === recipeId) data.bundles = data.bundles.map((x) => (x.id === v.id ? { ...x, favorite: '', updatedAt: now() } : x));
  save();
}

// the recipes stay, only the grouping goes
export function deleteBundle(id) {
  setBundle(variants(id).map((r) => r.id), null);
  data.bundles = data.bundles.map((v) => (v.id === id ? { id, deleted: true, updatedAt: now() } : v));
  save();
}

// a copy of one variant to develop further; it joins the bundle right away
export function copyVariant(bundleId, fromId, title, note) {
  const r = recipe(fromId);
  if (!r) return null;
  const { id: _i, photo: _p, places: _pl, createdAt: _c, updatedAt: _u, sourceUrl: _s, ...rest } = r;
  return saveRecipe({ ...rest, title, notes: note, sourceUrl: '', places: [], bundle: bundleId });
}

// --- pantry ("what I have") ---
export const pantry = () => live(data.pantry);

export function addPantry(text) {
  const names = String(text).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const have = new Set(pantry().map((p) => p.name.toLowerCase()));
  const fresh = names.filter((n) => !have.has(n.toLowerCase())).map((name) => ({ id: uid(), name, updatedAt: now() }));
  if (!fresh.length) return;
  data.pantry = [...data.pantry, ...fresh];
  save();
}

export function removePantry(id) {
  data.pantry = data.pantry.map((p) => (p.id === id ? { id, deleted: true, updatedAt: now() } : p));
  save();
}

export function clearPantry() {
  const stamp = now();
  data.pantry = data.pantry.map((p) => (p.deleted ? p : { id: p.id, deleted: true, updatedAt: stamp }));
  save();
}

export const staples = () => data.staples.list;
export function setStaples(text) {
  data.staples = { list: String(text).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean), updatedAt: now() };
  save();
}

// --- shopping list ---
export const shopping = () => live(data.shopping);

export function addShopping(items, list = '') {
  const stamp = now();
  let order = Math.max(-1, ...live(data.shopping).filter((s) => (s.list || '') === list && Number.isFinite(s.order)).map((s) => s.order));
  data.shopping = [...data.shopping, ...items.map((i) => ({ id: uid(), name: i.name, qty: i.qty || '', recipeId: i.recipeId || null, done: false, list, order: ++order, updatedAt: stamp }))];
  save();
}

export function addShoppingText(text, list = '') {
  const p = parseIngredient(text);
  if (!p) return;
  addShopping([{ name: p.name, qty: [p.amountMax ?? p.amount ?? '', p.unit].filter((x) => x !== '').join(' ') }], list);
}

export function updateShopping(id, fields) {
  if (fields.list !== undefined) { // moved to another list: goes to its end
    const ends = live(data.shopping).filter((s) => (s.list || '') === fields.list && Number.isFinite(s.order)).map((s) => s.order);
    fields = { ...fields, order: Math.max(-1, ...ends) + 1 };
  }
  data.shopping = data.shopping.map((s) => (s.id === id ? { ...s, ...fields, updatedAt: now() } : s));
  save();
}

// returns the removed item, so it can be put back (undo)
export function deleteShopping(id) {
  const old = data.shopping.find((s) => s.id === id);
  data.shopping = data.shopping.map((s) => (s.id === id ? { id, deleted: true, updatedAt: now() } : s));
  save();
  return old;
}

export function restoreShopping(item) {
  data.shopping = data.shopping.map((s) => (s.id === item.id ? { ...item, updatedAt: now() } : s));
  save();
}

// ids in their new order; only items whose place changed get a new stamp (fewer sync conflicts)
export function reorderShopping(ids) {
  const stamp = now();
  const pos = new Map(ids.map((id, i) => [id, i]));
  data.shopping = data.shopping.map((s) => (pos.has(s.id) && s.order !== pos.get(s.id) ? { ...s, order: pos.get(s.id), updatedAt: stamp } : s));
  save();
}

// drag and drop: the item lands in list (maybe another one) at its place among ids
// extra: fields the moved item takes over too (its recipe group in the general list)
export function moveShopping(id, list, ids, extra = {}) {
  const stamp = now();
  const pos = new Map(ids.map((x, i) => [x, i]));
  data.shopping = data.shopping.map((s) => {
    if (s.id === id && ((s.list || '') !== list || Object.keys(extra).some((k) => s[k] !== extra[k]))) return { ...s, ...extra, list, order: pos.get(id), updatedAt: stamp };
    return pos.has(s.id) && s.order !== pos.get(s.id) ? { ...s, order: pos.get(s.id), updatedAt: stamp } : s;
  });
  save();
}

// own order (dragged, 0.19.0) first, then the order they were made in
export const shopLists = () => live(data.shopLists).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.createdAt.localeCompare(b.createdAt));

export function reorderShopLists(ids) {
  const stamp = now();
  const pos = new Map(ids.map((x, i) => [x, i]));
  data.shopLists = data.shopLists.map((l) => (pos.has(l.id) && l.order !== pos.get(l.id) ? { ...l, order: pos.get(l.id), updatedAt: stamp } : l));
  save();
}

export function addShopList(title) {
  const stamp = now();
  const id = uid();
  data.shopLists = [...data.shopLists, { id, title: String(title).trim(), createdAt: stamp, updatedAt: stamp }];
  save();
  return id;
}

export function renameShopList(id, title) {
  data.shopLists = data.shopLists.map((l) => (l.id === id ? { ...l, title: String(title).trim() || l.title, updatedAt: now() } : l));
  save();
}

// withItems: its items are deleted too, else they go back to the general list (Sonstiges)
export function deleteShopList(id, withItems = false) {
  const stamp = now();
  data.shopLists = data.shopLists.map((l) => (l.id === id ? { id, deleted: true, updatedAt: stamp } : l));
  data.shopping = data.shopping.map((s) => (s.deleted || s.list !== id ? s
    : withItems ? { id: s.id, deleted: true, updatedAt: stamp } : { ...s, list: '', recipeId: null, updatedAt: stamp }));
  save();
}

export function toggleShopping(id) {
  data.shopping = data.shopping.map((s) => (s.id === id ? { ...s, done: !s.done, updatedAt: now() } : s));
  save();
}

export function clearDone() {
  const stamp = now();
  data.shopping = data.shopping.map((s) => (s.done && !s.deleted ? { id: s.id, deleted: true, updatedAt: stamp } : s));
  save();
}

// --- backup ---
export const exportJson = () => JSON.stringify({ ...data, exportedAt: now(), app: 'Crumbs' }, null, 1);

export function importJson(text) {
  const incoming = normalizeImport(text); // throws on bad input, nothing changes then
  const before = live(data.recipes).length;
  data = mergeData(data, incoming);
  save();
  return live(data.recipes).length - before;
}

// --- GitHub sync ---
export const syncConfig = () => {
  try {
    return JSON.parse(localStorage.getItem(SYNC_KEY)) || null;
  } catch {
    return null;
  }
};

export function setSyncConfig(cfg) {
  if (cfg) localStorage.setItem(SYNC_KEY, JSON.stringify(cfg));
  else localStorage.removeItem(SYNC_KEY);
  sha = null;
  localStorage.removeItem('crumbs.sha');
  sync.state = cfg ? 'idle' : 'local';
  sync.error = '';
  listeners.forEach((fn) => fn());
}

let timer = null;
function scheduleSync() {
  if (!syncConfig()) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, 1500);
}

let running = null;
export function syncNow() {
  if (running) return running;
  running = doSync().finally(() => (running = null));
  return running;
}

async function doSync(retry = true) {
  const cfg = syncConfig();
  if (!cfg) return;
  if (!navigator.onLine) {
    sync.state = 'offline';
    listeners.forEach((fn) => fn());
    return;
  }
  sync.state = 'running';
  listeners.forEach((fn) => fn());
  try {
    const remote = await pull(cfg);
    // the repo is untrusted input like an import: clean it before it can reach the UI
    const merged = mergeData(data, remote.data && normalizeImport(remote.data));
    const changed = JSON.stringify(merged) !== JSON.stringify(remote.data);
    sha = changed ? await push(cfg, merged, remote.sha) : remote.sha;
    // edits made while the request was running are newer than `merged`: keep them and sync again
    data = mergeData(data, merged);
    if (JSON.stringify(data) !== JSON.stringify(merged)) scheduleSync();
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    localStorage.setItem('crumbs.sha', sha || '');
    sync.state = 'ok';
    sync.error = '';
    sync.at = now();
    localStorage.setItem('crumbs.syncedAt', sync.at);
  } catch (e) {
    if (e instanceof SyncError && e.kind === 'conflict' && retry) return doSync(false); // someone else saved meanwhile: merge again
    sync.state = 'error';
    sync.error = e instanceof SyncError ? e.kind : 'server';
  }
  listeners.forEach((fn) => fn());
}

addEventListener('online', () => syncConfig() && syncNow());
addEventListener('visibilitychange', () => document.visibilityState === 'visible' && syncConfig() && syncNow());

// --- photos: kept in Cache Storage after the first download, so they also show offline ---
const photoUrls = new Map();
export async function photoUrl(path) {
  if (photoUrls.has(path)) return photoUrls.get(path);
  const key = new Request(new URL('__photos/' + path, location.href));
  const cache = 'caches' in self ? await caches.open('crumbs-photos') : null;
  let res = cache && (await cache.match(key));
  if (!res) {
    const cfg = syncConfig();
    if (!cfg) return null;
    const blob = await fetchPhoto(cfg, path);
    res = new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } });
    if (cache) await cache.put(key, res.clone());
  }
  const url = URL.createObjectURL(await res.blob());
  photoUrls.set(path, url);
  return url;
}

// uploads a JPEG to the data repo and caches it; returns its path
async function uploadNew(id, blob) {
  const cfg = syncConfig();
  if (!cfg) throw new SyncError('nosync', 0);
  const path = `photos/${id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)}-${Date.now().toString(36)}.jpg`;
  await uploadPhoto(cfg, path, blob);
  if ('caches' in self) await (await caches.open('crumbs-photos')).put(new Request(new URL('__photos/' + path, location.href)), new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } }));
  photoUrls.set(path, URL.createObjectURL(blob));
  return path;
}

export async function setPhoto(recipeId, blob) {
  saveRecipe({ id: recipeId, photo: await uploadNew(recipeId, blob) });
}

// cookbook cover; null removes it
export async function setBookPhoto(bookId, blob) {
  if (!blob) {
    const { photo: _gone, ...rest } = book(bookId) || {};
    if (!rest.id) return;
    data.books = data.books.map((x) => (x.id === bookId ? { ...rest, updatedAt: now() } : x));
    save();
    return;
  }
  saveBook({ id: bookId, photo: await uploadNew('book-' + bookId, blob) });
}

export function removePhoto(recipeId) {
  const r = recipe(recipeId);
  if (!r) return;
  const { photo: _gone, ...rest } = r;
  data.recipes = data.recipes.map((x) => (x.id === recipeId ? { ...rest, updatedAt: now() } : x));
  save();
}

// copies sent by another Crumbs user (already given fresh ids by unpackShare)
export function addShared({ recipes, books }) { // shares carry no bundles (makeShare leaves them out)
  data = mergeData(data, { recipes, books });
  save();
}
