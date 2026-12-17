/* tests/worlds.test.mjs — each case study opens in its project's own world.

   The worlds (assets/worlds.js and one module per project in assets/worlds/)
   are drawn, so most of what matters is seen rather than asserted. What can be
   held is held here: every case study and the lab asks for its world and loads
   it, each opens on the colour of its door, the words stay readable on that
   colour, the worlds are decoration that stops for less motion, and what they
   show is true: Fireline's fire spreads by the game's rules, the Covers evening
   runs in order, and every line in Tally's ledger, and its total, is a real one
   from Tally's books. */

import { readFileSync, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { test, assert } from './harness.mjs';
import { WORLDS, BAND, seeded } from '../assets/worlds.js';
import { DOORS } from '../assets/doors.js';
import { arrivals, COST } from '../assets/worlds/flurdle.js';
import { TABLES, EVENING, stateAt, START, WALK } from '../assets/worlds/covers.js';
import { ember, BURN } from '../assets/worlds/ember.js';
import { ROWS, TOTAL } from '../assets/worlds/tally.js';
import { SPECIMENS } from '../assets/worlds/lab.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('assets/site.css');
const frame = read('assets/worlds.js');
const PAGES = { flurdle: 'work/flurdle/index.html', 'your-place': 'work/your-place/index.html', covers: 'work/covers/index.html', ember: 'work/ember/index.html', tally: 'work/tally/index.html', lab: 'lab/index.html' };
const worldColour = (id) => {
  const m = css.match(new RegExp(`\\.case-top\\[data-world="${id}"\\] \\{ --world: ([^;]+);`));
  if (!m) return null;
  const v = m[1].trim();
  return v.startsWith('var(--') ? css.match(new RegExp(`--${v.slice(6, -1)}: (#[0-9a-f]{6})`))[1] : v;
};
const token = (name) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))[1];
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('every case study and the lab asks for its world, and loads it', () => {
  assert.deep(Object.keys(PAGES), WORLDS);
  for (const [id, file] of Object.entries(PAGES)) {
    const html = read(file);
    assert.equal((html.match(/data-world="/g) ?? []).length, 1, `${file} should open in exactly one world`);
    assert.ok(html.includes(`<div class="case-top" data-world="${id}">`), `${file} does not ask for the ${id} world`);
    const src = file.startsWith('lab/') ? '../assets/worlds.js' : '../../assets/worlds.js';
    assert.ok(html.includes(`<script type="module" src="${src}"></script>`), `${file} does not load assets/worlds.js`);
    assert.ok(existsSync(new URL(`../assets/worlds/${id}.js`, import.meta.url)), `no assets/worlds/${id}.js`);
  }
});

test('each case study opens on the colour its door filled the screen with', () => {
  for (const [id, door] of Object.entries(DOORS)) {
    assert.equal(worldColour(id), door.bg, `${id}: the world is ${worldColour(id)}, the door ${door.bg}`);
    assert.ok(read(PAGES[id]).includes(`<meta name="theme-color" content="${door.bg}" />`), `${id}: the browser's own bar should take the door's colour`);
  }
  assert.equal(worldColour('lab'), token('sky-high'), 'the lab keeps the night');
});

test('the words stay readable on every world', () => {
  for (const id of WORLDS) {
    const bg = worldColour(id);
    for (const fg of ['text', 'text-2', 'text-3', 'red-text']) {
      const ratio = contrast(token(fg), bg);
      assert.ok(ratio >= 4.5, `--${fg} on the ${id} world is ${ratio.toFixed(2)}:1`);
    }
  }
  /* The picture fades out before the words and the bar, and the words sit above it. */
  assert.ok(/\.case-top > \.wrap \{ position: relative; z-index: 1; \}/.test(css), 'the words must sit above the world');
  const world = css.match(/\n\.world \{([^}]+)\}/)[1];
  assert.ok(/pointer-events: none/.test(world), 'a world must never take a click');
  assert.ok(/mask-image: linear-gradient\(to right, transparent, #000 150px\)/.test(world), 'the world should fade in from the side of the words');
  assert.ok(/-webkit-mask-composite: source-in/.test(world) && /mask-composite: intersect/.test(world), 'both fades should apply at once');
});

test('the worlds are decoration, and stand still for less motion', () => {
  assert.ok(frame.includes(`host.setAttribute('aria-hidden', 'true')`), 'the world must be hidden from assistive technology');
  assert.ok(/const moving = !still\.matches;/.test(frame) && /if \(moving && seen && more !== false\) raf = requestAnimationFrame\(frame\);/.test(frame),
    'with less motion asked for, a world is drawn once and asks for no more frames; out of sight, it stops');
  assert.ok(/world\.draw\(moving \? \(now - t0\) \/ 1000 : world\.still, moving\)/.test(frame), 'a still world is drawn at its own chosen moment');
  assert.ok(/addEventListener\('load', go, \{ once: true \}\)/.test(frame), 'a world starts only once the page has loaded');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{ \.world \{ transition: none; \} \}/.test(css), 'no fade in for less motion');
  assert.ok(/\.world \.poster\.still, \.world \.poster\.still \* \{ transition: none !important; \}/.test(css), 'the poster is simply there for less motion');
  /* The band breakpoint is the same in the script and the stylesheet. */
  assert.equal(BAND, '(max-width: 860px)');
  assert.ok(css.includes('@media (max-width: 860px) {\n  .case-top[data-world] { --band:'), 'site.css should switch to the band at the same width');
});

test('Fireline spreads as the game does: a turn per cell of grass, two of forest, three of meadow, never through water, rock or a cut line', () => {
  assert.deep(COST, { grass: 1, forest: 2, meadow: 3 });
  /* A row of cells: fire, grass, forest, meadow, cut, grass. */
  const kinds = ['grass', 'grass', 'forest', 'meadow', 'cut', 'grass'];
  const cells = kinds.map((kind, i) => ({ kind, near: [i - 1, i + 1].filter((j) => j >= 0 && j < kinds.length) }));
  assert.deep(arrivals(cells, 0), [0, 1, 3, 6, Infinity, Infinity]);
  /* Around an obstacle it takes the cheaper way. */
  const ring = [{ kind: 'grass', near: [1, 2] }, { kind: 'forest', near: [0, 3] }, { kind: 'water', near: [0, 3] }, { kind: 'grass', near: [1, 2] }];
  assert.deep(arrivals(ring, 0), [0, 2, Infinity, 3]);
});

test('the Covers evening runs in order, from 19:42, with every party walked to a real table', () => {
  assert.equal(START, 19 * 60 + 42);
  const ids = new Set(TABLES.map((t) => t.id));
  assert.equal(ids.size, TABLES.length, 'table numbers are unique');
  let last = -1;
  for (const e of EVENING) {
    assert.ok(ids.has(e.table), `no table ${e.table}`);
    assert.ok(e.at > last, 'the evening is in order');
    last = e.at;
    const table = TABLES.find((t) => t.id === e.table);
    if (e.arrive) {
      assert.equal(stateAt(table, e.at - 0.01).state, 'booked', `${table.name} should be booked before they arrive`);
      assert.equal(stateAt(table, e.at + WALK / 2).state, 'door', `${table.name} should be on their way in`);
      assert.equal(stateAt(table, e.at + WALK + 0.01).state, 'eating', `${table.name} should be eating once sat`);
      assert.ok(e.arrive <= table.seats.length, `${table.name}: ${e.arrive} people at a table for ${table.seats.length}`);
    }
    if (e.leave) assert.ok(EVENING.some((x) => x.table === e.table && x.turn && x.at < e.at), `table ${e.table} leaves without turning first`);
  }
  /* The plan opens as the app does: Castellanos due at 19:45, Okonkwo's eight sat for 108 minutes. */
  assert.equal(stateAt(TABLES.find((t) => t.name === 'Castellanos'), 0).sat, '19:45');
  assert.equal(stateAt(TABLES.find((t) => t.name === 'Okonkwo'), 0).state, 'eating');
});

test('Ember\'s light burns down from 100 and flares back, never below 30', () => {
  assert.equal(ember(0), 100);
  let low = 100;
  for (let t = 0; t < BURN * 2; t += 0.05) {
    const v = ember(t);
    assert.ok(v >= 30 - 1e-9 && v <= 100 + 1e-9, `ember(${t.toFixed(2)}) = ${v}`);
    low = Math.min(low, v);
  }
  assert.ok(low < 32, 'it should burn right down');
  assert.ok(ember(BURN * 0.5) < ember(BURN * 0.1), 'it should be burning down mid-way');
  assert.close(ember(BURN - 1e-6), 100, 0.01, 'and be back at 100 as it comes round');
});

test('every line in Tally\'s ledger, and its total, is a real one from Tally\'s books', () => {
  const truth = JSON.parse(read('tally/data/truth.json'));
  const invoices = read('tally/data/export/invoices.csv').split('\n').slice(1).filter(Boolean).map((l) => l.split(','));
  const lines = read('tally/data/export/invoice_lines.csv').split('\n').slice(1).filter(Boolean).map((l) => l.split(','));
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (const [date, inv, , line, billed, , over] of ROWS) {
    const row = invoices.find((r) => r[0] === inv);
    assert.ok(row, `${inv} is not one of Tally's invoices`);
    const [y, m, d] = row[3].split('-');
    assert.equal(date, `${d} ${months[Number(m) - 1]}`, `${inv} is dated ${row[3]}`);
    const finding = truth.findings.find((f) => f.invoice_no === inv);
    if (over) assert.ok(finding && Math.abs(finding.amount - over) < 0.005, `${inv}: the ledger says +£${over}, Tally's findings say ${finding?.amount}`);
    else assert.ok(!finding, `${inv} has a finding but the ledger ticks it`);
    /* The figure billed is on the invoice: a unit price on one of its lines, or its total. */
    const n = Number(billed.replace(/[£,]|\/kg|\/h/g, ''));
    const mine = lines.filter((l) => l[1] === inv);
    assert.ok(mine.some((l) => Math.abs(Number(l[7]) - n) < 0.005) || Math.abs(Number(row[5]) - n) < 0.005, `${inv}: ${billed} is not on the invoice`);
    if (line.startsWith('Copy of ')) assert.ok(/Duplicate of/.test(finding.detail) && finding.detail.includes(line.slice(8)), `${inv} should be a copy of ${line.slice(8)}`);
  }
  const total = truth.findings.reduce((s, f) => s + f.amount, 0);
  assert.equal(TOTAL, `£${total.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 'the total is the whole audit\'s');
  assert.ok(read('work/tally/index.html').includes('£1,908.76'), 'and the case study says the same');
});

test('the lab\'s bench holds one specimen of each experiment, in the page\'s order', () => {
  const lab = read('lab/index.html');
  const pieces = lab.slice(lab.indexOf('<ol class="tiles">'), lab.indexOf('</ol>'));
  const names = [...pieces.matchAll(/<span class="name">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deep(SPECIMENS, names);
});

test('the poster is real Zürich, and light enough to fetch', () => {
  const svg = read('assets/worlds/zurich.svg');
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3000 4000"'), 'a portrait poster, three wide by four tall');
  assert.ok(/<path class="water" d="M/.test(svg), 'the lake and the river');
  const bands = new Set([...svg.matchAll(/data-band="(\d)"/g)].map((m) => Number(m[1])));
  assert.deep([...bands].sort(), [0, 1, 2, 3, 4, 5, 6, 7], 'eight bands, drawn from the middle outwards');
  assert.ok(!svg.includes('class="fine"'), 'footpaths are specks at a poster\'s size');
  const size = statSync(new URL('../assets/worlds/zurich.svg', import.meta.url)).size;
  assert.ok(size < 100_000 && gzipSync(svg).length < 40_000, `the poster is ${size} bytes, ${gzipSync(svg).length} compressed`);
  /* And its colours are the app's own Noir & gold. */
  const theme = read('your-place/src/map/themes.ts');
  const noir = theme.slice(theme.indexOf('noir: {'), theme.indexOf('blueprint: {'));
  for (const c of ['#0b0c10', '#0f1923', '#f3cf9f', '#e2b17d', '#b98d63', '#e7b98a']) assert.ok(noir.includes(c) && read('assets/worlds/your-place.js').includes(c) || css.includes(c), `${c} should come from the Noir & gold theme`);
});

test('a seeded world is the same on every visit', () => {
  const a = seeded(7), b = seeded(7);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
  const c = seeded(8);
  assert.ok(seeded(7)() !== c(), 'different seeds, different worlds');
});
