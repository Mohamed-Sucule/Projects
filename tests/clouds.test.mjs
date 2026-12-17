/* tests/clouds.test.mjs — the painted clouds (assets/clouds.js).

   The clouds are drawn on the graphics card, which a test without a browser
   cannot run, so what is checked here is what the drawing depends on: the
   hours (how cloudy the sky is when, and that it never catches fire, because
   the whole page is after dark), the number
   of pixels it is allowed, when it gives way to a struggling page, and the
   promises it makes to the rest of the page: that where it cannot be drawn
   nothing changes, that it is only decoration, that it holds still with
   motion off, and that the first screen keeps no card and no pills under the
   words it sits behind. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { COVER, AFTERGLOW, at, BUDGET, renderScale, struggling, darkness, daylight, startClouds, SOFTWARE, inSoftware } from '../assets/clouds.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const source = read('assets/clouds.js');
const night = read('assets/night.js');
const css = read('assets/night.css');
const home = read('index.html');
const rule = (sel) => { const i = css.indexOf(`${sel} {`); assert.ok(i >= 0, `no rule for ${sel}`); return css.slice(i, css.indexOf('}', i)); };

/* The night's own hours, read from night.js: each key's minute, its stars, and the one with the storm. */
const keys = [...night.matchAll(/\{ at: (\d+), top: '[^']+', mid: '[^']+', low: '[^']+', stars: ([\d.]+), sun: ([\d.]+), moon: [\d.]+, rain: ([\d.]+) \}/g)]
  .map(([, minute, stars, sun, rain]) => ({ at: Number(minute), stars: Number(stars), sun: Number(sun), rain: Number(rain) }));
const scenes = (home.match(/<section id="[a-z-]+" class="scene/g) ?? []).length;

test('a table is read in a straight line between its rows, and held past its ends', () => {
  const t = [[0, 0], [10, 1], [30, 0]];
  assert.equal(at(t, -5), 0);
  assert.equal(at(t, 0), 0);
  assert.close(at(t, 5), 0.5);
  assert.equal(at(t, 10), 1);
  assert.close(at(t, 20), 0.5);
  assert.equal(at(t, 99), 0);
});

test('the cloud and the afterglow are set for every hour of the night, in order', () => {
  assert.equal(keys.length, scenes, `could not read a sky for each of the ${scenes} scenes from night.js`);
  const last = keys[keys.length - 1].at;
  for (const [name, table] of [['COVER', COVER], ['AFTERGLOW', AFTERGLOW]]) {
    assert.equal(table[0][0], 0, `${name} does not start at 21:00`);
    assert.ok(table[table.length - 1][0] >= last - 90, `${name} stops long before the morning`);
    for (let k = 1; k < table.length; k++) assert.ok(table[k][0] > table[k - 1][0], `${name} goes back in time at row ${k}`);
    for (const [, v] of table) assert.ok(v >= 0 && v <= 1, `${name} has a value outside 0–1`);
  }
});

test('the storm is the cloudiest hour, and the stars get a clear sky', () => {
  const storm = keys.find((k) => k.rain === 1);
  assert.ok(storm, 'night.js has no storm');
  const most = Math.max(...COVER.map(([, v]) => v));
  assert.close(at(COVER, storm.at), most, 0.05, 'the storm is not the cloudiest hour');
  /* The darkest, starriest hour (01:00) is clearer than nightfall. */
  const darkest = keys.reduce((a, k) => (k.stars > a.stars ? k : a)).at;
  assert.ok(at(COVER, darkest) < at(COVER, 0) / 2, 'the darkest hour is as cloudy as nightfall');
});

test('the clouds never catch fire: there is no sunset or sunrise in this night', () => {
  for (const k of keys) assert.equal(at(AFTERGLOW, k.at), 0, `the clouds glow at minute ${k.at}`);
  for (const k of keys) assert.equal(k.sun, 0, `the sun is up at minute ${k.at}`);
  /* What lights them instead: the moon on their edges, and a cold grey from the city, not an orange one. */
  assert.ok(/cloud \+= vec3\(\.026, \.032, \.048\)/.test(source), 'the city lights the clouds in a warm colour, like a sunset');
  assert.ok(/uMoon\.z \* \(edge \* 1\.6/.test(source), 'the moon no longer edges the clouds');
});

test('the clouds are drawn at no more pixels than the budget, and never more than the screen has', () => {
  for (const [w, h, dpr] of [[1440, 900, 1], [2560, 1440, 2], [390, 844, 3], [320, 640, 2], [3840, 2160, 1], [800, 600, 0.75]]) {
    const s = renderScale(w, h, dpr);
    assert.ok(s <= 1 && s <= Math.max(dpr, 0.3), `${w}×${h}@${dpr} draws at ${s}`);
    assert.ok(s >= 0.3, `${w}×${h} is drawn too coarse to read`);
    if (s > 0.3) assert.ok(w * h * s * s <= BUDGET * 1.001, `${w}×${h} draws ${Math.round(w * h * s * s)} pixels`);
    assert.ok(renderScale(w, h, dpr, 1) <= s, 'easing off draws more pixels');
  }
  assert.equal(renderScale(3840, 2160, 2, 9), 0.3, 'easing off goes below the floor');
});

test('the clouds give way only when the page is really struggling', () => {
  const smooth = Array(60).fill(16.7);
  assert.ok(!struggling(smooth), 'a smooth page is called struggling');
  assert.ok(!struggling(Array(20).fill(80)), 'a judgement on too few frames');
  const hitches = smooth.map((g, k) => (k % 5 === 0 ? 120 : g));
  assert.ok(!struggling(hitches), 'a few hitches are called struggling');
  assert.ok(struggling(Array(60).fill(55)), 'a page at 18 fps is not called struggling');
});

test('dusk, night and day are told apart by the sky the page already has', () => {
  assert.equal(darkness(0), 1);
  assert.equal(darkness(0.2), 0);
  assert.ok(darkness(0.02) > darkness(0.05), 'darkness does not fall as the sky brightens');
  assert.equal(daylight(0.1), 0);
  assert.equal(daylight(0.8), 1);
  assert.ok(daylight(0.4) > 0 && daylight(0.4) < 1);
});

test('the shader asks for every value it is given, and is given every value it asks for', () => {
  const declared = [...source.matchAll(/^uniform \w+ (u\w+);/gm)].map((m) => m[1]).sort();
  const given = JSON.parse(source.match(/const UNIFORMS = (\[[^\]]+\]);/)[1].replace(/'/g, '"')).sort();
  assert.deep(declared, given);
  for (const u of given) assert.ok(new RegExp(`U\\.${u}\\b`).test(source), `${u} is never set`);
});

test('no smoothstep in the shader runs backwards (which GLSL leaves undefined)', () => {
  const pairs = [...source.matchAll(/smoothstep\((-?[\d.]+), (-?[\d.]+),/g)];
  assert.ok(pairs.length > 10, 'found no smoothsteps to check');
  for (const [call, a, b] of pairs) assert.ok(Number(a) < Number(b), `${call} runs backwards`);
});

test('where there is no graphics card, there are no clouds and the painted sky is left alone', () => {
  const touched = [];
  const sky = { prepend: () => touched.push('prepend'), classList: { add: () => touched.push('class') }, querySelector: () => null };
  const was = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => null, setAttribute: () => {}, addEventListener: () => {} }) };
  try {
    assert.equal(startClouds({ sky, moving: () => true }), null);
    assert.equal(startClouds({ sky: null, moving: () => true }), null);
  } finally { globalThis.document = was; }
  assert.deep(touched, [], 'the sky was changed with no clouds to show');
});

test('a graphics card is told from the browser drawing in software, by its name', () => {
  const soft = [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'Google SwiftShader',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Mesa softpipe',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
  ];
  const cards = [
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
    'Apple GPU',
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Adreno (TM) 650',
    'Mali-G78',
    'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)',
  ];
  for (const name of soft) assert.ok(SOFTWARE.test(name), `${name} would get the clouds`);
  for (const name of cards) assert.ok(!SOFTWARE.test(name), `${name} would lose the clouds`);
  const fake = (name, ext = true) => ({
    getExtension: (n) => (ext && n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : null),
    getParameter: (p) => (p === 1 || p === 'RENDERER' ? name : null),
    RENDERER: 'RENDERER',
  });
  assert.ok(inSoftware(fake('Google SwiftShader')), 'read through the debug extension');
  assert.ok(inSoftware(fake('llvmpipe', false)), 'read from RENDERER where the extension is gone');
  assert.ok(!inSoftware(fake('Apple GPU')), 'a real card is refused');
  assert.ok(/if \(inSoftware\(gl\)\)/.test(source), 'the clouds never ask what they are drawn on');
});

test('the clouds refuse a software renderer, and survive losing the graphics card', () => {
  assert.ok(/failIfMajorPerformanceCaveat: true/.test(source), 'the clouds would be drawn in software');
  assert.ok(/webglcontextlost[\s\S]{0,80}preventDefault\(\)/.test(source), 'a lost graphics card is not asked back');
  assert.ok(/webglcontextlost[\s\S]{0,200}classList\.remove\('clouded'\)/.test(source), 'a lost graphics card leaves a blank sky');
  assert.ok(/webglcontextrestored/.test(source), 'the clouds do not come back with the graphics card');
  /* The painted sky stays underneath, and the stylesheet's sun only goes while the clouds are drawn. */
  assert.ok(/linear-gradient\(to bottom, var\(--sky-top\)/.test(rule('.sky')), 'the painted sky is gone');
  assert.ok(/opacity\(0\)/.test(rule('.sky.clouded .sun')), 'the clouds and the stylesheet both draw the sun');
  assert.ok(!/\.sky \.sun \{[^}]*display: none/.test(css), 'the sun is taken away even without clouds');
});

test('the clouds are decoration, and hold still with motion off', () => {
  assert.ok(/setAttribute\('aria-hidden', 'true'\)/.test(source), 'the clouds are not hidden from assistive technology');
  assert.ok(/<div class="sky" aria-hidden="true">/.test(home), 'the sky is not hidden from assistive technology');
  assert.ok(/const drifting = moving\(\) && !calm;/.test(source), 'the clouds drift with motion off');
  assert.ok(/if \(drifting \|\| dirty\) frame = requestAnimationFrame\(tick\);/.test(source), 'the clouds keep drawing when nothing changes');
  assert.ok(/prefers-reduced-motion: reduce\) \{ \.sky \.clouds, \.sun \{ transition: none; \}/.test(css), 'the clouds fade in for someone who asked for less motion');
  /* night.js hands the clouds the sky as it paints it, and tells them when motion changes. */
  assert.ok(/clouds\?\.set\(\{ top, mid: middle, low: bottom, sun, moon: moonShown, minute: night, rain: state\.rain/.test(night), 'night.js does not give the clouds the sky');
  assert.ok(/takeovers\?\.wake\(\);\s*clouds\?\.wake\(\);/.test(night), 'the clouds are not told when motion changes');
});

test('the first screen puts the words on the sky: no card, no pills', () => {
  const hero = home.match(/<section id="nightfall"[\s\S]*?<\/section>/)[0];
  assert.ok(!/class="[^"]*\bglass\b/.test(hero), 'the first screen has a card again');
  assert.ok(/<h1 id="hero-title"/.test(hero), 'the first screen lost its heading');
  const go = rule('.hero .go, .hero .ghost');
  assert.ok(/border-radius: 0/.test(go) && /background: none/.test(go), 'the ways in are pills again');
  assert.ok(/min-height: 46px/.test(rule('.go, .ghost')), 'the ways in are too small to tap');
  /* One screen, and the work straight after it: no stretch of empty sky before Flurdle. */
  const tall = Number(rule('.hero').match(/min-height: (\d+)vh/)[1]);
  assert.equal(tall, 100, `the first screen is ${tall}vh tall`);
  assert.ok(/\.scene\.lead \{ align-items: start; padding-top: clamp\(40px/.test(css), 'Flurdle sits in the middle of a screen of its own, leaving a gap above it');
  assert.ok(/overflow-x: clip/.test(rule('.hero')), 'the pool under the words can widen a phone');
});
