/* tests/skyline.test.mjs — Birmingham at nine, along the bottom of the first screen.

   The city is drawn by assets/skyline/skyline.mjs and written to an SVG by
   assets/skyline/build.mjs; the page lays its five lit windows over that
   drawing as links. The two are kept apart, so this is what keeps them
   together: the file on disk is the drawing as it now stands, each link sits
   on its window, leads to its project in the night's order and says its hour,
   the owl stands on the BT Tower, and the moving parts only move with motion on. */

import { readFileSync, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { test, assert } from './harness.mjs';
import { drawSkyline, VIEW, LIT, PERCH, BEACON } from '../assets/skyline/skyline.mjs';
import { PEEKS } from '../assets/skyline/build.mjs';
import { PERCHES, perchPoint } from '../assets/owl.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const home = read('index.html');
const css = read('assets/night.css');
const hero = home.slice(home.indexOf('<section id="nightfall"'), home.indexOf('<!-- 22:00 -->'));
const vars = (style) => Object.fromEntries([...style.matchAll(/--([a-z]+): ([\d.]+)/g)].map(([, k, v]) => [k, Number(v)]));
const pc = (v, of) => (v / of) * 100;
const scenes = [...home.matchAll(/<section id="([a-z-]+)" class="scene work[^"]*" data-at="\d+" data-hour="([\d:]+)"/g)].map(([, id, hour]) => ({ id, hour }));

test('the city on disk is the city as it is drawn now', () => {
  const svg = read('assets/skyline/skyline.svg');
  assert.ok(svg === drawSkyline(), 'assets/skyline/skyline.svg is out of date: run node assets/skyline/build.mjs');
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && svg.includes(`viewBox="0 0 ${VIEW.w} ${VIEW.h}"`));
  /* It is on the first screen of every visit, so it has to be light. */
  assert.ok(svg.length < 60_000 && gzipSync(svg).length < 14_000, `the drawing is ${svg.length} bytes, ${gzipSync(svg).length} compressed`);
});

test('the same city is drawn every time', () => {
  assert.equal(drawSkyline(), drawSkyline(), 'the drawing depends on something other than its seed');
});

test('five windows are lit, one for each project, in the order the night tells them', () => {
  assert.deep(LIT.map((l) => l.id), scenes.map((s) => s.id), 'the windows and the scenes are in a different order');
  for (const [k, l] of LIT.entries()) {
    assert.equal(l.hour, scenes[k].hour, `${l.id}’s window says ${l.hour}, its scene ${scenes[k].hour}`);
    assert.ok(l.x > 0 && l.y > 0 && l.x + l.w < VIEW.w && l.y + l.h < VIEW.h, `${l.id}’s window is off the drawing`);
    /* Left to right is the night's order. */
    if (k) assert.ok(l.x > LIT[k - 1].x, `${l.id}’s window is not to the right of ${LIT[k - 1].id}’s`);
  }
});

test('each window is a link laid over its place in the drawing, to its project, saying its hour', () => {
  const items = [...hero.matchAll(/<li style="([^"]+)"><a href="#([a-z-]+)" data-id="([a-z-]+)">([\s\S]*?)<\/a><\/li>/g)];
  assert.equal(items.length, LIT.length, `${items.length} windows on the page`);
  for (const [k, [, style, href, id, inner]] of items.entries()) {
    const l = LIT[k];
    assert.equal(href, l.id); assert.equal(id, l.id);
    const v = vars(style);
    for (const [key, want] of [['x', pc(l.x, VIEW.w)], ['y', pc(l.y, VIEW.h)], ['w', pc(l.w, VIEW.w)], ['h', pc(l.h, VIEW.h)]]) {
      assert.close(v[key], want, 0.006, `${id}’s window is laid at --${key}: ${v[key]}, and drawn at ${want.toFixed(2)}`);
    }
    assert.ok(inner.includes(`<span class="when">${l.hour} · `), `${id}’s preview does not give its hour`);
    const name = home.match(new RegExp(`<h2 id="${id}-title">([^<]+)</h2>`))?.[1];
    assert.ok(name && inner.includes(`<b>${name}</b>`), `${id}’s preview does not name it as its scene does (${name})`);
  }
  assert.ok(/<nav class="skyline" aria-label="[^"]+">/.test(hero), 'the windows are not a named set of links');
  assert.ok(/<img class="city" src="assets\/skyline\/skyline.svg" alt="" width="1120" height="440"/.test(hero), 'the drawing is not shown, or is not marked as decoration');
});

test('a window is big enough to tap, and its preview is only fetched when someone comes near', () => {
  assert.ok(/\.skyline li a \{ position: absolute; inset: -14px;/.test(css), 'a window’s link is no bigger than its glass');
  for (const [id, from] of Object.entries(PEEKS)) {
    const f = `assets/skyline/peek/${id}.webp`;
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `${f} is missing: run node assets/skyline/build.mjs`);
    assert.ok(existsSync(new URL(`../${from}`, import.meta.url)), `${id}’s preview is cut from ${from}, which is missing`);
    assert.ok(statSync(new URL(`../${f}`, import.meta.url)).size < 25_000, `${f} is heavy`);
    assert.ok(css.includes(`.skyline [data-id="${id}"] { --glow: #`) && css.includes(`--peek: url(skyline/peek/${id}.webp); }`), `${id}’s window has no light or no picture of its own`);
  }
  assert.ok(css.includes('.skyline:hover .shot, .skyline:focus-within .shot { background-image: var(--peek); }'), 'every preview is fetched with the page');
  /* On a phone there is no room for a preview, but its words are still each link's name. */
  assert.ok(!/\.skyline \.peek[^{]*\{[^}]*display: none/.test(css), 'somewhere the windows lose their names');
  assert.ok(!/\.skyline \.shot \{[^}]*background-image/.test(css), 'a preview’s picture is fetched before anyone comes near');
});

test('the owl stands on the BT Tower, and the red light is on its aerial', () => {
  const nightfall = PERCHES.nightfall;
  assert.equal(nightfall.on, '.skyline .bt');
  const bt = vars(hero.match(/<span class="bt" style="([^"]+)"/)[1]);
  assert.close(bt.x, pc(PERCH.x, VIEW.w), 0.006); assert.close(bt.y, pc(PERCH.y, VIEW.h), 0.006); assert.close(bt.w, pc(PERCH.w, VIEW.w), 0.006);
  /* It stands on the crown, clear of the aerial that rises from its right-hand side. */
  const at = perchPoint({ left: PERCH.x, top: PERCH.y, width: PERCH.w }, nightfall);
  assert.ok(at.x < BEACON.x - 6, 'the owl would stand on the aerial');
  const beacon = vars(hero.match(/<span class="beacon" style="([^"]+)"/)[1]);
  assert.close(beacon.x, pc(BEACON.x, VIEW.w), 0.006); assert.close(beacon.y, pc(BEACON.y, VIEW.h), 0.006);
  /* Where the city is not beside the words, the owl keeps to the name, and on a phone to the clock. */
  assert.equal(nightfall.narrow.at, '(max-width: 1199px)');
  assert.equal(nightfall.narrow.on, 'h1');
  assert.ok(nightfall.narrow.narrow.glyphs);
});

test('Big Brum says nine o’clock, as the night does', () => {
  assert.ok(/<p class="hour rise"><time>21:00<\/time>/.test(hero));
  /* The hour hand points at the nine, the minute hand at the twelve. */
  assert.ok(/<path d="M110 316H104\.4M110 316V309\.4" stroke/.test(drawSkyline()), 'the clock’s hands have moved');
});

test('the city stands clear of the words, and only moves with motion on', () => {
  /* Wide: it takes the room to the right of the words. Narrower: the words keep the room above it. */
  assert.ok(css.includes('--words-right: calc(max(20px, (100vw - 1240px) / 2 + 20px) + 600px);'), 'the city does not know where the words end');
  assert.ok(/@media \(max-width: 1199px\) \{\n  \.hero \{ --city: 270px; padding-bottom: calc\(clamp\(40px, 7vh, 80px\) \+ var\(--city\)\); \}/.test(css), 'the city is not given room below the words');
  assert.ok(css.includes('.hero { min-height: 0; padding-bottom: calc(48px + var(--city, 0px)); }'), 'on a phone the city sits under the words');
  for (const [what, rule] of [['the red light', '.js[data-motion="on"] .skyline .beacon { animation:'], ['the candle', '.js[data-motion="on"] .skyline [data-id="ember"]::before { animation:']]) {
    assert.ok(css.includes(rule), `${what} moves without asking`);
  }
  assert.ok(!/\.skyline[^{]*\{[^}]*animation:/.test(css.replace(/\.js\[data-motion="on"\] \.skyline[^{]*\{[^}]*\}/g, '')), 'something in the city moves with motion off');
});
