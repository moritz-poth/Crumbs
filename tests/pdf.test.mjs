import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recipePdf, winAnsi, wrap } from '../js/pdf.js';

const measure = (s, bold, size) => s.length * size * (bold ? 0.58 : 0.52);
const labels = { ingredients: 'Zutaten', steps: 'Zubereitung', notes: 'Notizen', page: (p, of) => `${p} / ${of}` };
const latin1 = (bytes) => Buffer.from(bytes).toString('latin1');

function check(bytes) {
  const s = latin1(bytes);
  assert.ok(s.startsWith('%PDF-1.4') && s.trimEnd().endsWith('%%EOF'));
  // every xref offset points at its "n 0 obj"
  const xref = +s.match(/startxref\n(\d+)/)[1];
  const rows = s.slice(xref).split('\n').slice(3).filter((l) => / n $/.test(l));
  rows.forEach((row, i) => assert.equal(s.slice(+row.slice(0, 10)).split('\n')[0], `${i + 1} 0 obj`));
  return s;
}

test('one page with umlauts, groups and steps', () => {
  const s = check(recipePdf({
    title: 'Käsespätzle', meta: ['30 Min', '4 Portionen'], source: '', photo: null, notes: 'Röstzwiebeln – nicht vergessen 🧅',
    ingredients: [{ group: 'Teig', amount: '400 g', name: 'Mehl' }, { amount: '', name: 'Salz' }], steps: ['Teig rühren.', 'Kochen.'], labels,
  }, measure));
  assert.match(s, /\/Count 1 /);
  assert.ok(s.includes(Buffer.from(winAnsi('Käsespätzle')).toString('hex')));
  assert.ok(!s.includes('1 / 1')); // no page number on a single page
});

test('long recipe flows onto more pages, photo embedded', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const s = check(recipePdf({
    title: 'Lang', meta: [], source: 'https://example.com', photo: { jpeg, w: 2, h: 1 }, notes: '',
    ingredients: Array.from({ length: 80 }, (_, i) => ({ amount: `${i} g`, name: `Zutat ${i}` })), steps: Array(30).fill('Rühren und warten, bis es fertig ist. '.repeat(4)), labels,
  }, measure));
  assert.match(s, /\/Count [3-9] /);
  assert.match(s, /\/Subtype \/Image \/Width 2 \/Height 1/);
});

test('winAnsi maps typographic characters and drops emoji', () => {
  assert.deepEqual(winAnsi('ä–„⅓🧅'), [0xe4, 0x96, 0x84, 0x31, 0x2f, 0x33]);
});

test('wrap keeps lines inside the width and breaks overlong words', () => {
  const lines = wrap('eins zwei drei Donaudampfschifffahrtsgesellschaft', 60, measure, false, 10);
  assert.ok(lines.every((l) => measure(l, false, 10) <= 60));
  assert.equal(lines.join('').replace(/ /g, ''), 'einszweidreiDonaudampfschifffahrtsgesellschaft');
});
