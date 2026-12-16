/* tests/owl.test.mjs — the owl who works nights (assets/owl.js).

   The owl is drawn and moved in a browser, but where it stands, the curve it flies, how its
   wings beat, how far it banks, how far its head turns and its line across the moon are plain
   arithmetic, checked here without one. So are its promises to the page: it lives in the
   scenery, flies in when the page opens and on to whichever perch the reader can see, now and
   then stretches its wings, is decoration, keeps still with motion off, and the front page
   gives it a perch in every scene. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import {
  SIZE, PERCHES, BEAT_HZ, standOn, perchPoint, inView, flightPoint, flightTime, glide, wingPose, landing, bank, headTurn, moonPath, moonSpan,
  choosePerch, loopPoint,
} from '../assets/owl.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const source = read('assets/owl.js');
const night = read('assets/night.js');
const css = read('assets/night.css');
const home = read('index.html');
const scenes = [...home.matchAll(/<section id="([a-z-]+)" class="scene[^"]*"[^>]*>([\s\S]*?)<\/section>/g)].map(([, id, body]) => ({ id, body }));

test('it stands on the last figure of an hour, on top of it', () => {
  const rect = { left: 100, right: 260, top: 400, bottom: 452, width: 160, height: 52 };
  const p = standOn(rect);
  assert.ok(p.x > rect.left + rect.width * 0.75 && p.x < rect.right, `it stands at ${p.x}, not on the last figure`);
  assert.ok(p.y >= rect.top && p.y < rect.top + rect.height * 0.3, `its feet are at ${p.y}, not on the top of the figures`);
  assert.deep([SIZE.footX, SIZE.footY], [32, 70], 'the drawing’s feet moved without the maths that places them');
  assert.deep(perchPoint(rect, { glyphs: true }), p, 'an hour perch is not stood on like an hour');
});

test('every scene has a perch in its scenery, and the page has the thing it perches on', () => {
  for (const { id, body } of scenes) {
    const perch = PERCHES[id];
    assert.ok(perch, `${id} has nowhere for the owl to perch`);
    /* Each class the perch names is in that scene's markup. */
    for (const cls of perch.on.match(/\.[a-z-]+/g) ?? []) assert.ok(body.includes(cls.slice(1)), `${id}’s perch is on ${perch.on}, and the scene has no ${cls}`);
    if (!perch.glyphs) assert.ok(perch.x > 0 && perch.x < 1, `${id}’s perch is off the edge of what it stands on`);
    if (perch.line) assert.ok(perch.y >= 0 && perch.y < 0.3, `${id}’s perch is not on top of its words`);
  }
  /* It stands on top of a picture, along its edge; on a turned print, the edge falls away. */
  const pic = { left: 200, top: 300, width: 400, height: 250, right: 600, bottom: 550 };
  const flat = perchPoint(pic, { x: 0.5 });
  assert.close(flat.x, 400); assert.ok(Math.abs(flat.y - 300) < 2, 'it does not stand on the top edge');
  assert.ok(perchPoint(pic, { x: 0.5, slope: 3 }).y > flat.y + 8, 'on a turned print it floats above the edge');
  /* On a line of words: near its end, on top of the letters. (At nightfall that is where the city
     is not beside the words; beside them, it stands on the BT Tower: tests/skyline.test.mjs.) */
  const name = perchPoint({ left: 120, top: 210, width: 780, height: 170 }, PERCHES.nightfall.narrow);
  assert.ok(name.x > 120 + 780 * 0.85 && name.y < 210 + 170 * 0.2, 'it does not stand on the end of the name');
});

test('it flies only to a perch where it can be seen whole, clear of the bars', () => {
  const view = { top: 0, bottom: 796, width: 1440 };
  assert.ok(inView({ x: 700, y: 400 }, view, 96));
  assert.ok(!inView({ x: 700, y: 120 }, view, 96), 'its head would be under the top bar');
  assert.ok(!inView({ x: 700, y: 50 }, view), 'it would land under the top bar');
  assert.ok(!inView({ x: 700, y: 790 }, view), 'it would land on the wire’s strip');
  assert.ok(!inView({ x: 700, y: -300 }, view) && !inView({ x: 1450, y: 400 }, view), 'it would land off the screen');
  /* Seen whole means its ear tufts, the top of the drawing, are clear of the bar: no stricter. */
  const tufts = Math.min(...[...source.matchAll(/class="tuft [a-z]+" d="([^"]+)"/g)].flatMap(([, d]) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map(([n]) => Number(n)).filter((_, i) => i % 2)));
  assert.ok(SIZE.footY - tufts <= SIZE.h && SIZE.h <= SIZE.footY - tufts + 8, `the owl is ${SIZE.footY - tufts} tall above its feet, and is reckoned ${SIZE.h}`);
  /* On a phone, standing on the first screen's clock, it is in sight: there is no flying to it otherwise. */
  assert.ok(inView({ x: 105, y: 147 }, { top: 0, bottom: 664, width: 390 }, SIZE.h * 1.05), 'on a phone the owl cannot be seen on the first clock');
});

test('it makes for the perch the reader can see: the scene on stage’s, else one beside it that is in sight', () => {
  const stage = { key: 'covers' }, next = { key: 'ember' }, prev = { key: 'your-place' };
  const sees = (...keys) => (s) => keys.includes(s.key);
  assert.equal(choosePerch([stage, next, prev], sees('covers', 'ember')), stage, 'it leaves the stage’s perch while it is in sight');
  assert.equal(choosePerch([stage, next, prev], sees('ember', 'your-place')), next, 'it waits for a perch out of sight when the next one is in sight');
  assert.equal(choosePerch([stage, null, prev], sees('your-place')), prev, 'it does not go back to the last perch while that is the one in sight');
  assert.equal(choosePerch([stage, next, prev], sees()), stage, 'with nothing in sight it does not keep to the stage’s perch');
  assert.equal(choosePerch([], sees()), null);
  /* The owl uses it, and asks whether each perch is in sight the way a flight does. */
  assert.ok(/choosePerch\(\[stages\[i\], stages\[i \+ 1\], stages\[i - 1\]\]\.map\(spotOf\), seeable\)/.test(source), 'the owl does not choose among the stage and the scenes beside it');
  assert.ok(/const seeable = \(spot\) => inView\(spot\.at\(\), view\(\), SIZE\.h \* scale\);/.test(source), 'the owl reckons a perch in sight some other way');
});

test('now and then it stretches its wings: out and round, and back up onto its perch from below, all in sight', () => {
  const home = { x: 300, y: 260 }, w = 200, h = 150;
  const turn = (side) => [...Array(201).keys()].map((n) => loopPoint(home, n / 200, side, w, h));
  for (const side of [1, -1]) {
    const pts = turn(side);
    assert.close(pts[0].x, home.x); assert.close(pts[0].y, home.y); assert.close(pts[200].x, home.x); assert.close(pts[200].y, home.y);
    const out = Math.max(...pts.map((p) => side * (p.x - home.x))), down = Math.max(...pts.map((p) => p.y - home.y));
    assert.ok(out > w * 0.95 && out < w * 1.05, `it goes ${out.toFixed(0)} out, not about ${w}`);
    assert.ok(down > h * 0.95 && down < h * 1.05, `it goes ${down.toFixed(0)} down, not about ${h}`);
    assert.ok(pts.every((p) => side * (p.x - home.x) > -0.5), 'it crosses to the other side of its perch');
    assert.ok(pts.every((p) => p.y >= home.y - 0.5), 'it rises above its perch, where the top bar could hide it');
    /* It drops off the perch, and comes back up onto it from below. */
    assert.ok(pts[10].y > home.y + 10 && pts[190].y > home.y && pts[199].y > pts[200].y - 0.01, 'it does not drop off, or does not swoop up to land');
    /* A turn, not an out-and-back: the way home is higher than the way out. */
    assert.ok(pts[60].y > pts[140].y + h * 0.2, 'it comes back the way it went');
    for (let n = 1; n <= 200; n++) assert.ok(Math.hypot(pts[n].x - pts[n - 1].x, pts[n].y - pts[n - 1].y) < 12, 'the turn jumps');
  }
  /* In the page: only while the reader stays put, and not asleep, in the dark, or in the rain. */
  assert.ok(/now > nextStretch && now - scrolledAt > 2500/.test(source), 'it stretches its wings while the reader is scrolling');
  assert.ok(/if \(!asleep && !dark && !el\.classList\.contains\('hunch'\) && now > nextStretch/.test(source), 'it stretches its wings asleep, in Ember’s dark, or hunched in the storm');
  assert.ok(/path: \(k\) => loopPoint\(home\(\), k, turn\.side, turn\.w, turn\.h\)/.test(source), 'the stretch is not the turn tested here, or not round a perch that moves with the page');
});

test('it flies in when the page opens, rather than being found on its perch', () => {
  assert.ok(/if \(!pos && moving\(\) && seeable\(want\)\) \{/.test(source), 'it is simply there when the page opens, or flies in with motion off, or to a perch out of sight');
  assert.ok(/start = \{ x: innerWidth \+ 60, y: Math\.min\(view\(\)\.bottom - 40, at\.y \+ 180\) \}/.test(source), 'it does not come in from off the screen, low, on the moon’s side');
});

test('it flies a curve from where it was to where it is going: up and over across the page, to the side down it', () => {
  const a = { x: 100, y: 500 }, b = { x: 900, y: 500 };
  const start = flightPoint(a, b, 0), end = flightPoint(a, b, 1);
  assert.close(start.x, a.x); assert.close(start.y, a.y); assert.close(end.x, b.x); assert.close(end.y, b.y);
  const across = [...Array(21).keys()].map((k) => flightPoint(a, b, k / 20));
  assert.ok(Math.min(...across.map((p) => p.y)) < a.y - 40, 'a flight across the page does not rise');
  const drop = [...Array(21).keys()].map((k) => flightPoint({ x: 228, y: 129 }, { x: 212, y: 813 }, k / 20));
  assert.ok(Math.min(...drop.map((p) => p.y)) >= 129 - 1, 'it climbs before it drops');
  assert.ok(drop.some((p) => Math.abs(p.x - 220) > 40), 'a drop is a straight fall, not a flight');
});

test('a flight takes its time, as an owl’s does', () => {
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 10, y: 0 }) >= 2, 'a short hop is a dart');
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 5000, y: 3000 }) <= 3.6, 'a long flight dawdles');
  assert.equal(glide(0), 0); assert.close(glide(1), 1);
  assert.ok(glide(0.1) < 0.1 && glide(0.9) > 0.9, 'the flight does not ease in and out');
});

test('it flies like an owl, not a midge: slow deep wingbeats, the wingtips bending, a long glide, wings up to land', () => {
  assert.ok(BEAT_HZ >= 1.5 && BEAT_HZ <= 2.6, `${BEAT_HZ} beats a second is not an owl’s`);
  const total = 3, beats = 2, flap = beats / BEAT_HZ, at = (t) => wingPose(t, total, beats);
  const first = [...Array(201).keys()].map((n) => (n / 200) / BEAT_HZ).map((t) => ({ t, ...at(t) }));
  const top = first[0], bottom = first.reduce((m, p) => (p.arm < m.arm ? p : m));
  assert.ok(top.arm >= 40 && bottom.arm <= -28, 'the wingbeats are shallow');
  /* The downstroke, the one that carries it, is the slower half. */
  assert.ok(bottom.t > (0.55 / BEAT_HZ), 'the downstroke is no slower than the upstroke');
  /* Going down, the outer wing trails above and the body lifts; coming up, it folds in and trails below. */
  const down = at(0.25 / BEAT_HZ), up = at(0.8 / BEAT_HZ);
  assert.ok(down.hand > 10 && down.reach > 0.99 && down.lift > 1, 'the downstroke is not a full, lifting sweep');
  assert.ok(up.hand < -10 && up.reach < 0.75, 'the wingtips do not fold on the upstroke');
  /* Then a glide: wings held steady, a little up. */
  for (let t = flap + 0.5; t < total - landing(total) - 0.02; t += 0.05) assert.ok(Math.abs(at(t).arm - 9) <= 1.6 && at(t).hand === -5, `it flaps at ${t.toFixed(2)}s when it should glide`);
  assert.ok(at(total).arm >= 55 && at(total).hand > 20, 'it does not sweep its wings up to land');
  assert.ok(Math.abs(wingPose(total, total, 2, false).arm - 9) < 2, 'a flight that does not land still flares');
  /* Smooth all the way: no jolt where one part of the flight gives way to the next. */
  for (let t = 0.005; t <= total; t += 0.005) assert.ok(Math.abs(at(t).arm - at(t - 0.005).arm) < 4, `the wings jump at ${t.toFixed(3)}s`);
  assert.ok(bank(600) > 0 && bank(-600) < 0 && bank(99999) === 12 && bank(-99999) === -12, 'it banks the wrong way, or rolls over');
});

test('it watches the pointer, but its head only turns so far', () => {
  const owl = { x: 500, y: 500 };
  assert.equal(headTurn(owl, null), 0);
  assert.ok(headTurn(owl, { x: 900, y: 450 }) > 0 && headTurn(owl, { x: 100, y: 450 }) < 0, 'it looks the wrong way');
  assert.equal(headTurn(owl, { x: 5000, y: 455 }), 40);
  assert.equal(headTurn(owl, { x: -5000, y: 455 }), -40);
});

test('at midnight it crosses the face of the moon, wider than the moon', () => {
  const moon = { x: 1100, y: 160, r: 32 };
  const start = moonPath(moon, 0), mid = moonPath(moon, 0.5), end = moonPath(moon, 1);
  assert.ok(start.x < moon.x - 3 * moon.r && end.x > moon.x + 3 * moon.r, 'it does not come from off the moon and leave it');
  assert.ok(Math.hypot(mid.x - moon.x, mid.y - moon.y) < 1, 'halfway, it is not in front of the moon');
  assert.ok(end.y < start.y, 'it does not climb as it crosses');
  assert.ok(moonSpan(moon.r) > 2 * moon.r, 'its wings do not reach across the moon');
});

test('it is decoration, keeps still with motion off, and has its moments', () => {
  assert.ok(/el\.setAttribute\('aria-hidden', 'true'\)/.test(source), 'the owl is not hidden from assistive technology');
  assert.ok(/if \(!moving\(\) \|\| !pos\) \{ perch = want;/.test(source), 'with motion off the owl does not simply stand on the perch of the scene on stage');
  assert.ok(/if \(!moving\(\) \|\| !seen\) return;/.test(source), 'the owl blinks and turns its head with motion off, or off the screen');
  assert.ok(/now - scrolledAt > 380 && seeable\(want\)/.test(source), 'the owl flies while the reader is still scrolling, or to a perch out of sight');
  assert.ok(/\[data-motion="off"\] \.owl \*, \[data-motion="off"\] \.owl \{ animation: none !important; transition: none !important; \}/.test(css), 'the owl’s drawing moves with motion off');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{ \.owl \*, \.owl \{ animation: none !important;/.test(css), 'the owl moves for someone who asked for less motion');
  for (const bit of ['spin', 'ruffle', 'hunch', 'asleep', 'flying', 'flare', 'blink', 'stroked', 'peer', 'struck', 'alert', 'landed', 'away']) assert.ok(css.includes(`.owl.${bit}`), `the owl has no look for ${bit}`);
  assert.ok(/\.ember-dark \.owl\.gone \.eyes/.test(css) && /\.ember-dark \.owl \.body/.test(css), 'in Ember’s dark the owl is not just its eyes, now and then gone');
  assert.ok(/sessionStorage\.setItem\('night:owl-moon', 'crossed'\)/.test(source), 'the owl crosses the moon more than once a visit');
  /* The note says something, so it is not decoration: a labelled dialog, focused, closed by Escape. */
  assert.ok(/note\.setAttribute\('role', 'dialog'\)/.test(source) && /aria-labelledby', 'owl-note-to'/.test(source), 'the owl’s note is not a labelled dialog');
  assert.ok(/note\.focus\(/.test(source) && /e\.key === 'Escape'/.test(source), 'the owl’s note cannot be reached or closed from the keyboard');
});

test('night.js gives the owl its scenes, the moon, the firefly, the lightning and the note, and logs what it does', () => {
  assert.ok(/import \{ createOwl \} from '\.\/owl\.js';/.test(night), 'night.js does not use the owl');
  assert.ok(/owl\?\.setScene\(scenes\[on\]\);/.test(night), 'the owl is not told which scene is on stage');
  assert.ok(/const to = document\.getElementById\(a\.hash\.slice\(1\)\);[\s\S]{0,120}owl\?\.sendTo\(to\);/.test(night), 'picking an hour does not send the owl');
  assert.ok(/if \(!to\?\.classList\.contains\('scene'\)\) return;/.test(night), 'the owl is sent somewhere that is not a scene, with no perch');
  assert.ok(/moon: \(\) => \(moonShown > 0\.35 && clearSky\(moonEl\.getBoundingClientRect\(\)\)/.test(night), 'the owl crosses the moon while the page is in front of it, or cannot see it');
  assert.ok(/prey: firefly/.test(night), 'the owl has nothing to hunt');
  assert.ok(/owl\?\.lightning\(\);/.test(night), 'the lightning does not show the owl’s outline');
  assert.ok(/onWhole: \(n\) => owl\?\.deliver\(n\)/.test(night), 'finding everything brings no note');
  assert.ok(/watch\.find\(what\);/.test(night), 'the owl’s bits are not logged');
  assert.ok(!/setRoost|roost\(\)/.test(night), 'night.js still keeps the owl on the wire');
  for (const { id, body } of scenes) assert.ok(/<p class="hour[^"]*"><time>\d\d:\d\d<\/time>/.test(body), `${id} has no hour`);
});
