import * as S from './store.js';
import { t, de } from './i18n.js';
import { checkRecipe, compareIngredients, suggest, formatIngredient, formatRange, normalizeUnit, parseRange, parseAmount, formatAmount, UNIT_GROUPS, sourceLabel, iconFor, recipesIn, BOOK_COLORS, bookPalette, makeShare, unpackShare } from './core.js';
import { SAMPLES } from './sample.js';
import { recipePdf } from './pdf.js';
import { ICONS } from './icons.js';
import Sortable from './vendor/sortable.esm.js';

export const VERSION = '0.21.2';
const app = document.getElementById('app');
const ui = { layout: localStorage.getItem('crumbs.layout') === 'list' ? 'list' : 'grid', query: '', filter: 'all', servings: {}, confirmDelete: null, bookCat: {}, backTo: '#/', vBack: '#/' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tint = (id) => ([...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 2 ? 'var(--p2)' : 'var(--p1)');

const svg = (d, size = 20, extra = '') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20"/><path d="M9 6c0-1 1-1.5 1-2.5M14 6c0-1 1-1.5 1-2.5"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  list: '<circle cx="5" cy="7" r="1.4"/><circle cx="5" cy="12" r="1.4"/><circle cx="5" cy="17" r="1.4"/><path d="M10 7h10M10 12h10M10 17h10"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m6 12 4 4 8-8"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  share: '<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/>',
  printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z" fill="var(--surface)"/>',
  stack: '<rect x="3" y="8" width="13" height="13" rx="2"/><path d="M8 8V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
};
// the app's own motif: ink bowl, used as photo placeholder
const photo = (r) => (r.photo ? `<img class="photo" data-photo="${esc(r.photo)}" alt="">` : '');
const BOWL = '<svg class="bowl" viewBox="0 0 120 80" aria-hidden="true"><path d="M14 30 C14 70 106 70 106 30 Z" fill="var(--surface)" stroke="var(--text)" stroke-width="3.5" stroke-linejoin="round"/><path d="M48 66 H72" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round"/></svg>';
// recipe without a photo: icon picked in the form, else one that fits its tags (ICONS share the bowl's 120×80 box)
const iconSvg = (key) => `<svg class="bowl" viewBox="0 0 120 80" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[key][1]}</svg>`;
const placeholder = (r) => iconSvg(iconFor(r, ICONS));

// ---------- routing ----------
// pages replace each other instead of piling up in the history: the back swipe (iPhone) and the two-finger
// swipe (Mac) then have nothing to go back to – navigation only via the app's own buttons
const go = (hash) => location.replace(hash);
addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [view, id, extra] = h.split('/');
  return { view: view || 'list', id: id ? decodeURIComponent(id) : null, extra: extra ? decodeURIComponent(extra) : null };
}

function render() {
  const focused = document.activeElement && document.activeElement.id;
  const r = route();
  const views = { list, r: detail, edit, new: edit, b: bookView, bnew: bookForm, bedit: bookForm, place, empfangen: incoming, kochen: cook, einkauf: shop, einstellungen: settings, v: bundleView, vedit: bundleForm, vpick: bundlePick };
  const tab = { kochen: 'kochen', einkauf: 'einkauf', einstellungen: 'einstellungen' }[r.view] || 'list';
  const across = app.querySelector('.compare')?.scrollLeft; // keep the column in view while comparing
  app.innerHTML = nav(tab) + `<main class="main" id="main">${(views[r.view] || list)(r.id, r.extra)}</main>`;
  if (across && app.querySelector('.compare')) app.querySelector('.compare').scrollLeft = across;
  if (focused) document.getElementById(focused)?.focus();
  setTopColor(r);
  hydratePhotos();
  initShopSort();
  app.querySelectorAll('#step-list textarea').forEach(fit);
  // no Safari AutoFill: in the Mac web app it asks for the login keychain on every text field
  app.querySelectorAll('input:not([autocomplete]), textarea:not([autocomplete])').forEach((x) => x.setAttribute('autocomplete', 'off'));
}

// iOS paints the status-bar area in the theme colour: match it to what is at the top of the page
// (recipe header), so the bar and its blur blend in instead of a light band over a dark header
function setTopColor(r) {
  const color = '#F2E9E4'; // book banners (0.8.7) and recipe photos (0.11.0) sit below the bar, so the top is always the page ground
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', color);
  document.documentElement.style.setProperty('--top', color);
}

// a step field grows with its text (at least two lines)
function fit(el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; }

function redrawPhotoField() {
  const box = app.querySelector('.form-photo');
  const bookForm_ = app.querySelector('form[data-form=book]');
  if (box && bookForm_) {
    const color = bookForm_.querySelector('input[name=color]:checked')?.value;
    const icon = bookForm_.querySelector('input[name=icon]:checked')?.value;
    box.outerHTML = coverField(S.book(bookForm_.dataset.id), color, icon);
    const row = bookForm_.querySelector('.icon-row');
    const x = row.scrollLeft; // keep the picker where it was scrolled to
    bookForm_.querySelector('.form-icons').outerHTML = bookIconField(icon, color || 'grape');
    bookForm_.querySelector('.icon-row').scrollLeft = x;
    if (document.activeElement === document.body) bookForm_.querySelector('input[name=icon]:checked')?.focus({ preventScroll: true });
  }
  else if (box) box.outerHTML = photoField(S.recipe(app.querySelector('form[data-form=recipe]')?.dataset.id || ''));
  hydratePhotos();
}

function hydratePhotos() {
  for (const img of app.querySelectorAll('img[data-photo]')) {
    S.photoUrl(img.dataset.photo).then((url) => {
      if (!url) return;
      img.onload = () => img.classList.add('loaded');
      img.src = url;
    }).catch(() => {}); // offline or missing: the bowl placeholder stays
  }
}

// ---------- ingredient rows in the recipe form: product · unit · amount; a group row starts a section ----------
function unitSelect(unit) {
  const u = normalizeUnit(unit);
  const known = UNIT_GROUPS.some(([, list]) => list.includes(u));
  return `<select data-f="unit" aria-label="${t('fUnit')}">
      <option value=""${u ? '' : ' selected'}>${t('unitNone')}</option>
      ${u && !known ? `<option selected>${esc(u)}</option>` : ''}
      ${UNIT_GROUPS.map(([g, list]) => `<optgroup label="${t('unitGroup_' + g)}">${list.map((x) => `<option${x === u ? ' selected' : ''}>${esc(x)}</option>`).join('')}</optgroup>`).join('')}
    </select>`;
}
// the × sits inside the first field (like the clear button of iOS search fields), so every row uses the full width
const removeBtn = `<button type="button" class="ing-x" data-action="ing-remove" aria-label="${t('remove')}" title="${t('remove')}"><span>${svg(I.x, 10, 'stroke-width="3"')}</span></button>`;
const ingRow = (i = {}) => `<li class="ing-row">
    <span class="field-x"><input data-f="name" value="${esc(i.name || '')}" placeholder="${t('fIngName')}" aria-label="${t('fIngName')}" autocomplete="off">${removeBtn}</span>
    ${unitSelect(i.unit)}
    <input data-f="amount" value="${esc((i.amount ?? null) !== null ? formatRange(i) : '')}" placeholder="${t('fAmount')}" aria-label="${t('fAmount')}" autocomplete="off">
    </li>`;
const groupRow = (title = '') => `<li class="ing-row group"><span class="field-x"><input data-f="group" value="${esc(title)}" placeholder="${t('fGroupPh')}" aria-label="${t('fGroup')}" autocomplete="off">${removeBtn}</span></li>`;

function ingEditor(ingredients) {
  const rows = (ingredients || []).map((i, n, all) => (i.group && i.group !== (all[n - 1] || {}).group ? groupRow(i.group) : '') + ingRow(i));
  return `<div class="form-ings"><span class="form-label">${t('fIngredients')}</span>
      <ul id="ing-list">${rows.join('')}${ingRow()}</ul>
      <button type="button" class="btn small" data-action="ing-group">${svg(I.plus, 16)}${t('addGroup')}</button>
    </div>`;
}

const rowEmpty = (li) => [...li.querySelectorAll('input, select')].every((x) => !x.value.trim());
// typing into the last (empty) row adds the next one
function growIngList() {
  const list = document.getElementById('ing-list');
  const last = list && list.lastElementChild;
  if (last && (last.classList.contains('group') || !rowEmpty(last))) last.insertAdjacentHTML('afterend', ingRow());
}

// steps: one numbered two-line field each; Enter confirms and opens the next one
const stepRow = (text = '') => `<li class="step-row"><span class="field-x"><textarea data-f="step" rows="2" placeholder="${t('fStepPh')}" aria-label="${t('fStep')}">${esc(text)}</textarea>${removeBtn.replace('ing-remove', 'step-remove')}</span></li>`;
function addStep(after) {
  const list = document.getElementById('step-list');
  const empty = [...list.querySelectorAll('textarea')].find((x) => !x.value.trim());
  if (empty) { empty.focus(); return; } // never two empty fields
  if (after) after.insertAdjacentHTML('afterend', stepRow()); else list.insertAdjacentHTML('beforeend', stepRow());
  (after ? after.nextElementSibling : list.lastElementChild).querySelector('textarea').focus();
}

function readIngList(form) {
  let group = '';
  const out = [];
  for (const li of form.querySelectorAll('#ing-list .ing-row')) {
    const f = (k) => (li.querySelector(`[data-f=${k}]`) || {}).value?.trim() || '';
    if (li.classList.contains('group')) { group = f('group'); continue; }
    if (!f('name')) continue;
    const { amount, amountMax } = parseRange(f('amount'));
    // an amount that is no number ("etwas", "1 Prise") stays in front of the name instead of getting lost
    const name = amount === null && f('amount') ? `${f('amount')} ${f('name')}` : f('name');
    // an amount without unit counts pieces
    out.push({ amount, ...(amountMax ? { amountMax } : {}), unit: f('unit') || (amount !== null ? 'Stk.' : ''), name, ...(group ? { group } : {}) });
  }
  return out;
}

function nav(active) {
  const open = S.shopping().filter((s) => !s.done).length;
  // cookbooks as sub-entries of "Rezepte" (sidebar only, hidden in the phone tab bar)
  const r = route();
  const inBook = r.view === 'b' || r.view === 'bedit' ? r.id : null;
  const books = S.books();
  const sub = books.length ? `<div class="nav-books">${books.map((b) => `<a class="nav-sub${b.id === inBook ? ' active' : ''}" href="#/b/${encodeURIComponent(b.id)}"${b.id === inBook ? ' aria-current="page"' : ''}><span class="dot" style="${bookStyle(b)}"></span><span>${esc(b.title)}</span></a>`).join('')}</div>` : '';
  const item = (key, href, icon, label, badge = '') => `<a class="nav-item${active === key ? ' active' : ''}" href="${href}"${active === key ? ' aria-current="page"' : ''}>${svg(icon)}<span>${label}</span>${badge}</a>`;
  return `<nav class="nav${inBook ? ' in-book' : ''}" aria-label="${t('navLabel')}">
    <div class="nav-brand"><img src="icons/favicon.svg" alt="" width="28" height="28"><span>Crumbs</span></div>
    ${item('list', '#/', I.book, t('tabRecipes'))}${sub}
    ${item('kochen', '#/kochen', I.pot, t('tabCook'))}
    ${item('einkauf', '#/einkauf', I.list, t('tabShop'), open ? `<span class="badge" aria-label="${t('openItems', open)}">${open}</span>` : '')}
    ${item('einstellungen', '#/einstellungen', I.gear, t('tabSettings')).replace('nav-item', 'nav-item nav-settings')}
  </nav>`;
}

// ---------- collection ----------
// a place whose book was deleted does not count
const inBook = (r) => (r.places || []).some((p) => S.book(p.book));
function filtered() {
  const q = ui.query.trim().toLowerCase();
  return S.recipes().filter((r) => {
    if (ui.filter === 'nobook' && inBook(r)) return false;
    if (ui.filter.startsWith('tag:') && !(r.tags || []).includes(ui.filter.slice(4))) return false;
    if (!q) return true;
    return [r.title, ...(r.tags || []), ...(r.ingredients || []).map((i) => i.name)].some((s) => String(s).toLowerCase().includes(q));
  });
}

function cards(list_ = filtered()) {
  if (!list_.length) return `<p class="muted empty-line">${t(ui.filter === 'nobook' && !ui.query.trim() ? 'allInBooks' : 'noMatch')}</p>`;
  // variants of one dish shown here together become one stacked card, at the place of the first one
  const done = new Set();
  return list_.map((r) => {
    const v = r.bundle && S.bundle(r.bundle);
    const group = v ? list_.filter((x) => x.bundle === v.id) : [];
    if (group.length > 1) {
      if (done.has(v.id)) return '';
      done.add(v.id);
      const front = group.find((x) => x.id === v.favorite && x.photo) || group.find((x) => x.photo) || group[0];
      return `<a class="card stack" href="#/v/${encodeURIComponent(v.id)}">
      <div class="thumb" style="background:${tint(v.id)}">${placeholder(front)}${photo(front)}</div>
      <div class="card-title">${esc(v.title)}</div>
      <div class="meta">${svg(I.stack, 14)}${t('variantCount', S.variants(v.id).length)}</div>
    </a>`;
    }
    const src = sourceLabel(r.sourceUrl);
    return `<a class="card" href="#/r/${encodeURIComponent(r.id)}">
      <div class="thumb" style="background:${tint(r.id)}">${placeholder(r)}${photo(r)}${src ? `<span class="badge-src">${svg(I.play, 10)}${esc(src)}</span>` : ''}</div>
      <div class="card-title">${esc(r.title)}</div>
      ${r.time ? `<div class="meta">${svg(I.clock, 14)}${esc(r.time)}</div>` : ''}
      ${ui.layout === 'list' && r.tags?.length ? `<div class="meta tags">${esc(r.tags.join(' · '))}</div>` : ''}
    </a>`;
  }).join('');
}
// recipes as tiles or as a list; the choice is a setting of this device, not synced
const gridClass = () => `grid${ui.layout === 'list' ? ' as-list' : ''}`;
const layoutToggle = () => `<div class="seg" role="group" aria-label="${t('layout')}">${[['grid', I.grid, t('layoutGrid')], ['list', I.list, t('layoutList')]]
  .map(([k, icon, label]) => `<button class="seg-btn${ui.layout === k ? ' on' : ''}" data-action="layout" data-key="${k}" aria-pressed="${ui.layout === k}" aria-label="${label}" title="${label}">${svg(icon, 18)}</button>`).join('')}</div>`;

function list() {
  const all = S.recipes();
  const header = `<header class="page-head">
      <div><p class="muted">${t('recipeCount', all.length)}</p><h1>${t('recipesTitle')}</h1></div>
      <div class="head-actions">
        <a class="icon-btn only-phone" href="#/einstellungen" aria-label="${t('tabSettings')}" title="${t('tabSettings')}">${svg(I.gear)}</a>
        <a class="round-btn" href="#/new" aria-label="${t('addRecipe')}" title="${t('addRecipe')}">${svg(I.plus, 22)}</a>
      </div>
    </header>`;
  if (!all.length) {
    return header + `<section class="empty">
      ${BOWL}<h2>${t('emptyTitle')}</h2><p class="muted">${t('emptyText')}</p>
      <div class="row"><a class="btn primary" href="#/new">${t('addRecipe')}</a><button class="btn" data-action="samples">${t('loadSamples')}</button></div>
    </section>`;
  }
  const tagCount = {};
  all.forEach((r) => (r.tags || []).forEach((g) => (tagCount[g] = (tagCount[g] || 0) + 1)));
  const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([g]) => g);
  const chip = (key, label) => `<button class="chip${ui.filter === key ? ' on' : ''}" data-action="filter" data-key="${esc(key)}" aria-pressed="${ui.filter === key}">${esc(label)}</button>`;
  return header + `
    <label class="search">${svg(I.search, 18)}<input id="search" type="search" placeholder="${t('searchPlaceholder')}" aria-label="${t('searchLabel')}" value="${esc(ui.query)}"></label>
    ${booksRow(all)}
    <div class="section-row all-title"><h2>${t('allRecipes')}</h2>${layoutToggle()}</div>
    <div class="chips">${chip('all', t('filterAll'))}${S.books().length ? chip('nobook', t('filterNoBook')) : ''}${tags.map((g) => chip('tag:' + g, g)).join('')}</div>
    <div class="${gridClass()}" id="grid">${cards()}</div>`;
}


// ---------- cookbooks ----------
// --spine: the darker band on the left edge of a cover; on dark covers a lighter band, so it shows on every colour
const bookStyle = (b) => { const p = bookPalette(b.color); const dark = p.fg === '#FFFFFF'; return `background:${p.bg};color:${p.fg};--spine:${dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)'}`; };
// cover placeholder: a steaming pot in the line style of the app icon, tone in tone with the book colour
const pot = (tone) => `<svg class="pot" viewBox="0 0 120 100" fill="none" stroke="${tone}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M50 28c-3-4.2 3-7.8 0-12M60 28c-3-4.2 3-7.8 0-12M70 28c-3-4.2 3-7.8 0-12"/>
  <path d="M30 46h60v30c0 9-7 16-16 16H46c-9 0-16-7-16-16z" fill="${tone}" fill-opacity=".2"/>
  <path d="M28 44c2-10 62-10 64 0"/><path d="M56 34h8"/><path d="M30 56h-8M90 56h8"/></svg>`;
// book without a cover photo: the pot, or an icon picked in the book form, tone in tone with the book colour
const bookPic = (icon, color) => {
  const p = bookPalette(color);
  return icon && ICONS[icon] ? `<svg class="pot" viewBox="0 -10 120 100" style="--text:${p.tone};--surface:color-mix(in srgb, ${p.tone} 20%, ${p.bg})" stroke="var(--text)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon][1]}</svg>` : pot(p.tone);
};
// cover on the book page: the cover photo, or the pot
const cover = (b) => `<span class="cover">${bookPic(b.icon, b.color)}${b.photo ? `<img class="photo" data-photo="${esc(b.photo)}" alt="">` : ''}</span>`;
const placeLabel = (b, cat) => { const c = b.categories.find((x) => x.id === cat); return esc(b.title) + (c ? ` › ${esc(c.title)}` : ''); };

function booksRow(all) {
  const list_ = S.books();
  return `<section class="books">
      <div class="section-row"><h2>${t('booksTitle')}</h2><a class="link-more" href="#/bnew">${svg(I.plus, 16)}${t('newBook')}</a></div>
      <div class="book-row">
        ${list_.map((b) => `<a class="book-card" href="#/b/${encodeURIComponent(b.id)}">
          <span class="book has-photo" style="${bookStyle(b)}"><span class="book-pic${b.photo ? ' framed' : ''}">${bookPic(b.icon, b.color)}${b.photo ? `<img class="photo" data-photo="${esc(b.photo)}" alt="">` : ''}</span><span class="book-title">${esc(b.title)}</span></span>
          <span class="book-meta">${t('recipeCount', recipesIn(all, b).length)}</span></a>`).join('')}
        ${list_.length ? '' : `<a class="book-card" href="#/bnew"><span class="book new">${svg(I.plus, 26)}<span class="book-title">${t('newBook')}</span></span></a>`}
      </div>
    </section>`;
}

function bookView(id) {
  const b = S.book(id);
  if (!b) return notFound();
  const all = S.recipes();
  const cat = ui.bookCat[id];
  const loose = recipesIn(all, b, '').length;
  const shown = recipesIn(all, b, cat);
  const chip = (key, label, n) => `<button class="chip${cat === key ? ' on' : ''}" data-action="book-cat" data-id="${esc(id)}" data-key="${key === undefined ? '*' : esc(key)}" aria-pressed="${cat === key}">${esc(label)} <span class="chip-n">${n}</span></button>`;
  // buttons on the page background, the book as a rounded banner below them (clear of the iOS status bar)
  return `<div class="book-bar">
      <a class="btn round" href="#/" aria-label="${t('back')}" title="${t('back')}">${svg(I.back)}</a>
      <a class="btn" href="#/bedit/${encodeURIComponent(id)}">${t('edit')}</a>
    </div>
    <header class="book-head" style="${bookStyle(b)}">
      <div class="book-head-row"><div><h1>${esc(b.title)}</h1>
      <p>${t('recipeCount', recipesIn(all, b).length)}</p></div>${cover(b)}</div>
    </header>
    <div class="chips">${chip(undefined, t('filterAll'), recipesIn(all, b).length)}${b.categories.map((c) => chip(c.id, c.title, recipesIn(all, b, c.id).length)).join('')}${loose && b.categories.length ? chip('', t('noCategory'), loose) : ''}</div>
    ${shown.length ? `<div class="row book-actions"><button class="btn small" data-action="send-book" data-id="${esc(id)}">${svg(I.share, 16)}${cat === undefined ? t('sendBook') : t('sendCat')}</button>${layoutToggle()}</div>` : ''}
    ${shown.length ? `<div class="${gridClass()}">${cards(shown)}</div>` : `<p class="muted">${t('bookEmpty')}</p>`}`;
}

// presets, then own colours already used by any book (so they can be picked again)
const colorChoices = (current) => [...new Set([...BOOK_COLORS, ...S.books().map((b) => b.color), current]
  .filter((c) => BOOK_COLORS.includes(c) || /^#[0-9a-fA-F]{6}$/.test(c || '')).map((c) => (c.startsWith('#') ? c.toUpperCase() : c)))];
const swatch = (c, on) => { const label = BOOK_COLORS.includes(c) ? t('color_' + c) : t('colorOwn'); return `<label class="swatch" style="background:${bookPalette(c).bg}" title="${label}"><input type="radio" name="color" value="${esc(c)}"${on ? ' checked' : ''} aria-label="${label}"><span aria-hidden="true">${svg(I.check, 16)}</span></label>`; };

function coverField(b, color, icon) {
  const canSync = !!S.syncConfig();
  const pending = ui.pendingPhoto;
  const has = pending instanceof Blob || (pending !== 'remove' && b && b.photo);
  const img = pending instanceof Blob ? `<img class="photo loaded" src="${esc(ui.pendingPhotoUrl)}" alt="">` : pending !== 'remove' && b && b.photo ? `<img class="photo" data-photo="${esc(b.photo)}" alt="">` : '';
  const pal = bookPalette(color || 'grape');
  const label = has ? t('photoChange') : t('photoAdd');
  const inner = `${bookPic(icon, color || 'grape')}${img}`;
  return `<div class="form-photo">
      <span class="form-label">${t('bookCover')}</span>
      <div class="form-photo-wrap">
        ${canSync
          ? `<label class="form-photo-box cover-box" style="background:${pal.bg}" title="${label}">${inner}<span class="photo-badge">${svg(I.camera, 16)}${has ? '' : `<span>${label}</span>`}</span><input type="file" id="form-photo" accept="image/*" aria-label="${label}" hidden></label>`
          : `<div class="form-photo-box cover-box off" style="background:${pal.bg}">${inner}</div>`}
        ${canSync && has ? `<button type="button" class="photo-x" data-action="form-photo-remove" aria-label="${t('photoRemove')}" title="${t('photoRemove')}">${svg(I.trash, 16)}</button>` : ''}
      </div>
      ${canSync ? '' : `<p class="hint">${t('photoNeedsSync')}</p>`}
    </div>`;
}

function bookForm(id) {
  const b = id ? S.book(id) : null;
  if (id && !b) return notFound();
  const v = b || { title: '', color: 'grape', categories: [] };
  const confirm = ui.confirmDelete === 'book:' + id;
  return `<form class="form" data-form="book" data-id="${esc(id || '')}">
    <header class="page-head"><h1>${b ? t('editBook') : t('newBook')}</h1></header>
    ${coverField(b, v.color, v.icon)}
    ${bookIconField(v.icon, v.color)}
    <label>${t('fTitle')}<input name="title" required value="${esc(v.title)}" placeholder="${t('bookTitlePh')}"></label>
    <div class="field"><span class="form-label" id="color-label">${t('bookColor')}</span>
      <div class="colors" role="radiogroup" aria-labelledby="color-label">
      ${colorChoices(v.color).map((c) => swatch(c, v.color === c)).join('')}
      <label class="swatch add" title="${t('colorOwn')}"><input type="color" id="color-own" value="#E07A5F" aria-label="${t('colorOwn')}">${svg(I.plus, 18)}</label>
      </div>
    </div>
    <div class="field form-cats"><span class="form-label">${t('categories')}</span>
      <p class="hint">${t('categoriesHint')}</p>
      <ul id="cat-list">${v.categories.map((c) => catRow(c.id, c.title)).join('')}</ul>
      <button type="button" class="btn small" data-action="cat-add">${svg(I.plus, 16)}${t('addCategory')}</button>
    </div>
    <div class="row actions">
      <button class="btn primary" type="submit">${t('save')}</button>
      <a class="btn" href="${b ? '#/b/' + encodeURIComponent(id) : '#/'}">${t('cancel')}</a>
      ${!b ? '' : confirm
        ? `<button type="button" class="btn danger end" data-action="delete-book" data-id="${esc(id)}">${svg(I.trash, 16)}${t('confirmDeleteBook')}</button>`
        : `<button type="button" class="btn round end" data-action="delete-book" data-id="${esc(id)}" aria-label="${t('deleteBook')}" title="${t('deleteBook')}">${svg(I.trash)}</button>`}
    </div>
  </form>`;
}

const catRow = (id, title) => `<li class="cat-row"><span class="field-x"><input data-cat-id="${esc(id)}" value="${esc(title)}" placeholder="${t('categoryPh')}" aria-label="${t('categories')}">${removeBtn.replace('ing-remove', 'cat-remove')}</span></li>`;

// tick books/categories for one recipe
function place(recipeId) {
  const r = S.recipe(recipeId);
  if (!r) return notFound();
  const has = (b, cat) => (r.places || []).some((p) => p.book === b && p.cat === cat);
  const box = (b, cat, label) => `<label class="check-line"><input type="checkbox" data-place-recipe="${esc(recipeId)}" data-place-book="${esc(b)}" data-place-cat="${esc(cat)}"${has(b, cat) ? ' checked' : ''}><span>${label}</span></label>`;
  const list_ = S.books();
  return `<header class="page-head">
      <div><p class="muted">${esc(r.title)}</p><h1>${t('placeTitle')}</h1></div>
      <a class="btn primary small" href="#/r/${encodeURIComponent(recipeId)}">${t('done')}</a>
    </header>
    ${list_.length ? list_.map((b) => `<section class="card-box place-book">
        <h2><span class="dot" style="${bookStyle(b)}"></span>${esc(b.title)}</h2>
        <ul class="check-list">${b.categories.map((c) => `<li>${box(b.id, c.id, esc(c.title))}</li>`).join('')}
        <li>${box(b.id, '', b.categories.length ? t('noCategory') : t('inThisBook'))}</li></ul>
      </section>`).join('') : `<p class="muted">${t('noBooks')}</p>`}
    <a class="btn" href="#/bnew">${svg(I.plus, 16)}${t('newBook')}</a>`;
}

// ---------- recipe ----------
function detail(id) {
  const r = S.recipe(id);
  if (!r) return notFound();
  const servings = ui.servings[id] || r.servings || 2;
  const factor = servings / (r.servings || 2);
  const pantry = S.pantry().map((p) => p.name);
  const check = pantry.length ? checkRecipe(r, pantry, S.staples()) : null;
  const missing = new Set(check ? check.missing : []);
  const src = sourceLabel(r.sourceUrl);
  const addCount = check ? check.missing.length : (r.ingredients || []).length;
  const confirm = ui.confirmDelete === id;
  // buttons on the page background, the photo as a rounded card below them (clear of the iOS status bar, like the book page)
  return `<article class="recipe">
    <div class="book-bar">
      <a class="btn round" href="${esc(ui.backTo || '#/')}" aria-label="${t('back')}" title="${t('back')}">${svg(I.back)}</a>
      ${r.sourceUrl ? `<a class="btn" href="${esc(safeUrl(r.sourceUrl))}" target="_blank" rel="noopener noreferrer">${svg(src === 'Web' ? I.link : I.play, 14)}${esc(src)}</a>` : ''}
    </div>
    <div class="hero" style="background:${tint(r.id)}">${placeholder(r)}${photo(r)}</div>
    <div class="sheet">
      <h1>${esc(r.title)}</h1>
      <div class="chips static">${r.time ? `<span class="chip on-p1">${svg(I.clock, 14)}${esc(r.time)}</span>` : ''}${(r.tags || []).map((g) => `<span class="chip on-p2">${esc(g)}</span>`).join('')}</div>
      ${placeChips(r)}
      <div class="section-head">
        <h2>${t('ingredients')}</h2>
        <div class="stepper" role="group" aria-label="${t('servings')}">
          <button data-action="servings" data-id="${esc(id)}" data-delta="-1" aria-label="${t('fewer')}">−</button>
          <span>${t('servingsN', servings)}</span>
          <button data-action="servings" data-id="${esc(id)}" data-delta="1" aria-label="${t('more')}">+</button>
        </div>
      </div>
      <ul class="ing card-box">${(r.ingredients || []).map((i, n, all) => {
        const head = i.group && i.group !== (all[n - 1] || {}).group ? `<li class="group-head">${esc(i.group)}</li>` : '';
        const miss = missing.has(i);
        const mark = !check ? '' : miss
          ? `<span class="mark miss" role="img" aria-label="${t('missing')}"></span>`
          : `<span class="mark have" role="img" aria-label="${t('have')}">${svg(I.check, 12)}</span>`;
        return `${head}<li>${mark}${(i.amount ?? null) !== null || i.unit ? `<span class="amt">${esc(formatIngredient(i, factor))}</span>` : ''}<span class="name">${esc(i.name)}</span>${miss ? `<span class="miss-label">${t('missing')}</span>` : ''}</li>`;
      }).join('') || `<li class="muted">${t('noIngredients')}</li>`}</ul>
      ${!check ? `<p class="muted small">${t('pantryHint')}</p>` : ''}
      ${addCount ? `<button class="btn primary wide" data-action="to-shopping" data-id="${esc(id)}">${svg(I.plus)}${check ? t('addMissing', addCount) : t('addAll')}</button>` : `<p class="ok-line">${t('allThere')}</p>`}
      ${(r.steps || []).length ? `<h2>${t('steps')}</h2><ol class="steps">${r.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol>` : ''}
      ${r.notes ? `<h2>${t('notes')}</h2><p class="notes">${esc(r.notes)}</p>` : ''}
      <div class="row actions detail-actions">
        <a class="btn" href="#/edit/${encodeURIComponent(id)}">${t('edit')}</a>
        <button class="btn${confirm ? ' danger' : ''}" data-action="delete" data-id="${esc(id)}">${confirm ? t('confirmDelete') : t('delete')}</button>
        ${confirm ? '' : `<span class="icon-btns">
          <button class="btn round" data-action="send" data-id="${esc(id)}" aria-label="${t('send')}" title="${t('send')}">${svg(I.share)}</button>
          <button class="btn round" data-action="pdf" data-id="${esc(id)}" aria-label="${t('pdf')}" title="${t('pdf')}">${svg(I.printer)}</button>
        </span>`}
      </div>
    </div>
  </article>`;
}

// where the recipe sits; every chip opens the book/category picker. Not placed yet → one "add" chip.
function placeChips(r) {
  const to = `#/place/${encodeURIComponent(r.id)}`;
  const chips = (r.places || []).map((p) => { const b = S.book(p.book); return b ? `<a class="place-chip" href="${to}" title="${t('editPlaces')}"><span class="dot" style="${bookStyle(b)}"></span>${placeLabel(b, p.cat)}</a>` : ''; }).join('');
  const v = r.bundle && S.bundle(r.bundle);
  const bundled = v ? `<a class="place-chip" href="#/v/${encodeURIComponent(v.id)}">${svg(I.stack, 14)}${esc(v.title)} · ${t('variantCount', S.variants(v.id).length)}</a>`
    : `<a class="place-chip add" href="#/vpick/${encodeURIComponent(r.id)}">${svg(I.stack, 14)}${t('toBundle')}</a>`;
  return `<div class="places">${chips || `<a class="place-chip add" href="${to}">${svg(I.book, 14)}${t('toBook')}</a>`}${bundled}</div>`;
}

// ---------- variants of one dish ----------
// side by side: the favourite first, each column with ingredients and steps, to find the best one or build a new one
function bundleView(id) {
  const v = S.bundle(id);
  if (!v) return notFound();
  const list_ = S.variants(id).sort((a, b) => (b.id === v.favorite) - (a.id === v.favorite));
  const enc = encodeURIComponent;
  const cmp = ui.compare === id && list_.length > 1 ? compareIngredients(list_, ui.pin) : null;
  const line = (i) => `${(i.amount ?? null) !== null || i.unit ? `<span class="amt">${esc(formatIngredient(i))}</span> ` : ''}${esc(i.name)}`;
  // while comparing, an amount is a button: tap = set it, everything else follows in proportion
  const amt = (r, i) => {
    if (!i.amount) return line(i);
    const unit = normalizeUnit(i.unit) || 'Stk.';
    if (ui.pinEdit && ui.pinEdit.recipe === r.id && ui.pinEdit.index === i.index) {
      return `<form class="pin-form" data-form="pin" data-recipe="${esc(r.id)}" data-index="${i.index}" data-name="${esc(i.name)}" data-unit="${esc(unit)}">
        <input id="pin-in" name="amount" inputmode="decimal" enterkeyhint="done" value="${esc(formatAmount(i.amount))}" aria-label="${t('pinEdit', i.name)}"> <span class="amt">${esc(unit)}</span></form>${esc(i.name)}`;
    }
    return `<button class="amt amt-btn" data-action="pin-edit" data-recipe="${esc(r.id)}" data-index="${i.index}" aria-label="${t('pinEdit', `${formatIngredient(i)} ${i.name}`)}">${esc(formatIngredient(i))}</button> ${esc(i.name)}`;
  };
  const portions = (r, c) => {
    const own = r.servings || 2;
    if (cmp && cmp.factors) return cmp.factors[c] === null ? t('pinNot', cmp.servings) : t('pinServings', formatAmount(cmp.servings * cmp.factors[c]), own);
    return cmp && cmp.servings !== own ? t('compareServings', cmp.servings, own) : t('servingsShort', own);
  };
  const col = (r, c) => {
    const fav = r.id === v.favorite;
    const ing = cmp
      ? cmp.rows.map((cells) => (cells[c].length ? `<li${cells === cmp.pinned ? ' class="pinned"' : ''}>${cells[c].map((i) => `<div>${amt(r, i)}</div>`).join('')}</li>` : `<li${cells === cmp.pinned ? ' class="pinned"' : ''} aria-label="${t('notInRecipe')}"></li>`)).join('')
      : (r.ingredients || []).map((i, n, all) => `${i.group && i.group !== (all[n - 1] || {}).group ? `<li class="group-head">${esc(i.group)}</li>` : ''}<li>${line(i)}</li>`).join('');
    return `<section class="variant${fav ? ' fav' : ''}">
      <div class="v-top"><a class="thumb" href="#/r/${enc(r.id)}" style="background:${tint(r.id)}" tabindex="-1" aria-hidden="true">${placeholder(r)}${photo(r)}</a>
      <div class="variant-head">
        <a class="variant-title" href="#/r/${enc(r.id)}">${esc(r.title)}</a>
        <button class="star-btn${fav ? ' on' : ''}" data-action="favorite" data-id="${esc(id)}" data-recipe="${esc(r.id)}" aria-pressed="${fav}" aria-label="${fav ? t('unmarkFavorite', r.title) : t('markFavorite', r.title)}" title="${t('favorite')}">${svg(I.star, 20)}</button>
      </div>
      ${fav ? `<p class="fav-label">${t('favorite')}</p>` : ''}
      <p class="meta">${r.time ? `${svg(I.clock, 14)}${esc(r.time)} · ` : ''}${portions(r, c)}</p>
      <h3>${t('ingredients')}</h3></div>
      <ul class="v-ing">${ing || `<li class="muted">${t('noIngredients')}</li>`}</ul>
      <div class="v-rest">${(r.steps || []).length ? `<h3>${t('steps')}</h3><ol class="v-steps">${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      <div class="row variant-actions">
        <button class="btn small" data-action="variant-new" data-id="${esc(id)}" data-recipe="${esc(r.id)}" aria-label="${t('asTemplateLabel', r.title)}">${svg(I.plus, 16)}${t('asTemplate')}</button>
        <button class="btn small" data-action="unbundle" data-id="${esc(r.id)}" aria-label="${t('unbundleLabel', r.title)}">${t('unbundle')}</button>
      </div></div>
    </section>`;
  };
  return `<div class="book-bar">
      <a class="btn round" href="${esc(ui.vBack || '#/')}" aria-label="${t('back')}" title="${t('back')}">${svg(I.back)}</a>
      <a class="btn" href="#/vedit/${enc(id)}">${t('edit')}</a>
    </div>
    <header class="page-head"><div><p class="muted">${t('variantCount', list_.length)}</p><h1>${esc(v.title)}</h1></div></header>
    <section class="card-box pad bundle-notes"><h2>${t('bundleNotes')}</h2>${v.notes ? `<p class="notes">${esc(v.notes)}</p>` : `<p class="muted small">${t('bundleNoNotes')}</p>`}</section>
    ${list_.length ? `<div class="row bundle-actions">
      <a class="btn primary small" href="#/vpick/${enc(list_[0].id)}">${svg(I.plus, 16)}${t('newVariant')}</a>
      <button class="btn small" data-action="variant-new" data-id="${esc(id)}" data-recipe="${esc((list_.find((r) => r.id === v.favorite) || list_[0]).id)}">${svg(I.plus, 16)}${t('ownVariant')}</button>
      ${list_.length > 1 ? `<button class="btn small" id="compare-btn" data-action="compare" data-id="${esc(id)}">${cmp ? t('compareOff') : t('compareOn')}</button>` : ''}
    </div>` : ''}
    ${!cmp ? '' : cmp.factors
      ? `<div class="row pin-line"><p class="strong small">${t('pinned', `${formatAmount(ui.pin.amount)} ${ui.pin.unit} ${ui.pin.name.split(/[,(]/)[0].trim()}`)}</p><button class="btn small" data-action="pin-reset">${t('pinReset', cmp.servings)}</button></div>`
      : `<p class="muted small">${t('compareHint', cmp.servings)}</p>`}
    <div class="compare${cmp ? ' aligned' : ''}"${cmp ? ` style="--rows:${cmp.rows.length}"` : ''}>${list_.map(col).join('')}</div>`;
}

function bundleForm(id) {
  const v = S.bundle(id);
  if (!v) return notFound();
  const confirm = ui.confirmDelete === 'bundle:' + id;
  return `<form class="form" data-form="bundle" data-id="${esc(id)}">
    <header class="page-head"><h1>${t('editBundle')}</h1></header>
    <label>${t('fTitle')}<input name="title" required value="${esc(v.title)}" placeholder="${t('bundleTitlePh')}"></label>
    <label>${t('bundleNotes')}<textarea name="notes" rows="6" placeholder="${t('bundleNotesPh')}">${esc(v.notes)}</textarea></label>
    <div class="row actions">
      <button class="btn primary" type="submit">${t('save')}</button>
      <a class="btn" href="#/v/${encodeURIComponent(id)}">${t('cancel')}</a>
      <button type="button" class="btn${confirm ? ' danger' : ''}" data-action="delete-bundle" data-id="${esc(id)}">${confirm ? t('confirmDeleteBundle') : t('deleteBundle')}</button>
    </div>
  </form>`;
}

// pick the recipe to bundle with; already bundled ones show their bundle
function bundlePick(recipeId) {
  const r = S.recipe(recipeId);
  if (!r) return notFound();
  const own = r.bundle && S.bundle(r.bundle);
  const others = S.recipes().filter((x) => x.id !== r.id && !(own && x.bundle === own.id));
  return `<header class="page-head">
      <div><p class="muted">${esc(r.title)}</p><h1>${t('bundlePickTitle')}</h1></div>
      <a class="btn small" href="${own ? '#/v/' + encodeURIComponent(own.id) : '#/r/' + encodeURIComponent(r.id)}">${t('cancel')}</a>
    </header>
    <p class="muted small">${t('bundlePickHint')}</p>
    <label class="search">${svg(I.search, 18)}<input id="pick-search" type="search" placeholder="${t('bundlePickSearch')}" aria-label="${t('bundlePickSearch')}"></label>
    <div class="grid as-list pick-list">${others.map((x) => {
      const xv = x.bundle && S.bundle(x.bundle);
      return `<button class="card pick" data-action="bundle-with" data-id="${esc(r.id)}" data-other="${esc(x.id)}" data-q="${esc(x.title.toLowerCase())}">
        <div class="thumb" style="background:${tint(x.id)}">${placeholder(x)}${photo(x)}</div>
        <div class="card-title">${esc(x.title)}</div>
        ${xv ? `<div class="meta">${svg(I.stack, 14)}${esc(xv.title)}</div>` : x.time ? `<div class="meta">${svg(I.clock, 14)}${esc(x.time)}</div>` : ''}
      </button>`;
    }).join('') || `<p class="muted">${t('bundleNoOthers')}</p>`}</div>`;
}

const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '#');
const notFound = () => `<section class="empty"><h2>${t('notFound')}</h2><a class="btn" href="#/">${t('back')}</a></section>`;

// photo chosen in the form waits here until "Speichern": the recipe id may not exist yet
ui.pendingPhoto = null; // null = unchanged, Blob = new photo, 'remove' = delete

function photoField(r) {
  const canSync = !!S.syncConfig();
  const pending = ui.pendingPhoto;
  const has = pending instanceof Blob || (pending !== 'remove' && r && r.photo);
  const img = pending instanceof Blob ? `<img class="photo loaded" src="${esc(ui.pendingPhotoUrl)}" alt="">` : pending !== 'remove' && r ? photo(r) : '';
  // the placeholder bowl itself is the button: tap it to pick a photo
  const label = has ? t('photoChange') : t('photoAdd');
  const ph = placeholder(r || { tags: [], title: '' });
  const box = `${ph}${img}<span class="photo-badge">${svg(I.camera, 16)}${has ? '' : `<span>${label}</span>`}</span>`;
  return `<div class="form-photo">
      <span class="form-label">${t('fPhoto')}</span>
      <div class="form-photo-wrap">
        ${canSync
          ? `<label class="form-photo-box" id="form-photo-box" style="background:${tint(r ? r.id : 'new')}" title="${label}">${box}<input type="file" id="form-photo" accept="image/*" aria-label="${label}" hidden></label>`
          : `<div class="form-photo-box off" id="form-photo-box" style="background:${tint(r ? r.id : 'new')}">${ph}${img}</div>`}
        ${canSync && has ? `<button type="button" class="photo-x" data-action="form-photo-remove" aria-label="${t('photoRemove')}" title="${t('photoRemove')}">${svg(I.trash, 16)}</button>` : ''}
      </div>
      ${canSync ? '' : `<p class="hint">${t('photoNeedsSync')}</p>`}
    </div>`;
}

// placeholder icon without photo: the first tile (value '') is the default, any other choice is saved as `icon`
// look(key) → [tile background, icon]; the default look is the recipe one (own tint per icon)
function iconPicker(icon, firstLabel, hint, look) {
  const cur = icon && ICONS[icon] ? icon : '';
  const tile = (key, label) => { const [bg, body] = look(key); return `<label class="icon-opt" title="${esc(label)}"><input type="radio" name="icon" value="${key}"${key === cur ? ' checked' : ''}><span class="icon-tile" style="background:${bg}">${body}</span><span class="icon-name">${esc(label)}</span></label>`; };
  return `<fieldset class="form-icons"><legend class="form-label">${t('fIcon')}</legend>
      <p class="hint">${hint}</p>
      <div class="icon-row">${tile('', firstLabel)}${Object.entries(ICONS).map(([k, [label]]) => tile(k, label)).join('')}</div>
    </fieldset>`;
}
// recipe: "Automatisch" follows the tags
const iconField = (r) => iconPicker(r && r.icon, t('iconAuto'), t('fIconHint'),
  (k) => [tint(k || 'auto'), iconSvg(k || iconFor({ ...(r || { tags: [], title: '' }), icon: '' }, ICONS))]);
// book: every tile in the book colour, the icons tone in tone like on the cover
const bookIconField = (icon, color) => iconPicker(icon, t('iconPot'), t('fIconBookHint'), (k) => [bookPalette(color).bg, bookPic(k, color)]);

function edit(id) {
  const r = id ? S.recipe(id) : null;
  if (id && !r) return notFound();
  const v = r || { title: '', time: '', servings: 2, tags: [], sourceUrl: '', ingredients: [], steps: [], notes: '' };
  return `<form class="form" data-form="recipe" data-id="${esc(id || '')}">
    <header class="page-head"><h1>${r ? t('editRecipe') : t('newRecipe')}</h1></header>
    <label>${t('fTitle')}<input name="title" required value="${esc(v.title)}" placeholder="${t('fTitlePh')}"></label>
    ${photoField(r)}
    ${iconField(r)}
    <div class="two">
      <label>${t('fTime')}<input name="time" value="${esc(v.time)}" placeholder="${t('fTimePh')}"></label>
      <label>${t('fServings')}<input name="servings" type="number" min="1" max="50" inputmode="numeric" value="${esc(v.servings)}"></label>
    </div>
    <label>${t('fTags')}<input name="tags" value="${esc((v.tags || []).join(', '))}" placeholder="${t('fTagsPh')}"></label>
    <label>${t('fSource')}<input name="sourceUrl" type="url" value="${esc(v.sourceUrl)}" placeholder="https://…"></label>
    ${ingEditor(v.ingredients)}
    <div class="form-steps"><span class="form-label">${t('fSteps')}</span>
      <ol id="step-list">${(v.steps || []).map(stepRow).join('')}</ol>
      <button type="button" class="btn small" data-action="step-add">${svg(I.plus, 16)}${t('addStep')}</button>
    </div>
    <label>${t('fNotes')}<textarea name="notes" rows="3">${esc(v.notes)}</textarea></label>
    <div class="row actions">
      <button class="btn primary" type="submit">${t('save')}</button>
      <a class="btn" href="${ui.draft && ui.draft.id === id ? ui.draft.back : r ? '#/r/' + encodeURIComponent(id) : '#/'}">${t('cancel')}</a>
    </div>
  </form>`;
}

// ---------- what can I cook ----------
function cook() {
  const pantry = S.pantry();
  const names = pantry.map((p) => p.name);
  const res = suggest(S.recipes(), names, S.staples());
  const row = (x, soon) => `<div class="sug">
      <a class="sug-main" href="#/r/${encodeURIComponent(x.recipe.id)}">
        <span class="sug-thumb" style="background:${tint(x.recipe.id)}">${photo(x.recipe)}</span>
        <span class="sug-text"><span class="sug-title">${esc(x.recipe.title)}</span>
        ${soon ? `<span class="sug-miss">${t('missingList', x.missing.map((m) => m.name).join(', '))}</span>` : `<span class="muted small">${esc(x.recipe.time || '')}</span>`}</span>
      </a>
      ${soon ? `<button class="ring-btn" data-action="soon-to-shopping" data-id="${esc(x.recipe.id)}" aria-label="${t('addMissingShort')}" title="${t('addMissingShort')}">${svg(I.plus, 18)}</button>` : `<span class="pill-ok">${svg(I.check, 12)}${t('allThereShort')}</span>`}
    </div>`;
  return `<header class="page-head"><h1>${t('cookTitle')}</h1></header>
    <section class="card-box pad">
      <div class="label-row"><span class="strong">${t('iHave')}</span>${pantry.length ? `<button class="link-btn" data-action="pantry-clear">${t('clearAll')}</button>` : ''}</div>
      <div class="chips wrap">${pantry.map((p, n) => `<span class="chip ${n % 2 ? 'on-p2' : 'on-p1'}">${esc(p.name)}<button class="chip-x" data-action="pantry-remove" data-id="${esc(p.id)}" aria-label="${t('removeX', p.name)}" title="${t('remove')}">${svg(I.x, 12)}</button></span>`).join('')}</div>
      <label class="search inset">${svg(I.plus, 16)}<input id="pantry-input" placeholder="${t('pantryPh')}" aria-label="${t('pantryLabel')}" enterkeyhint="done"></label>
      <p class="muted small">${t('staplesHint', S.staples().join(', '))}</p>
    </section>
    ${!pantry.length ? `<p class="muted">${t('cookEmpty')}</p>` : !res.now.length && !res.soon.length ? `<p class="muted">${t('cookNone')}</p>` : ''}
    ${res.now.length ? `<h2>${t('readyNow')} <span class="muted count">· ${res.now.length}</span></h2>${res.now.map((x) => row(x, false)).join('')}` : ''}
    ${res.soon.length ? `<h2>${t('smallShop')} <span class="muted count">· ${res.soon.length}</span></h2>${res.soon.map((x) => row(x, true)).join('')}` : ''}`;
}

// ---------- shopping list ----------
// general list (grouped by recipe) + one list per shop. Circle = done, name = edit name and amount, × = delete,
// hold (finger) or drag (mouse) = move, also into another list (SortableJS, set up in initShopSort after each render)
function shop() {
  const items = S.shopping();
  const lists = S.shopLists();
  const known = new Set(lists.map((l) => l.id));
  const open = items.filter((i) => !i.done).length;
  const editing = ui.shopEditing; // item id, or 'list:<id>' while a list is renamed
  const sorted = (arr) => arr.map((x, i) => [x, i]).sort((a, b) => (a[0].order ?? Infinity) - (b[0].order ?? Infinity) || a[1] - b[1]).map((x) => x[0]);
  const general = sorted(items.filter((i) => !known.has(i.list)));
  const groups = new Map();
  for (const it of general) {
    const key = it.recipeId && S.recipe(it.recipeId) ? it.recipeId : (it.recipeId ? 'gone' : 'other');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const order = [...groups.keys()].filter((k) => k !== 'other');
  const title = (k) => (k === 'gone' ? t('fromRecipe') : S.recipe(k).title);
  const x = (action, id, label) => `<button class="ing-x shop-x" data-action="${action}" data-id="${esc(id)}" aria-label="${label}" title="${label}"><span>${svg(I.x, 10, 'stroke-width="3"')}</span></button>`;
  const circle = (i) => `<button class="circle-btn${i.done ? ' done' : ''}" data-action="toggle" data-id="${esc(i.id)}" aria-pressed="${i.done ? 'true' : 'false'}" aria-label="${t('toggleItem', i.name)}">
      <span class="circle" aria-hidden="true">${i.done ? svg(I.check, 14, 'stroke-width="3.2"') : ''}</span></button>`;
  const itemRow = (i) => i.id === editing
    ? `<li class="shop-item editing${i.done ? ' done' : ''}" data-id="${esc(i.id)}">${circle(i)}
        <form class="shop-form" data-form="shop-item" data-id="${esc(i.id)}">
          <input id="se-name" name="name" value="${esc(i.name)}" aria-label="${t('itemName')}" enterkeyhint="done">
          <input id="se-qty" name="qty" class="qty-in" value="${esc(i.qty)}" placeholder="${t('itemQty')}" aria-label="${t('itemQty')}" enterkeyhint="done">
          <button type="submit" hidden></button></form>
        ${x('shop-del', i.id, t('deleteItemX', i.name))}</li>`
    : `<li class="shop-item${i.done ? ' done' : ''}" data-id="${esc(i.id)}">${circle(i)}
        <button class="shop-text" data-action="shop-edit-item" data-id="${esc(i.id)}" aria-label="${t('editItem', i.name)}" aria-description="${t('dragHint')}">
          <span class="name">${esc(i.name)}</span><span class="qty">${esc(i.qty)}</span></button>
        ${x('shop-del', i.id, t('deleteItemX', i.name))}</li>`;
  const addRow = (list) => `<li class="add-li"><label class="add-row">${svg(I.plus, 22)}<input id="shop-input-${esc(list || 'g')}" class="shop-add" data-list="${esc(list)}" placeholder="${t('shopPh')}" aria-label="${t('shopLabel')}" enterkeyhint="done"></label></li>`;
  const group = (k, list_) => `<section class="card-box shop-group" data-key="${esc(k === 'other' || k === 'gone' ? k : 'recipe:' + k)}">
      <h2 class="group-title"><span class="dot" style="background:${k === 'other' ? 'var(--p2)' : tint(k)}"></span>${esc(k === 'other' ? t('other') : title(k))}</h2>
      <ul data-list="" data-group="${esc(k)}">${list_.map(itemRow).join('')}${k === 'other' ? addRow('') : ''}</ul>
    </section>`;
  const shopCard = (l) => {
    const list_ = sorted(items.filter((i) => i.list === l.id));
    if (ui.listDelete === l.id) { // ask what happens to the items; an empty list goes without asking
      return `<section class="card-box shop-group shop-list" data-list-id="${esc(l.id)}" data-key="list:${esc(l.id)}"><div class="list-ask" role="group" aria-label="${t('deleteListQ', l.title)}">
        <p><strong>${t('deleteListQ', l.title)}</strong><br><span class="muted small">${t('deleteListItems', list_.length)}</span></p>
        <div class="row"><button class="btn small" data-action="shop-list-del-keep" data-id="${esc(l.id)}">${t('listItemsToOther')}</button>
        <button class="btn small danger" data-action="shop-list-del-all" data-id="${esc(l.id)}">${t('listItemsDelete')}</button>
        <button class="btn small" data-action="shop-list-del-cancel">${t('cancel')}</button></div></div></section>`;
    }
    const head = editing === 'list:' + l.id
      ? `<form class="list-form" data-form="shop-list" data-id="${esc(l.id)}"><input id="sl-name" name="title" value="${esc(l.title)}" aria-label="${t('listName')}" enterkeyhint="done"><button type="submit" hidden></button></form>`
      : `<span class="dot" style="background:${tint(l.id)}"></span><button class="list-name" data-action="shop-edit-list" data-id="${esc(l.id)}" aria-label="${t('renameList', l.title)}">${esc(l.title)}</button>`;
    return `<section class="card-box shop-group shop-list" data-list-id="${esc(l.id)}" data-key="list:${esc(l.id)}">
      <h2 class="group-title list-title" aria-description="${t('listDragHint')}">${head}${x('shop-list-del', l.id, t('deleteList', l.title))}</h2>
      <ul data-list="${esc(l.id)}">${list_.map(itemRow).join('')}${addRow(l.id)}</ul>
    </section>`;
  };
  // every card can be put in order by its title; cards not placed yet: recipes on top, own lists at the end
  const cards = () => {
    const saved = new Map(S.shopOrder().map((k, i) => [k, i]));
    const all = [...order.map((k) => [k === 'gone' ? 'gone' : 'recipe:' + k, -1, group(k, groups.get(k))]),
      ['other', -1, group('other', groups.get('other') || [])], ...lists.map((l) => ['list:' + l.id, Infinity, shopCard(l)])];
    return all.map((c, i) => [saved.has(c[0]) ? saved.get(c[0]) : c[1], i, c[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((c) => c[2]).join('');
  };
  return `<header class="page-head shop-head">
      <div><p class="muted">${t('shopSummary', open, items.length - open)}</p><h1>${t('shopTitle')}</h1></div>
      ${items.some((i) => i.done) ? `<button class="btn small" data-action="clear-done">${t('clearDone')}</button>` : ''}
    </header>
    <div class="shop-cards">${cards()}</div>
    <div class="new-list" data-new-list><label class="add-row">${svg(I.plus, 22)}<input id="new-shop-list" placeholder="${t('newListPh')}" aria-label="${t('newListLabel')}" enterkeyhint="done"></label></div>`;
}

const shopRows = (ul) => [...ul.querySelectorAll(':scope > li.shop-item')];
function shopOrder(ul, id) {
  // the general list is grouped by recipe: dropped into "Sonstiges" or a recipe's card, the item belongs there
  const g = ul.dataset.group;
  const extra = g === 'other' ? { recipeId: null } : g && g !== 'gone' ? { recipeId: g } : {};
  S.moveShopping(id, ul.dataset.list || '', shopRows(ul).map((li) => li.dataset.id), extra);
  render();
}
let sortables = [];
function initShopSort() {
  sortables.forEach((x) => x.destroy());
  sortables = [];
  if (route().view !== 'einkauf' || ui.shopEditing) return;
  for (const ul of app.querySelectorAll('ul[data-list]')) {
    sortables.push(Sortable.create(ul, {
      group: 'shop', draggable: '.shop-item', animation: 150,
      delay: 300, delayOnTouchOnly: true, touchStartThreshold: 6, // finger: hold first, a swipe still scrolls
      forceFallback: true, fallbackTolerance: 4, // same behaviour in Safari, the iOS home-screen app and Chrome
      ghostClass: 'sort-ghost', chosenClass: 'sort-chosen', dragClass: 'sort-drag',
      scroll: true, scrollSensitivity: 90, bubbleScroll: true,
      fallbackOnBody: true, // the dragged copy floats above every card instead of being clipped by its own
      onStart: () => { ui.sorting = true; navigator.vibrate?.(15); },
      onEnd: (ev) => {
        ui.sorting = false;
        if (!ev.to.hasAttribute('data-new-list')) { shopOrder(ev.to, ev.item.dataset.id); return; }
        // dropped on "Neue Liste": a new list with this item, its name field open (typed text in the field is the name)
        const input = document.getElementById('new-shop-list');
        const lid = S.addShopList(input?.value.trim() || t('newListName'));
        S.moveShopping(ev.item.dataset.id, lid, [ev.item.dataset.id]);
        ui.shopEditing = 'list:' + lid;
        render();
        const f = document.getElementById('sl-name');
        f?.focus();
        f?.select();
      },
    }));
  }
  // the cards themselves: hold (finger) or drag (mouse) a title to bring them in order
  const wrap = app.querySelector('.shop-cards');
  if (wrap) sortables.push(Sortable.create(wrap, {
    group: 'cards', draggable: '.shop-group', handle: '.group-title', filter: '.shop-x, input, .list-ask', preventOnFilter: false, animation: 150,
    delay: 300, delayOnTouchOnly: true, touchStartThreshold: 6, forceFallback: true, fallbackTolerance: 4, fallbackOnBody: true,
    ghostClass: 'sort-ghost', dragClass: 'sort-drag', scroll: true, scrollSensitivity: 90,
    onStart: () => { ui.sorting = true; navigator.vibrate?.(15); },
    onEnd: () => {
      ui.sorting = false;
      const shown = [...wrap.querySelectorAll(':scope > .shop-group')].map((x) => x.dataset.key);
      const gone = S.shopOrder().filter((k) => !shown.includes(k)); // keep places of cards not shown right now (empty recipe groups)
      S.setShopOrder([...shown, ...gone]);
      render();
    },
  }));
  const zone = app.querySelector('[data-new-list]');
  if (zone) sortables.push(Sortable.create(zone, { group: { name: 'shop', pull: false, put: true }, draggable: '.shop-item', ghostClass: 'sort-ghost' }));
}

function saveShopForm(f) {
  if (!f || ui.shopEditing !== (f.dataset.form === 'shop-list' ? 'list:' : '') + f.dataset.id) return;
  ui.shopEditing = null;
  if (f.dataset.form === 'shop-list') S.renameShopList(f.dataset.id, f.title.value);
  else if (f.name.value.trim()) S.updateShopping(f.dataset.id, { name: f.name.value.trim(), qty: f.qty.value.trim() });
  render();
}
// the amount set while comparing; an unchanged value changes nothing
function savePin(f) {
  if (!f || !ui.pinEdit || ui.pinEdit.recipe !== f.dataset.recipe || ui.pinEdit.index !== Number(f.dataset.index)) return;
  ui.pinEdit = null;
  const amount = parseAmount(f.amount.value);
  if (f.amount.value.trim() !== f.amount.defaultValue) {
    if (amount > 0) ui.pin = { recipe: f.dataset.recipe, index: Number(f.dataset.index), name: f.dataset.name, unit: f.dataset.unit, amount };
    else toast(t('pinInvalid'));
  }
  render();
}
app.addEventListener('focusout', (e) => {
  const f = e.target.closest && e.target.closest('.pin-form');
  if (f) setTimeout(() => savePin(f), 250); // a click on another amount or a button runs first
});
// leaving the fields saves; Escape cancels
app.addEventListener('focusout', (e) => {
  const f = e.target.closest && e.target.closest('form.shop-form, form.list-form');
  if (f && !f.contains(e.relatedTarget)) setTimeout(() => saveShopForm(f)); // after a click on × has run
});
app.addEventListener('pointerdown', (e) => { if (e.target.closest('.editing .shop-x')) e.preventDefault(); }); // keep focus, so × deletes in one tap

// ---------- settings ----------
function settings() {
  const cfg = S.syncConfig();
  const state = { local: t('syncLocal'), idle: t('syncIdle'), running: t('syncRunning'), ok: t('syncOk', S.sync.at ? new Date(S.sync.at).toLocaleString('de-DE') : ''), error: t('syncError_' + (S.sync.error || 'server')), offline: t('syncOffline') }[S.sync.state];
  return `<header class="page-head"><h1>${t('settingsTitle')}</h1></header>
    <section class="card-box pad">
      <h2>${t('syncTitle')}</h2>
      <p class="status ${S.sync.state}"><span class="status-dot" aria-hidden="true"></span>${state}</p>
      ${cfg ? `<p class="muted small">${t('syncTo', cfg.owner + '/' + cfg.repo)}</p>
        <div class="row"><button class="btn primary" data-action="sync-now">${t('syncNow')}</button><button class="btn" data-action="sync-off">${t('syncOff')}</button></div>`
      : `<p class="muted small">${t('syncHelp')}</p>
        <form class="form tight" data-form="sync">
          <div class="two"><label>${t('ghOwner')}<input name="owner" required autocapitalize="off" autocorrect="off" spellcheck="false"></label>
          <label>${t('ghRepo')}<input name="repo" required value="CrumbsData" autocapitalize="off" autocorrect="off" spellcheck="false"></label></div>
          <label>${t('ghToken')}<input name="token" type="password" required autocomplete="off" spellcheck="false"><span class="hint">${t('ghTokenHint')}</span></label>
          <button class="btn primary" type="submit">${t('syncConnect')}</button>
        </form>`}
    </section>
    <section class="card-box pad">
      <h2>${t('staplesTitle')}</h2>
      <p class="muted small">${t('staplesText')}</p>
      <textarea id="staples" rows="2" aria-label="${t('staplesTitle')}">${esc(S.staples().join(', '))}</textarea>
    </section>
    <section class="card-box pad">
      <h2>${t('receiveTitle')}</h2>
      <p class="muted small">${t('receiveText')}</p>
      <div class="row"><label class="btn">${t('receiveBtn')}<input type="file" id="import-file" accept="application/json,.json" hidden></label></div>
    </section>
    <section class="card-box pad">
      <h2>${t('backupTitle')}</h2>
      <p class="muted small">${t('backupText')}</p>
      <div class="row"><button class="btn" data-action="export">${t('export')}</button>
      <label class="btn">${t('import')}<input type="file" id="backup-file" accept="application/json,.json" hidden></label></div>
    </section>
    <section class="card-box pad">
      <h2>${t('aboutTitle')}</h2>
      <p class="small">Crumbs ${VERSION} · © 2026 Moritz Poth</p>
      <p class="muted small">${t('license')}</p>
      <p class="small">${t('coffeeText')}</p>
      <a class="btn" href="https://buymeacoffee.com/moritzpoth" target="_blank" rel="noopener noreferrer">${t('coffee')}</a>
    </section>`;
}

// ---------- toast (floating note, never shifts content) ----------
let toastTimer;
function toast(msg, ms = 3000, action = null) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="toast-act">${esc(action[0])}</button>` : ''}<button class="toast-close" aria-label="${t('close')}" title="${t('close')}">${svg(I.x, 14)}</button>`;
  el.className = 'show';
  el.querySelector('.toast-close').onclick = () => (el.className = '');
  if (action) el.querySelector('.toast-act').onclick = () => { el.className = ''; action[1](); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ''), ms);
}

// ---------- events ----------
function addToShopping(r, onlyMissing) {
  const factor = (ui.servings[r.id] || r.servings || 2) / (r.servings || 2);
  const pantry = S.pantry().map((p) => p.name);
  const list_ = onlyMissing && pantry.length ? checkRecipe(r, pantry, S.staples()).missing : r.ingredients || [];
  const already = new Set(S.shopping().filter((s) => s.recipeId === r.id && !s.done).map((s) => s.name.toLowerCase()));
  const items = list_.filter((i) => !already.has(i.name.toLowerCase())).map((i) => ({ name: i.name, qty: formatIngredient({ ...i, amount: i.amountMax ?? i.amount, amountMax: undefined }, factor), recipeId: r.id })); // a range buys the upper end
  if (items.length) S.addShopping(items);
  toast(items.length ? t('addedToList', items.length) : t('alreadyOnList'));
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const id = el.dataset.id;
  const act = el.dataset.action;
  if (!['delete', 'delete-book', 'delete-bundle'].includes(act)) ui.confirmDelete = null;
  switch (act) {
    case 'filter': ui.filter = el.dataset.key; render(); break;
    case 'layout': ui.layout = el.dataset.key; localStorage.setItem('crumbs.layout', ui.layout); render(); break;
    case 'compare': ui.compare = ui.compare === id ? null : id; ui.pin = ui.pinEdit = null; render(); break;
    case 'pin-edit':
      savePin(app.querySelector('.pin-form')); // another amount was still open
      ui.pinEdit = { recipe: el.dataset.recipe, index: Number(el.dataset.index) };
      render();
      document.getElementById('pin-in')?.select();
      break;
    case 'pin-reset': ui.pin = ui.pinEdit = null; render(); break;
    case 'samples': SAMPLES().forEach((r) => S.saveRecipe(r)); toast(t('samplesLoaded')); break;
    case 'servings': {
      const r = S.recipe(id);
      ui.servings[id] = Math.min(50, Math.max(1, (ui.servings[id] || r.servings || 2) + Number(el.dataset.delta)));
      render();
      break;
    }
    case 'to-shopping': addToShopping(S.recipe(id), true); break;
    case 'soon-to-shopping': addToShopping(S.recipe(id), true); break;
    case 'delete':
      if (ui.confirmDelete === id) { ui.confirmDelete = null; S.deleteRecipe(id); go('#/'); toast(t('deleted')); } else { ui.confirmDelete = id; render(); }
      break;
    case 'pantry-remove': S.removePantry(id); break;
    case 'pantry-clear': S.clearPantry(); break;
    case 'toggle': S.toggleShopping(id); break;
    case 'clear-done': S.clearDone(); break;
    case 'shop-edit-item': ui.shopEditing = id; render(); document.getElementById('se-name')?.focus(); break;
    case 'shop-edit-list': ui.shopEditing = 'list:' + id; render(); document.getElementById('sl-name')?.focus(); break;
    case 'shop-del': { ui.shopEditing = null; const old = S.deleteShopping(id); render(); toast(t('itemDeleted'), 5000, [t('undo'), () => { S.restoreShopping(old); render(); }]); break; }
    case 'shop-list-del':
      ui.shopEditing = null;
      if (S.shopping().some((i) => i.list === id)) ui.listDelete = id; else S.deleteShopList(id);
      render();
      break;
    case 'shop-list-del-keep': ui.listDelete = null; S.deleteShopList(id, false); render(); toast(t('listDeleted')); break;
    case 'shop-list-del-all': ui.listDelete = null; S.deleteShopList(id, true); render(); toast(t('listDeletedAll')); break;
    case 'shop-list-del-cancel': ui.listDelete = null; render(); break;
    case 'sync-now': S.syncNow().then(() => S.sync.state === 'ok' && toast(t('synced'))); break;
    case 'sync-off': S.setSyncConfig(null); toast(t('syncDisconnected')); break;
    case 'export': exportBackup(); break;
    case 'pdf': exportPdf(S.recipe(id)); break;
    case 'send': { const r = S.recipe(id); if (r) sendShare([r], null, undefined, r.title); break; }
    case 'send-book': {
      const b = S.book(id);
      const cat = ui.bookCat[id];
      if (b) sendShare(recipesIn(S.recipes(), b, cat), b, cat, cat ? `${b.title} – ${(b.categories.find((c) => c.id === cat) || {}).title || t('noCategory')}` : b.title);
      break;
    }
    case 'incoming-accept': acceptIncoming(); break;
    case 'incoming-discard': ui.incoming = null; go('#/'); break;
    case 'form-photo-remove': ui.pendingPhoto = 'remove'; redrawPhotoField(); break;
    case 'book-cat': ui.bookCat[id] = el.dataset.key === '*' ? undefined : el.dataset.key; render(); break;
    case 'cat-add': {
      document.getElementById('cat-list').insertAdjacentHTML('beforeend', catRow('', ''));
      document.querySelector('#cat-list li:last-child input').focus();
      break;
    }
    case 'cat-remove': el.closest('li').remove(); break;
    case 'ing-remove': el.closest('li').remove(); growIngList(); break;
    case 'step-add': addStep(); break;
    case 'step-remove': el.closest('li').remove(); break;
    case 'ing-group': {
      // the new section goes before the empty last row, so the next ingredient lands under it
      const list = document.getElementById('ing-list');
      const last = list.lastElementChild;
      if (last && rowEmpty(last)) last.insertAdjacentHTML('beforebegin', groupRow()); else list.insertAdjacentHTML('beforeend', groupRow());
      growIngList();
      list.querySelector('.ing-row.group:last-of-type input, .ing-row.group input:placeholder-shown')?.focus();
      break;
    }
    case 'bundle-with': {
      const vid = S.bundleWith(id, el.dataset.other);
      if (vid) { go('#/v/' + encodeURIComponent(vid)); toast(t('bundleJoined')); }
      break;
    }
    case 'favorite': { const v = S.bundle(id); if (v) S.saveBundle({ id, favorite: v.favorite === el.dataset.recipe ? '' : el.dataset.recipe }); break; }
    case 'variant-new': {
      const from = S.recipe(el.dataset.recipe);
      if (!from) break;
      const nid = S.copyVariant(id, from.id, de.myVariant(from.title), de.basedOn(from.title) + (from.notes ? '\n\n' + from.notes : ''));
      ui.draft = { id: nid, back: '#/v/' + encodeURIComponent(id) }; // leaving the form without saving removes it again
      go('#/edit/' + encodeURIComponent(nid));
      break;
    }
    case 'unbundle': S.unbundle(id); toast(t('unbundled')); break;
    case 'delete-bundle':
      if (ui.confirmDelete === 'bundle:' + id) { ui.confirmDelete = null; S.deleteBundle(id); go(ui.vBack || '#/'); toast(t('bundleDeleted')); } else { ui.confirmDelete = 'bundle:' + id; render(); }
      break;
    case 'delete-book':
      if (ui.confirmDelete === 'book:' + id) { ui.confirmDelete = null; S.deleteBook(id); go('#/'); toast(t('bookDeleted')); } else { ui.confirmDelete = 'book:' + id; render(); }
      break;
      break;
  }
});

app.addEventListener('input', (e) => {
  if (e.target.closest('#ing-list')) growIngList();
  if (e.target.matches('#step-list textarea')) fit(e.target);
  if (e.target.id === 'search') {
    ui.query = e.target.value;
    document.getElementById('grid').innerHTML = cards();
  }
  if (e.target.id === 'pick-search') {
    const q = e.target.value.trim().toLowerCase();
    app.querySelectorAll('.pick').forEach((b) => { b.hidden = !!q && !b.dataset.q.includes(q); });
  }
});

app.addEventListener('keydown', (e) => {
  const item = e.target.closest && e.target.closest('.shop-item');
  if (e.key === 'Escape' && ui.pinEdit) { ui.pinEdit = null; render(); return; }
  if (e.key === 'Escape' && ui.shopEditing) { ui.shopEditing = null; render(); return; }
  if (item && !ui.shopEditing && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { // keyboard way to move a row
    e.preventDefault();
    const to = e.key === 'ArrowUp' ? item.previousElementSibling : item.nextElementSibling;
    if (!to || !to.dataset.id) return;
    e.key === 'ArrowUp' ? to.before(item) : to.after(item);
    shopOrder(item.parentElement, item.dataset.id);
    app.querySelector(`.shop-item[data-id="${CSS.escape(item.dataset.id)}"] .shop-text`)?.focus();
    return;
  }
  if (e.key !== 'Enter' || e.isComposing) return;
  // Enter in a step confirms it and opens the next one (Shift+Enter still makes a line break)
  const step = e.target.closest && e.target.closest('#step-list .step-row');
  if (step) {
    if (e.shiftKey) return;
    e.preventDefault();
    if (e.target.value.trim()) addStep(step);
    return;
  }
  // Enter in an ingredient row jumps to the next row's product instead of saving the form
  const row = e.target.closest && e.target.closest('#ing-list .ing-row');
  if (row) {
    e.preventDefault();
    growIngList();
    (row.nextElementSibling || row).querySelector('input')?.focus();
    return;
  }
  if (e.target.id === 'pantry-input' && e.target.value.trim()) { S.addPantry(e.target.value); }
  else if (e.target.classList.contains('shop-add') && e.target.value.trim()) { S.addShoppingText(e.target.value, e.target.dataset.list); }
  else if (e.target.id === 'new-shop-list' && e.target.value.trim()) { S.addShopList(e.target.value); render(); }
  else return;
  e.preventDefault();
});

app.addEventListener('change', async (e) => {
  if (e.target.name === 'icon' && e.target.closest('form[data-form="recipe"]')) {
    // the photo box previews the placeholder; "Automatisch" follows what is typed in title and tags right now
    const f = e.target.form;
    const key = e.target.value || iconFor({ title: f.title.value, tags: f.tags.value.split(',') }, ICONS);
    f.querySelector('#form-photo-box > svg.bowl')?.replaceWith(document.createRange().createContextualFragment(iconSvg(key)));
    return;
  }
  if (e.target.id === 'color-own') {
    const c = e.target.value.toUpperCase();
    const box = [...app.querySelectorAll('.colors input[name=color]')].find((x) => x.value.toUpperCase() === c);
    if (box) box.checked = true;
    else { e.target.closest('label').insertAdjacentHTML('beforebegin', swatch(c, true)); }
    redrawPhotoField();
    return;
  }
  if ((e.target.name === 'color' || e.target.name === 'icon') && e.target.closest('form[data-form=book]')) { redrawPhotoField(); return; }
  if (e.target.dataset.placeRecipe) { S.togglePlace(e.target.dataset.placeRecipe, e.target.dataset.placeBook, e.target.dataset.placeCat); return; }
  if (e.target.closest('#ing-list')) growIngList();
  if (e.target.id === 'staples') { S.setStaples(e.target.value); toast(t('saved')); }
  if (e.target.id === 'form-photo' && e.target.files[0]) {
    try {
      const blob = await shrink(e.target.files[0]);
      if (ui.pendingPhotoUrl) URL.revokeObjectURL(ui.pendingPhotoUrl);
      ui.pendingPhoto = blob;
      ui.pendingPhotoUrl = URL.createObjectURL(blob);
      redrawPhotoField();
    } catch {
      toast(t('photoFailed'), 8000);
    }
    return;
  }
  if ((e.target.id === 'import-file' || e.target.id === 'backup-file') && e.target.files[0]) {
    try {
      const text = await e.target.files[0].text();
      const shared = unpackShare(text);
      if (shared) { ui.incoming = shared; go('#/empfangen'); } else toast(t('imported', S.importJson(text)));
    } catch {
      toast(t('importFailed'), 8000);
    }
    e.target.value = '';
  }
});

app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'pin') { savePin(f); return; }
  if (f.dataset.form === 'shop-item' || f.dataset.form === 'shop-list') { saveShopForm(f); return; }
  if (f.dataset.form === 'recipe') {
    if (ui.draft && ui.draft.id === f.dataset.id) ui.draft = null; // saved: the new variant stays
    const id = S.saveRecipe({
      ...(f.dataset.id ? { id: f.dataset.id } : {}),
      title: v.title.trim() || t('untitled'),
      time: v.time.trim(),
      servings: Math.max(1, Number(v.servings) || 2),
      tags: v.tags.split(',').map((x) => x.trim()).filter(Boolean),
      sourceUrl: v.sourceUrl.trim(),
      ingredients: readIngList(f),
      steps: [...f.querySelectorAll('#step-list textarea')].map((x) => x.value.trim().replace(/\s*\n\s*/g, ' ')).filter(Boolean),
      notes: v.notes.trim(),
      icon: v.icon && ICONS[v.icon] ? v.icon : undefined, // undefined = automatic, dropped when saved
    });
    delete ui.servings[id];
    const pending = ui.pendingPhoto;
    ui.pendingPhoto = null;
    go('#/r/' + encodeURIComponent(id));
    if (pending === 'remove') S.removePhoto(id);
    if (pending instanceof Blob) {
      toast(t('photoUploading'), 60000);
      try { await S.setPhoto(id, pending); toast(t('saved')); } catch { toast(t('photoFailed'), 8000); }
    } else toast(t('saved'));
  }
  if (f.dataset.form === 'book') {
    const categories = [...f.querySelectorAll('[data-cat-id]')].map((i) => ({ id: i.dataset.catId || Math.random().toString(36).slice(2, 10), title: i.value.trim() })).filter((c) => c.title);
    const id = S.saveBook({ ...(f.dataset.id ? { id: f.dataset.id } : {}), title: v.title.trim() || t('untitledBook'), color: v.color || 'grape', icon: v.icon && ICONS[v.icon] ? v.icon : undefined, categories });
    const pending = ui.pendingPhoto;
    ui.pendingPhoto = null;
    go('#/b/' + encodeURIComponent(id));
    if (pending === 'remove') S.setBookPhoto(id, null);
    if (pending instanceof Blob) {
      toast(t('photoUploading'), 60000);
      try { await S.setBookPhoto(id, pending); toast(t('saved')); } catch { toast(t('photoFailed'), 8000); }
    } else toast(t('saved'));
  }
  if (f.dataset.form === 'bundle') {
    S.saveBundle({ id: f.dataset.id, title: v.title.trim() || t('untitled'), notes: v.notes.trim() });
    go('#/v/' + encodeURIComponent(f.dataset.id));
    toast(t('saved'));
  }
  if (f.dataset.form === 'sync') {
    S.setSyncConfig({ owner: v.owner.trim(), repo: v.repo.trim(), token: v.token.trim(), path: 'crumbs.json' });
    await S.syncNow();
    if (S.sync.state === 'ok') toast(t('synced'));
    else if (S.sync.state === 'error') { const kind = S.sync.error; S.setSyncConfig(null); toast(t('syncError_' + kind), 8000); }
  }
});

// Photos from the iPhone camera are 12 MP: scale to 1200 px on the long side, JPEG ~150 KB, orientation applied.
async function shrink(file, max = 1200) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.82));
}

// on iPhone the share sheet is the way into Files / iCloud Drive / print; on the Mac a normal download
async function saveFile(file, done, share = matchMedia('(pointer: coarse)').matches) {
  if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name }); return; } catch (err) {
      if (err.name === 'AbortError') return;
      // Safari only shares right after a tap: after slow work (photo download) ask for one more tap
      if (err.name === 'NotAllowedError') { toast(t('fileReady'), 15000, [t('share'), () => saveFile(file, done, share)]); return; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(done);
}

async function exportBackup() {
  const name = `crumbs-backup-${new Date().toISOString().slice(0, 10)}.json`;
  saveFile(new File([S.exportJson()], name, { type: 'application/json' }), t('exported'));
}

// ---------- send to / receive from another Crumbs user ----------
async function sendShare(recipes, book, cat, title) {
  if (!recipes.length) return;
  const share = makeShare(recipes, book, cat);
  const withPhoto = recipes.filter((r) => r.photo);
  if (withPhoto.length) toast(t('sendPreparing'), 60000);
  share.photos = {};
  for (const r of withPhoto) {
    try {
      const blob = await shrink(await (await fetch(await S.photoUrl(r.photo))).blob(), 900);
      share.photos[r.photo] = await new Promise((ok, fail) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = fail; fr.readAsDataURL(blob); });
    } catch { /* offline or no sync: this recipe goes without its photo */ }
  }
  const name = `${String(title || 'Rezepte').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'Rezepte'} (Crumbs).json`;
  saveFile(new File([JSON.stringify(share)], name, { type: 'application/json' }), t('sendSaved'), true);
}

ui.incoming = null; // { recipes, books, photos } waiting for "Übernehmen"

function incoming() {
  const s = ui.incoming;
  if (!s) return `<section class="empty"><h2>${t('incomingNone')}</h2><a class="btn" href="#/einstellungen">${t('back')}</a></section>`;
  const photos = Object.keys(s.photos).length;
  return `<header class="page-head"><h1>${t('incomingTitle')}</h1></header>
    ${s.books.map((b) => `<section class="card-box pad place-book"><h2><span class="dot" style="${bookStyle(b)}"></span>${esc(b.title)}</h2>
      ${b.categories.length ? `<p class="muted small">${b.categories.map((c) => esc(c.title)).join(' · ')}</p>` : ''}</section>`).join('')}
    <ul class="card-box incoming-list">${s.recipes.map((r) => `<li>${s.photos[r.id] ? `<img src="${esc(s.photos[r.id])}" alt="">` : `<span class="no-photo" style="background:${tint(r.id)}"></span>`}<span>${esc(r.title)}</span></li>`).join('')}</ul>
    <p class="muted small">${t('incomingText', s.recipes.length)}${photos && !S.syncConfig() ? ' ' + t('incomingNoSync') : ''}</p>
    <div class="row actions">
      <button class="btn primary" data-action="incoming-accept">${t('accept')}</button>
      <button class="btn" data-action="incoming-discard">${t('discard')}</button>
    </div>`;
}

async function acceptIncoming() {
  const s = ui.incoming;
  if (!s) return;
  ui.incoming = null;
  S.addShared(s);
  go(s.books.length ? `#/b/${encodeURIComponent(s.books[0].id)}` : s.recipes.length === 1 ? `#/r/${encodeURIComponent(s.recipes[0].id)}` : '#/');
  const photos = S.syncConfig() ? Object.entries(s.photos) : [];
  let failed = 0;
  for (const [n, [id, src]] of photos.entries()) {
    toast(t('photosSaving', n + 1, photos.length), 60000);
    // re-encoded through a canvas: only real pixels reach the data repo
    try { await S.setPhoto(id, await shrink(await (await fetch(src)).blob())); } catch { failed += 1; }
  }
  toast(failed ? t('receivedPhotosFailed', failed) : t('received', s.recipes.length), failed ? 8000 : 3000);
}

// browser font metrics for the PDF's Helvetica (Arial has the same widths)
let measureCtx;
function measure(text, bold, size) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${bold ? 'bold ' : ''}100px Helvetica, Arial, sans-serif`;
  return (measureCtx.measureText(text).width * size) / 100;
}

// the cover cut to 8:5 and re-encoded as JPEG (any image type works, the PDF embeds JPEG as is)
async function pdfPhoto(path) {
  try {
    const url = path && (await S.photoUrl(path));
    if (!url) return null;
    const img = await createImageBitmap(await (await fetch(url)).blob());
    const sh = Math.min(img.height, img.width / 1.6), sw = sh * 1.6;
    const w = Math.round(Math.min(1200, sw)), h = Math.round(w / 1.6);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    canvas.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
    img.close();
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
    return blob && { jpeg: new Uint8Array(await blob.arrayBuffer()), w, h };
  } catch { return null; } // offline or broken photo: the PDF simply has none
}

async function exportPdf(r) {
  if (!r) return;
  const servings = ui.servings[r.id] || r.servings || 2;
  const factor = servings / (r.servings || 2);
  const bytes = recipePdf({
    title: r.title,
    meta: [r.time, `${servings} ${servings === 1 ? t('portion1') : t('portionN')}`, ...(r.tags || [])],
    source: /^https?:\/\//i.test(r.sourceUrl || '') ? r.sourceUrl : '',
    photo: await pdfPhoto(r.photo),
    ingredients: (r.ingredients || []).map((i) => ({ group: i.group, amount: formatIngredient(i, factor), name: i.name })),
    steps: r.steps || [],
    notes: r.notes || '',
    labels: { ingredients: t('ingredients'), steps: t('steps'), notes: t('notes'), page: (p, of) => `${p} / ${of}` },
  }, measure);
  const name = `${(r.title || 'Rezept').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'Rezept'}.pdf`;
  saveFile(new File([bytes], name, { type: 'application/pdf' }), t('pdfSaved'));
}

S.subscribe(() => {
  if (app.querySelector('form[data-form=recipe], form[data-form=book], form[data-form=bundle], #pick-search')) return; // a sync while typing would otherwise reset the form
  if (ui.shopEditing || ui.pinEdit || ui.sorting) return; // typing a name or dragging a row: a sync must not redraw under the finger
  if (app.querySelector('.place-book')) return; // tick lists: the checkbox already shows the change, a redraw would steal fast clicks
  render();
});
addEventListener('hashchange', (e) => {
  // remember where a recipe was opened from (book + category, cook, list), so its back button returns there;
  // edit and the book picker are steps inside the recipe and keep the old target
  const from = new URL(e.oldURL).hash || '#/';
  if (location.hash.startsWith('#/r/') && !/^#\/(r|edit|place|vpick)\//.test(from)) ui.backTo = /^#\/?(b\/|v\/|kochen|$)/.test(from) ? from : '#/';
  if (location.hash.startsWith('#/v/') && /^#\/?(b\/|$)/.test(from)) ui.vBack = from; // a variants page returns to its list or book
  ui.confirmDelete = null;
  ui.shopEditing = null;
  ui.pinEdit = null;
  ui.listDelete = null;
  const r = route();
  if (ui.draft && !(r.view === 'edit' && r.id === ui.draft.id)) { S.deleteRecipe(ui.draft.id); ui.draft = null; } // cancelled new variant
  if (!/^#\/(new|edit|bnew|bedit)/.test(location.hash)) ui.pendingPhoto = null;
  render();
  scrollTo(0, 0);
});
render();
if (S.syncConfig()) S.syncNow();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
