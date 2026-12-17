/* tests/site.test.mjs — the case studies and the lab.

   The front page has its own test (front.test.mjs). This one holds the pages
   it leads to: that every case study is whole and leads to the next, that the
   lab shows its pieces in order, that nothing is published that the site does
   not show, that the words on these pages are readable on the night behind
   them, and that they keep to the site's rules: no glass, no pills, nothing
   heavy, nothing that plays before anyone looks at it. */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.mjs';
import { ATLAS, EVERYTHING, SECTIONS } from '../shared/atlas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const lab = read('lab/index.html');
const css = read('assets/site.css');
const js = read('assets/site.js');
const PAGES = ['lab/index.html', ...['flurdle', 'your-place', 'covers', 'ember', 'tally'].map((id) => `work/${id}/index.html`)];
const section = (id) => SECTIONS.find((s) => s.id === id);
const CASES = ['flurdle', 'your-place', 'covers', 'ember', 'tally'];
const caseOf = (id) => read(`work/${id}/index.html`);

test('each case study is whole: what it is, the decisions, and the way to the live thing', () => {
  for (const id of CASES) {
    const html = caseOf(id);
    assert.ok(/<dl class="meta">/.test(html), `${id} has no summary of role and platform`);
    assert.ok(/<ol class="decisions">/.test(html), `${id} does not show its decisions`);
    assert.ok((html.match(/<p class="over">/g) ?? []).length >= 3, `${id} shows fewer than three decisions with what they were chosen over`);
    assert.ok(/<ul class="results">/.test(html), `${id} gives no results`);
    /* A hiring manager reads the end of a case study for judgement: what is missing, and what comes next. */
    const next = html.match(/<h2 id="c-next">What I would do next<\/h2>\s*<ul>([\s\S]*?)<\/ul>/);
    assert.ok(next, `${id} does not say what I would do next`);
    assert.ok((next[1].match(/<li><strong>/g) ?? []).length >= 3, `${id} names fewer than three next steps`);
    const entry = ATLAS.find((e) => e.id === id);
    const live = /^https?:/.test(entry.href) ? entry.href : `../../${entry.href}`;
    assert.ok(html.includes(`href="${live}"`), `${id} does not link to the thing itself (${live})`);
  }
});

test('the case studies lead from one to the next, and the last back to the first', () => {
  for (const [k, id] of CASES.entries()) {
    const next = CASES[(k + 1) % CASES.length];
    assert.ok(caseOf(id).includes(`<nav class="next wrap" aria-label="Next case study">\n    <a href="../${next}/">`), `${id} does not lead on to ${next}`);
  }
});

test('the lab shows every piece in the lineup’s lab, in order', () => {
  const ids = section('lab').ids;
  const hrefs = ids.map((id) => ATLAS.find((e) => e.id === id).href);
  const at = hrefs.map((h) => lab.indexOf(`href="../${h}"`));
  for (const [k, i] of at.entries()) assert.ok(i > 0, `the lab does not show ${ids[k]}`);
  for (let k = 1; k < at.length; k++) assert.ok(at[k] > at[k - 1], `the lab shows ${ids[k]} before ${ids[k - 1]}`);
  const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  assert.ok(lab.includes(`>${words[ids.length]} experiments<`), `the lab does not say it has ${ids.length} experiments`);
});

test('nothing is published that the site does not show', () => {
  /* Every project folder on disk is in the lineup, so nothing half-explained
     sits at an address of its own waiting to be found. */
  const shown = new Set(ATLAS.map((e) => e.href));
  for (const dir of ['apps', 'play', 'projects']) {
    for (const name of readdirSync(join(root, dir))) {
      const href = `${dir}/${name}/index.html`;
      if (existsSync(join(root, href))) assert.ok(shown.has(href), `${href} is published but the site never shows it`);
    }
  }
  assert.equal(EVERYTHING.length, ATLAS.length, 'the catalogue lists projects the lineup leaves out');
});

/* WCAG relative luminance and contrast, from the stylesheet's own tokens. */
const token = (name) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  assert.ok(m, `no --${name} in site.css`);
  return m[1];
};
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('every colour of words is readable on every surface it is set on', () => {
  const pairs = [
    ['text', 'ground'], ['text-2', 'ground'], ['text-3', 'ground'], ['red-text', 'ground'],
    ['text', 'panel'], ['text-2', 'panel'], ['text-3', 'panel'],
    /* The top of a case study fades down from the night sky. */
    ['text', 'sky-high'], ['text-2', 'sky-high'], ['red-text', 'sky-high'],
    /* The solid button: the ground's colour on the moon's. */
    ['ground', 'moon'],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(token(fg), token(bg));
    assert.ok(ratio >= 4.5, `--${fg} on --${bg} is ${ratio.toFixed(2)}:1`);
  }
});

test('no glass, no pills, and nothing plays before anyone looks at it', () => {
  assert.ok(!/backdrop-filter/.test(css), 'something on the site is frosted glass');
  const link = css.match(/\.link \{[^}]*\}/)[0];
  assert.ok(/min-height: 44px/.test(link), 'a link is too small to tap');
  assert.ok(!/border-radius: (999|50%)/.test(css), 'something is a pill again');
  for (const page of PAGES) assert.ok(!/<video[^>]*\sautoplay/.test(read(page)), `${page} plays a recording before anyone looks at it`);
  assert.ok(/if \(isIntersecting && !still\.matches\) target\.play\(\)/.test(js), 'recordings play for someone who asked for less motion');
});

test('every case study shows the work on a phone, as Flurdle does, each screen described', () => {
  for (const id of CASES) {
    const phones = [...caseOf(id).matchAll(/<figure class="phone"><img src="([^"]+)"[^>]*alt="([^"]*)"/g)];
    assert.ok(phones.length >= 3, `${id} shows ${phones.length} phone screens`);
    for (const [, src, alt] of phones) assert.ok(alt.length > 20, `${id}: ${src} is not described`);
  }
});

test('a picture narrowed to fit its column keeps its shape', () => {
  /* With max-width alone an image keeps the height in its attribute: Flurdle's phones were once
     drawn 201 pixels wide and 1,125 tall. */
  assert.ok(/img, video \{ height: auto; \}/.test(css), 'site.css no longer lets pictures keep their shape');
});

test('every picture and recording on the portfolio’s pages is there, and none is heavy', () => {
  for (const page of PAGES) {
    const html = read(page);
    const dir = dirname(join(root, page));
    for (const m of html.matchAll(/(?:src|poster)="([^"]+\.(?:webp|png|jpg|mp4))"/g)) {
      const file = join(dir, m[1]);
      assert.ok(existsSync(file), `${page} shows ${m[1]}, which is missing`);
      assert.ok(statSync(file).size < 1_000_000, `${m[1]} is ${(statSync(file).size / 1e6).toFixed(1)} MB`);
    }
    /* A phone is offered the smaller file, so the smaller file has to exist and be smaller. */
    for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
      const sizes = m[1].split(',').map((part) => {
        const [src, w] = part.trim().split(/\s+/);
        const file = join(dir, src);
        assert.ok(existsSync(file), `${page} offers ${src}, which is missing`);
        return [parseInt(w, 10), statSync(file).size, src];
      }).sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < sizes.length; i++) {
        assert.ok(sizes[i - 1][1] < sizes[i][1], `${sizes[i - 1][2]} is no lighter than ${sizes[i][2]}`);
      }
    }
  }
});

test('the copy of Tally on the site is the app itself, with its answers saved as files', () => {
  /* Tally runs on a server, so the portfolio publishes a static copy, made by
     tally/scripts/export_static.py: the app's own page and code, reading the
     answers its API gave as files. A copy that drifted from the app would show
     visitors something the app no longer is. */
  const fix = 'run "python -m scripts.export_static ../apps/tally" in tally/';
  const web = join(root, 'tally/web');
  for (const f of readdirSync(join(web, 'static'), { recursive: true })) {
    const from = join(web, 'static', f);
    if (statSync(from).isDirectory()) continue;
    const to = join(root, 'apps/tally/static', f);
    assert.ok(existsSync(to) && readFileSync(to).equals(readFileSync(from)), `apps/tally/static/${f} is not the app's own: ${fix}`);
  }
  const page = read('apps/tally/index.html')
    .replace(' data-snapshot="data/"', '')
    .replace(/\n<!-- A static copy of tally\/web[^\n]*-->/, '')
    .replace('\n  <script type="module" src="../../shared/navigator.js"></script>', '');
  assert.equal(page, read('tally/web/index.html'), `apps/tally/index.html is not the app's page: ${fix}`);
  const data = (f) => JSON.parse(read(`apps/tally/data/${f}.json`));
  assert.ok(data('meta').snapshot, 'the copy does not say that it is one');
  const [run] = data('audit-runs');
  assert.ok(data(`audit-runs-${run.id}`).findings.length > 0, 'the copy has no audit to show');
  for (const d of data('documents')) assert.ok(existsSync(join(root, `apps/tally/data/documents-${d.id}.json`)), `the copy cannot open ${d.id}`);
});
