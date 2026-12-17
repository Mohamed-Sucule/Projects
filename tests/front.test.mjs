/* tests/front.test.mjs — the front page, its night and the CV agree with the
   lineup.

   The front page is one night, from 21:00 to 05:00, dark all the way through,
   with a scene for each hour: nightfall, the five case studies (Flurdle first),
   the lab in the small hours, and who I am before first light. Its hours are
   written in four places: the scenes, the index on the wire, the clock, and the
   sky's colours in assets/night.js. The day a scene moves, one of those four will
   be forgotten, so they are checked against each other here, along with the
   numbers and counts a person reads with nothing beside them to check against. */

import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.mjs';
import { ATLAS, SECTIONS } from '../shared/atlas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const home = read('index.html');
const cv = read('cv/index.html');
const script = read('assets/night.js');

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const CASES = ['flurdle', 'your-place', 'covers', 'ember', 'tally'];
const START = 21 * 60;

const scenes = [...home.matchAll(/<section id="([a-z-]+)" class="scene[^"]*" data-at="(\d+)" data-hour="(\d\d:\d\d)" data-name="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)]
  .map(([, id, at, hour, name, html]) => ({ id, at: Number(at), hour, name, html }));
const scene = (id) => scenes.find((s) => s.id === id);
const section = (id) => SECTIONS.find((s) => s.id === id);
const entry = (id) => ATLAS.find((e) => e.id === id);

test('the night is in order: nightfall, the five case studies with Flurdle first, the lab, then me', () => {
  assert.ok(scenes.length > 0, 'found no scenes');
  for (let i = 1; i < scenes.length; i++) assert.ok(scenes[i].at > scenes[i - 1].at, `${scenes[i].id} comes before ${scenes[i - 1].id} in the night`);
  assert.deep(scenes.map((s) => s.id), ['nightfall', ...CASES, 'small-hours', 'first-light']);
  assert.deep(section('work').ids.filter((id) => CASES.includes(id)), CASES, 'the lineup and the front page disagree about the order of the work');
});

test('each case study has a scene that leads to its write-up and to the thing itself', () => {
  for (const id of CASES) {
    const html = scene(id).html;
    assert.ok(html.includes('href="work/' + id + '/"'), `${id}'s scene does not lead to its case study`);
    const live = entry(id).href;
    assert.ok(html.includes(`href="${live}"`), `${id}'s scene does not open ${live}`);
  }
  /* Front Desk lives inside Covers, as it does in the case study. */
  assert.ok(scene('covers').html.includes(`href="${entry('frontdesk').href}"`), 'Covers does not lead to Front Desk');
});

test('the lab is in the small hours, and leads to the rest of it', () => {
  const html = scene('small-hours').html;
  assert.ok(html.includes('href="lab/"'), 'the small hours do not lead to the lab');
  const hrefs = section('lab').ids.map((id) => entry(id).href);
  for (const m of html.matchAll(/<li class="rise">\s*<a href="([^"]+)"/g)) assert.ok(hrefs.includes(m[1]), `the small hours show ${m[1]}, which is not in the lab`);
});

test('each scene says its own hour, and the clock agrees', () => {
  assert.ok(script.includes('const START = 21 * 60;'), 'night.js does not start the clock at 21:00');
  for (const s of scenes) {
    const minutes = (START + s.at) % (24 * 60);
    const hour = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    assert.equal(s.hour, hour, `${s.id} is at ${s.at} minutes, which is ${hour}, not ${s.hour}`);
    assert.ok(s.html.includes(`<time>${s.hour}</time>`), `${s.id} does not show ${s.hour}`);
  }
});

test('the index on the wire lists every scene at its hour', () => {
  const rail = home.match(/<nav class="rail"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const listed = [...rail.matchAll(/<a href="#([a-z-]+)"><time>(\d\d:\d\d)<\/time><span>([^<]+)<\/span><\/a>/g)].map(([, id, hour, name]) => ({ id, hour, name }));
  assert.deep(listed.map((l) => l.id), scenes.map((s) => s.id), 'the index and the scenes disagree');
  for (const [i, l] of listed.entries()) {
    assert.equal(l.hour, scenes[i].hour, `the index puts ${l.id} at ${l.hour}`);
    assert.equal(l.name, scenes[i].name, `the index calls ${l.id} "${l.name}"; the clock will say "${scenes[i].name}"`);
  }
});

/* The sky's keyframes, read from night.js. */
const keys = [...script.matchAll(/\{ at: (\d+), top: '(#[0-9a-f]{6})', mid: '(#[0-9a-f]{6})', low: '(#[0-9a-f]{6})', stars: [\d.]+, sun: ([\d.]+), moon: ([\d.]+), rain: ([\d.]+) \}/g)]
  .map(([, at, top, mid, low, sun, moon, rain]) => ({ at: Number(at), top, mid, low, sun: Number(sun), moon: Number(moon), rain: Number(rain) }));
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);

test('the sky has a look for every scene, at the same hour', () => {
  assert.deep(keys.map((k) => k.at), scenes.map((s) => s.at), 'assets/night.js has a different set of hours from the page');
});

test('it is dark all night: no sun, no bright dawn, a moon, and one storm', () => {
  for (const k of keys) {
    assert.equal(k.sun, 0, `the sun is up at minute ${k.at}`);
    for (const c of [k.top, k.mid, k.low]) assert.ok(lum(c) < 0.04, `the sky at minute ${k.at} has ${c}, which is too bright for the night`);
  }
  assert.equal(keys.filter((k) => k.rain === 1).length, 1, 'there should be exactly one storm');
  assert.ok(keys.some((k) => k.moon === 1), 'the moon is never full in the sky');
  assert.equal(scene('small-hours').at, keys.find((k) => k.rain === 1).at, 'the storm is not over the lab');
});

test('every project scene shows itself on a phone too, as Flurdle’s does', () => {
  for (const id of ['your-place', 'covers', 'ember', 'tally']) {
    const strip = scene(id).html.match(/<div class="strip">([\s\S]*?)<\/div>/);
    assert.ok(strip, `${id} has no row of phone screens`);
    const shots = [...strip[1].matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(shots.length, 3, `${id} shows ${shots.length} phone screens`);
    for (const src of shots) assert.ok(existsSync(join(root, src)), `${id} shows ${src}, which is missing`);
  }
});

test('each scene shows its work once', () => {
  for (const sc of scenes) {
    const frames = (sc.html.match(/<figure class="frame/g) ?? []).length;
    assert.ok(frames <= 1, `${sc.id} shows ${frames} figures`);
  }
});

test('the first screen counts the work, and its short way round goes to the work', () => {
  const said = home.match(/<p>([A-Z][a-z]+) projects I designed and built, led by Flurdle/)?.[1];
  assert.equal(said?.toLowerCase(), WORDS[CASES.length], `the first screen says "${said}" projects; there are ${CASES.length} case studies`);
  const short = home.match(/<p class="short">[\s\S]*?<\/p>/)?.[0] ?? '';
  const picks = [...short.matchAll(/href="#([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(picks.length >= 2, 'the short way round names fewer than two pieces');
  assert.equal(picks[0], 'flurdle', 'the short way round does not start with Flurdle');
  for (const id of picks) assert.ok(CASES.includes(id), `the short way round goes to ${id}, which is not a case study`);
});

test('Tally’s numbers are the ones its audit found: on the front page, in its case study and in the copy of the app', () => {
  const data = (f) => JSON.parse(read(`apps/tally/data/${f}.json`));
  const [run] = data('audit-runs');
  const audit = data('evals').audit_reference;
  const html = scene('tally').html;
  const study = read('work/tally/index.html');
  const money = `£${run.summary.total.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
  assert.equal(run.summary.total, audit.metrics.planted_total, 'the money the audit found is not the money that was planted');
  assert.ok(html.includes(`<b class="owed">${money}`), `the front page does not ring the ${money} the audit found`);
  assert.ok(study.includes(money), `the case study does not give the ${money} the audit found`);
  assert.ok(html.includes(`in ${data('meta').books.invoices} invoices`), 'the front page miscounts the invoices');
  /* One stroke for each error found: four down and one across, and so on. */
  const strokes = (html.match(/<b class="marks">[\s\S]*?<\/b>/)?.[0].match(/<path /g) ?? []).length;
  assert.equal(strokes, audit.passed, `the tally marks count ${strokes}; the audit found ${audit.passed}`);
  assert.ok(html.includes(`${audit.passed} of ${audit.total} planted errors found`), 'the front page miscounts the planted errors');
  assert.ok(study.includes(`<b>${audit.passed} / ${audit.total}</b>`), 'the case study miscounts the planted errors');
});

test('the line under the name is a title, not a CV', () => {
  const hero = scene('nightfall').html;
  assert.ok(/5 years’ experience/.test(hero), 'the first screen does not give the years');
  for (const company of ['Capgemini', 'SynchrTrade']) assert.ok(!hero.includes(company), `the first screen names ${company}; that belongs on the CV`);
  assert.ok(/For five years I have built web applications at Capgemini and SynchrTrade/.test(home), 'the about section lost the years or the companies');
});

test('Flurdle’s numbers are the same on the front page and in its case study', () => {
  const study = read('work/flurdle/index.html');
  for (const [b, what] of [['~3,000', 'the visitors so far'], ['~70', 'the visitors a day'], ['£4', 'the price']]) {
    assert.ok(scene('flurdle').html.includes(`<b>${b}</b>`), `the front page does not give ${what}`);
    assert.ok(study.includes(`<b>${b}</b>`), `the case study does not give ${what}`);
  }
  assert.ok(/nearly 3,000 visitors/.test(scene('nightfall').html), 'the first screen has lost Flurdle’s number');
  /* Cloudflare counts visits and cannot tell who comes back, so neither page may say players or returning. */
  for (const [name, html] of [['the front page', home], ['the case study', study], ['the CV', cv]]) {
    assert.ok(!/3,000 players|back every day|coming back daily|returned to/.test(html), `${name} claims more than Cloudflare counts`);
  }
});

test('every picture and recording on the front page is there, and the recordings are light', () => {
  const files = new Set();
  for (const m of home.matchAll(/(?:src|poster)="(assets\/[^"]+)"/g)) files.add(m[1]);
  for (const m of home.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) files.add(part.trim().split(' ')[0]);
  for (const f of files) assert.ok(existsSync(join(root, f)), `${f} is missing`);
  const videos = [...home.matchAll(/<video([^>]*)>([\s\S]*?)<\/video>/g)];
  assert.ok(videos.length >= 2, `only ${videos.length} recordings`);
  for (const [, attrs, inner] of videos) {
    /* Silent, looping, inline on a phone, and nothing fetched until it is on screen. */
    for (const a of ['muted', 'loop', 'playsinline', 'preload="none"', 'poster="']) assert.ok(attrs.includes(a), `a recording is missing ${a}: ${attrs}`);
    const src = inner.match(/src="([^"]+\.mp4)"/)?.[1];
    assert.ok(src && existsSync(join(root, src)), `a recording has no file: ${inner}`);
    assert.ok(statSync(join(root, src)).size < 1_000_000, `${src} is over 1 MB`);
  }
});

test('the moving parts can be stopped', () => {
  /* WCAG 2.2.2: anything that moves on its own for more than five seconds can be paused. */
  assert.ok(/<button class="motion" type="button" aria-pressed="true" aria-label="Motion"/.test(home), 'no motion button');
  assert.ok(script.includes("matchMedia('(prefers-reduced-motion: reduce)')"), 'night.js ignores prefers-reduced-motion');
});

test('the CV is offered as a PDF wherever it is linked, leads with Flurdle, and counts the work', () => {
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
  assert.ok(cv.indexOf('<h3>Flurdle') > 0 && cv.indexOf('<h3>Flurdle') < cv.indexOf('<h3>Your Place'), 'the CV does not lead with Flurdle');
});
