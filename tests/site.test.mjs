/* tests/site.test.mjs — the portfolio's own pages: the front page, the four
   case studies and the lab.

   What is checked is what the site promises a visitor: that it leads with
   Flurdle and says the same numbers everywhere, that every case study is there
   and leads to the next, that nothing is published that the site does not
   show, that the words are readable on the night behind them, that the night
   can be stilled, and that the line under the name stays a title rather than
   a CV. */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.mjs';
import { ATLAS, EVERYTHING, SECTIONS } from '../shared/atlas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const home = read('index.html');
const lab = read('lab/index.html');
const css = read('assets/site.css');
const js = read('assets/site.js');
const cv = read('cv/index.html');
const section = (id) => SECTIONS.find((s) => s.id === id);
const CASES = ['flurdle', 'your-place', 'covers', 'ember'];
const caseOf = (id) => read(`work/${id}/index.html`);

test('the front page leads with Flurdle, then the case studies in the lineup’s order', () => {
  const work = section('work').ids.filter((id) => CASES.includes(id));
  assert.deep(work, CASES, 'the lineup and the case studies disagree');
  const at = CASES.map((id) => home.indexOf(`href="work/${id}/"`));
  for (const [k, i] of at.entries()) assert.ok(i > 0, `the front page has no way into the ${CASES[k]} case study`);
  for (let k = 1; k < at.length; k++) assert.ok(at[k] > at[k - 1], `${CASES[k]} comes before ${CASES[k - 1]}`);
  const lead = home.indexOf('<h3>Flurdle</h3>');
  assert.ok(lead > 0 && lead < home.indexOf('<h3>Your Place</h3>'), 'Flurdle is not the first piece of work');
});

test('Flurdle’s numbers are the same wherever they are given', () => {
  for (const [where, html] of [['the front page', home], ['the case study', caseOf('flurdle')]]) {
    assert.ok(html.includes('<b>~3,000</b>'), `${where} does not give the players so far`);
    assert.ok(html.includes('<b>70</b>'), `${where} does not give the players back every day`);
    assert.ok(html.includes('<b>£4</b>'), `${where} does not give the price`);
  }
  assert.ok(/nearly 3,000 players/.test(home), 'the front page’s description of Flurdle has lost its number');
});

test('each case study is whole: what it is, the decisions, and the way to the live thing', () => {
  for (const id of CASES) {
    const html = caseOf(id);
    assert.ok(/<dl class="meta">/.test(html), `${id} has no summary of role and platform`);
    assert.ok(/<ol class="decisions">/.test(html), `${id} does not show its decisions`);
    assert.ok((html.match(/<p class="over">/g) ?? []).length >= 3, `${id} shows fewer than three decisions with what they were chosen over`);
    assert.ok(/<ul class="results">/.test(html), `${id} gives no results`);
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

test('the lab shows every piece in the lineup’s lab, in order, and the front page only those', () => {
  const ids = section('lab').ids;
  const hrefs = ids.map((id) => ATLAS.find((e) => e.id === id).href);
  const at = hrefs.map((h) => lab.indexOf(`href="../${h}"`));
  for (const [k, i] of at.entries()) assert.ok(i > 0, `the lab does not show ${ids[k]}`);
  for (let k = 1; k < at.length; k++) assert.ok(at[k] > at[k - 1], `the lab shows ${ids[k]} before ${ids[k - 1]}`);
  const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  assert.ok(lab.includes(`>${words[ids.length]} experiments<`), `the lab does not say it has ${ids.length} experiments`);
  const teaser = home.slice(home.indexOf('id="lab"'), home.indexOf('id="about"'));
  for (const m of teaser.matchAll(/<a href="([^"]+index\.html)"/g)) assert.ok(hrefs.includes(m[1]), `the front page’s lab links ${m[1]}, which is not in the lab`);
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

test('the line under the name is a title, not a CV', () => {
  const hero = home.slice(home.indexOf('<section class="hero"'), home.indexOf('</section>', home.indexOf('<section class="hero"')));
  assert.ok(/5 years’ experience/.test(hero), 'the first screen does not give the years');
  for (const company of ['Capgemini', 'SynchrTrade']) assert.ok(!hero.includes(company), `the first screen names ${company}; that belongs on the CV`);
  assert.ok(/For five years I have built web applications at Capgemini and SynchrTrade/.test(home), 'the about section lost the years or the companies');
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
    /* The first screen's words sit on the sky, the far hills, their lit faces and the clouds. */
    ['text', 'sky'], ['text-2', 'sky'], ['text', 'far'], ['text-2', 'far'], ['text', 'far-lit'], ['text-2', 'far-lit'], ['text', 'cloud'], ['text-2', 'cloud'],
    /* The solid button: the ground's colour on the moon's. */
    ['ground', 'moon'],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(token(fg), token(bg));
    assert.ok(ratio >= 4.5, `--${fg} on --${bg} is ${ratio.toFixed(2)}:1`);
  }
});

test('the night on the front page is the one the scene script draws', () => {
  execFileSync(process.execPath, [join(root, 'assets/scene.mjs'), '--check'], { stdio: 'pipe' });
  assert.ok(/<div class="scene" aria-hidden="true">/.test(home), 'the scene is not hidden from assistive technology');
});

test('the night can be stilled, and keeps still for anyone who asks for less motion', () => {
  assert.ok(/<button class="wind" type="button"/.test(home), 'there is no way to stop the wind');
  assert.ok(/hero\.classList\.toggle\('still', !on\)/.test(js), 'the wind button does not still the night');
  assert.ok(/\.still \.cloud, \.still \.grass, \.still \.star[^{]*\{ animation-play-state: paused; \}/.test(css), 'stilling the night does not stop it');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{\n  \.cloud, \.grass, \.star \{ animation: none; \}/.test(css), 'the night moves for someone who asked for less motion');
  assert.ok(/IntersectionObserver\(\(\[entry\]\) => hero\.classList\.toggle\('asleep'/.test(js), 'the night keeps moving out of sight');
  for (const page of ['index.html', ...CASES.map((id) => `work/${id}/index.html`)]) {
    assert.ok(!/<video[^>]*\sautoplay/.test(read(page)), `${page} plays a recording before anyone looks at it`);
  }
  assert.ok(/if \(isIntersecting && !still\.matches\) target\.play\(\)/.test(js), 'recordings play for someone who asked for less motion');
});

test('no glass, no pills', () => {
  assert.ok(!/backdrop-filter/.test(css), 'something on the site is frosted glass');
  const button = css.match(/\.button \{[^}]*\}/)[0];
  assert.ok(/border-radius: 0/.test(button), 'the button is a pill again');
  assert.ok(/min-height: 48px/.test(button), 'the button is too small to tap');
});

test('every picture and recording on the portfolio’s pages is there, and none is heavy', () => {
  for (const page of ['index.html', 'lab/index.html', ...CASES.map((id) => `work/${id}/index.html`)]) {
    const html = read(page);
    const dir = dirname(join(root, page));
    for (const m of html.matchAll(/(?:src|poster)="([^"]+\.(?:webp|png|jpg|mp4))"/g)) {
      const file = join(dir, m[1]);
      assert.ok(existsSync(file), `${page} shows ${m[1]}, which is missing`);
      assert.ok(statSync(file).size < 1_000_000, `${m[1]} is ${(statSync(file).size / 1e6).toFixed(1)} MB`);
    }
  }
});

test('the CV is offered as a PDF wherever it is linked, and counts the projects the site shows', () => {
  const pdf = 'cv/Mohamed-Sucule-CV.pdf';
  assert.ok(home.includes(`href="${pdf}"`), 'the front page does not link the CV PDF');
  assert.ok(cv.includes('href="Mohamed-Sucule-CV.pdf"'), 'the CV page does not link its PDF');
  assert.ok(existsSync(join(root, pdf)), `${pdf} has not been built: run node cv/build.mjs`);
  assert.ok(cv.includes('href="Mohamed-Sucule-CV.docx"'), 'the CV page does not offer the Word version');
  assert.ok(existsSync(join(root, 'cv/Mohamed-Sucule-CV.docx')), 'the Word CV has not been built: run node cv/build.mjs');
  const said = cv.match(/Portfolio <span>· (\d+) case studies and (\d+) experiments/);
  assert.ok(said, 'the CV no longer describes the portfolio');
  assert.equal(Number(said[1]), CASES.length, `the CV says ${said[1]} case studies`);
  assert.equal(Number(said[2]), section('lab').ids.length, `the CV says ${said[2]} experiments`);
  /* The CV leads with Flurdle too. */
  assert.ok(cv.indexOf('<h3>Flurdle') > 0 && cv.indexOf('<h3>Flurdle') < cv.indexOf('<h3>Your Place'), 'the CV does not lead with Flurdle');
});
