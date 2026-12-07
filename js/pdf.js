// A small PDF writer for one recipe on A4: no library, Helvetica (built into every PDF reader), optional JPEG photo.
// Text widths come from `measure(text, bold, size)` so the caller can use the browser's font metrics
// (Arial/Helvetica share them); tests pass a simple stand-in.

const W = 595.28, H = 841.89, M = 48;
const INK = '#22223B', GRAPE = '#4A4E69', ASH = '#9A8C98', ALMOND = '#C9ADA7', PASTEL = '#E6D5CF';

// Helvetica speaks WinAnsi: Latin-1 plus a few typographic characters; everything else becomes "?"
const WIN = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
const SPELL = { '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', ' ': ' ', ' ': ' ', ' ': ' ', '−': '-', '×': 'x' };
export function winAnsi(s) {
  const out = [];
  for (const ch of String(s ?? '').replace(/[⅓⅔⅛   −]/g, (c) => SPELL[c])) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) out.push(c);
    else if (c >= 160 && c <= 255) out.push(c);
    else if (WIN[ch]) out.push(WIN[ch]);
    else if (c > 0xffff || (c >= 0x2600 && c <= 0x27bf) || c === 0xfe0f || c === 0x200d) continue; // emoji: drop
    else out.push(63);
  }
  return out;
}
const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
const rgb = (h, op) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ') + ' ' + op;
const n = (v) => +v.toFixed(2);

// split text into lines of at most `width`; a word longer than a line is broken by characters
export function wrap(text, width, measure, bold, size) {
  const lines = [];
  for (const para of String(text ?? '').split(/\n/)) {
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (measure(word, bold, size) > width) {
        let k = word.length - 1;
        while (k > 1 && measure(word.slice(0, k), bold, size) > width) k--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, k));
        word = word.slice(k);
      }
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next, bold, size) > width) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/**
 * recipe: { title, meta: [..], source, photo: { jpeg: Uint8Array, w, h } | null,
 *           ingredients: [{ group, amount, name }], steps: [..], notes, labels: { ingredients, steps, notes, page(n, total) } }
 */
export function recipePdf(recipe, measure) {
  const pages = [];
  const page = (i) => (pages[i] ??= []);
  const text = (p, x, y, s, size, bold, color) => page(p).push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color, 'rg')} ${n(x)} ${n(y)} Td <${hex(winAnsi(s))}> Tj ET`);

  // ---- head: photo, title, meta line ----
  let y = H - M;
  if (recipe.photo) {
    const ph = (W - 2 * M) * recipe.photo.h / recipe.photo.w;
    page(0).push(`q ${roundRect(M, y - ph, W - 2 * M, ph, 10)} W n ${n(W - 2 * M)} 0 0 ${n(ph)} ${M} ${n(y - ph)} cm /Im1 Do Q`);
    y -= ph + 30;
  } else y -= 10;
  for (const line of wrap(recipe.title, W - 2 * M, measure, true, 26)) { y -= 26; text(0, M, y, line, 26, true, INK); y -= 4; }
  const meta = recipe.meta.filter(Boolean).join('  ·  ');
  if (meta) for (const line of wrap(meta, W - 2 * M, measure, false, 10.5)) { y -= 16; text(0, M, y, line, 10.5, false, GRAPE); }
  if (recipe.source) for (const line of wrap(recipe.source, W - 2 * M, measure, false, 8.5)) { y -= 13; text(0, M, y, line, 8.5, false, ASH); }
  y -= 16;
  page(0).push(`${rgb(ALMOND, 'RG')} 0.8 w ${M} ${n(y)} m ${n(W - M)} ${n(y)} l S`);
  const top = y - 26, bottom = M + 30;

  // ---- two columns that each flow onto further pages ----
  const column = (x, width) => {
    const c = { p: 0, y: top };
    c.need = (h) => { if (c.y - h < bottom) { c.p += 1; c.y = H - M; } };
    c.heading = (s) => { c.need(40); c.y -= 13; text(c.p, x, c.y, s, 13, true, INK); c.y -= 12; };
    return c;
  };
  const LW = 168, GAP = 30, RX = M + LW + GAP, RW = W - M - RX;

  const L = column(M, LW);
  if (recipe.ingredients.length) L.heading(recipe.labels.ingredients);
  recipe.ingredients.forEach((ing, i, all) => {
    if (ing.group && ing.group !== (all[i - 1] || {}).group) {
      L.need(36); L.y -= 8;
      for (const line of wrap(ing.group.toUpperCase(), LW, measure, true, 8.5)) { L.y -= 11; text(L.p, M, L.y, line, 8.5, true, GRAPE); }
      L.y -= 4;
    }
    // amount in bold, then the name; continuation lines are indented a little
    const amt = ing.amount ? `${ing.amount} ` : '';
    const aw = amt ? measure(amt, true, 10.5) : 0;
    const lines = wrap(ing.name, LW - aw, measure, false, 10.5);
    lines.forEach((line, k) => {
      L.need(15); L.y -= 14.5;
      if (k === 0 && amt) text(L.p, M, L.y, amt, 10.5, true, GRAPE);
      text(L.p, M + aw, L.y, line, 10.5, false, INK);
    });
    L.y -= 2.5;
  });

  const R = column(RX, RW);
  if (recipe.steps.length) R.heading(recipe.labels.steps);
  recipe.steps.forEach((step, i) => {
    const lines = wrap(step, RW - 28, measure, false, 10.5);
    R.need(15 * Math.min(lines.length, 2) + 4);
    const num = String(i + 1), cy = R.y - 10.5;
    page(R.p).push(`${rgb(PASTEL, 'rg')} ${circle(RX + 9, cy, 9)} f`);
    text(R.p, RX + 9 - measure(num, true, 9) / 2, cy - 3.2, num, 9, true, INK);
    lines.forEach((line) => { R.need(15); R.y -= 15; text(R.p, RX + 28, R.y + 0.5, line, 10.5, false, INK); });
    R.y -= 9;
  });
  if (recipe.notes) {
    R.y -= 6; R.heading(recipe.labels.notes);
    for (const line of wrap(recipe.notes, RW, measure, false, 10.5)) { R.need(15); R.y -= 15; text(R.p, RX, R.y, line, 10.5, false, INK); }
  }

  // ---- footer: bowl + "Crumbs" left, page number right ----
  pages.forEach((_, p) => {
    const fy = M - 6;
    page(p).push(`${rgb(GRAPE, 'RG')} 1.1 w 1 J 1 j ${M} ${fy + 9} m ${M} ${fy - 1} ${M + 16} ${fy - 1} ${M + 16} ${fy + 9} c h S ${M + 6} ${fy - 1.5} m ${M + 10} ${fy - 1.5} l S`);
    text(p, M + 22, fy, 'Crumbs', 8.5, true, GRAPE);
    if (pages.length > 1) { const s = recipe.labels.page(p + 1, pages.length); text(p, W - M - measure(s, false, 8.5), fy, s, 8.5, false, ASH); }
  });

  return assemble(pages, recipe);
}

function roundRect(x, y, w, h, r) {
  const k = r * 0.5523;
  return [`${n(x + r)} ${n(y)} m`, `${n(x + w - r)} ${n(y)} l`, `${n(x + w - r + k)} ${n(y)} ${n(x + w)} ${n(y + r - k)} ${n(x + w)} ${n(y + r)} c`,
    `${n(x + w)} ${n(y + h - r)} l`, `${n(x + w)} ${n(y + h - r + k)} ${n(x + w - r + k)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)} c`,
    `${n(x + r)} ${n(y + h)} l`, `${n(x + r - k)} ${n(y + h)} ${n(x)} ${n(y + h - r + k)} ${n(x)} ${n(y + h - r)} c`,
    `${n(x)} ${n(y + r)} l`, `${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)} c h`].join(' ');
}
const circle = (cx, cy, r) => roundRect(cx - r, cy - r, 2 * r, 2 * r, r);

function assemble(pages, recipe) {
  const enc = new TextEncoder();
  const objs = []; // index + 1 = object number
  const add = (o) => (objs.push(o), objs.length);
  const catalog = add(null), pagesObj = add(null);
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const img = recipe.photo ? add([`<< /Type /XObject /Subtype /Image /Width ${recipe.photo.w} /Height ${recipe.photo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${recipe.photo.jpeg.length} >>\nstream\n`, recipe.photo.jpeg, '\nendstream']) : 0;
  const res = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${img ? ` /XObject << /Im1 ${img} 0 R >>` : ''} >>`;
  const kids = pages.map((ops) => {
    const body = ops.join('\n');
    const content = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources ${res} /Contents ${content} 0 R >>`);
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  // title as UTF-16 so readers show umlauts in the window title
  const title = [...String(recipe.title)].flatMap((ch) => { const c = ch.codePointAt(0); return c > 0xffff ? [] : [c >> 8, c & 255]; });
  const info = add(`<< /Title <feff${hex(title)}> /Producer (Crumbs) >>`);

  const chunks = [];
  let size = 0;
  const put = (part) => { const b = typeof part === 'string' ? enc.encode(part) : part; chunks.push(b); size += b.length; };
  put('%PDF-1.4\n');
  put(new Uint8Array([37, 226, 227, 207, 211, 10])); // binary marker line
  const offsets = objs.map((o, i) => { const at = size; put(`${i + 1} 0 obj\n`); [].concat(o).forEach(put); put('\nendobj\n'); return at; });
  const xref = size;
  put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  put(`trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}
