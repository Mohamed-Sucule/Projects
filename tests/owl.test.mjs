/* tests/owl.test.mjs — the owl who works nights (assets/owl.js).

   The owl is drawn and moved in a browser, but where it stands, the curve it flies, how its
   wings beat, how far it banks, how far its head turns and its line across the moon are plain
   arithmetic, checked here without one. So are its promises to the page: it lives in the
   scenery and flies once a scene, it is decoration, it keeps still with motion off, and the
   front page gives it a perch in every scene. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import {
  SIZE, PERCHES, BEATS, FLARE, standOn, perchPoint, inView, flightPoint, flightTime, glide, wingAngle, bank, headTurn, moonPath, moonSpan,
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
  }
  /* It stands on top of a picture, along its edge; on a turned print, the edge falls away. */
  const pic = { left: 200, top: 300, width: 400, height: 250, right: 600, bottom: 550 };
  const flat = perchPoint(pic, { x: 0.5 });
  assert.close(flat.x, 400); assert.ok(Math.abs(flat.y - 300) < 2, 'it does not stand on the top edge');
  assert.ok(perchPoint(pic, { x: 0.5, slope: 3 }).y > flat.y + 8, 'on a turned print it floats above the edge');
});

test('it flies only to a perch where it can be seen whole, clear of the bars', () => {
  const view = { top: 0, bottom: 796, width: 1440 };
  assert.ok(inView({ x: 700, y: 400 }, view, 96));
  assert.ok(!inView({ x: 700, y: 120 }, view, 96), 'its head would be under the top bar');
  assert.ok(!inView({ x: 700, y: 50 }, view), 'it would land under the top bar');
  assert.ok(!inView({ x: 700, y: 790 }, view), 'it would land on the wire’s strip');
  assert.ok(!inView({ x: 700, y: -300 }, view) && !inView({ x: 1450, y: 400 }, view), 'it would land off the screen');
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

test('a flight is long enough to see the glide, and never dawdles', () => {
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 10, y: 0 }) >= 1);
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 5000, y: 3000 }) <= 2.2);
  assert.equal(glide(0), 0); assert.equal(glide(1), 1);
  assert.ok(glide(0.1) < 0.1 && glide(0.9) > 0.9, 'the flight does not ease in and out');
});

test('it flies like an owl: full strokes to get up, a long glide, wings high to land', () => {
  const at = (from, to) => [...Array(41).keys()].map((n) => from + ((to - from) * n) / 40).map((k) => wingAngle(k));
  const beating = at(0, BEATS - 0.001);
  assert.ok(Math.max(...beating) > 30 && Math.min(...beating) < -18, 'the wingbeats are not full strokes');
  for (const a of at(BEATS + 0.01, FLARE - 0.01)) assert.ok(Math.abs(a - 6) <= 3.01, `it flaps when it should glide (${a.toFixed(1)}°)`);
  assert.ok(wingAngle(1) > 50, 'it does not raise its wings to land');
  /* No jolt where one part of the flight gives way to the next. */
  for (const k of [BEATS, FLARE]) assert.ok(Math.abs(wingAngle(k - 0.0005) - wingAngle(k + 0.0005)) < 1.5, `the wings jump at ${k}`);
  assert.ok(bank(600) > 0 && bank(-600) < 0 && bank(99999) === 16 && bank(-99999) === -16, 'it banks the wrong way, or rolls over');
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
  assert.ok(/now - scrolledAt > 380 && inView\(want\.at\(\), view\(\), 80 \* scale\)/.test(source), 'the owl flies while the reader is still scrolling, or to a perch out of sight');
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
  assert.ok(/owl\?\.sendTo\(document\.getElementById\(a\.hash\.slice\(1\)\)\);/.test(night), 'picking an hour does not send the owl');
  assert.ok(/moon: \(\) => \(moonShown > 0\.35 && clearSky\(moonEl\.getBoundingClientRect\(\)\)/.test(night), 'the owl crosses the moon while the page is in front of it, or cannot see it');
  assert.ok(/prey: firefly/.test(night), 'the owl has nothing to hunt');
  assert.ok(/owl\?\.lightning\(\);/.test(night), 'the lightning does not show the owl’s outline');
  assert.ok(/onWhole: \(n\) => owl\?\.deliver\(n\)/.test(night), 'finding everything brings no note');
  assert.ok(/watch\.find\(what\);/.test(night), 'the owl’s bits are not logged');
  assert.ok(!/setRoost|roost\(\)/.test(night), 'night.js still keeps the owl on the wire');
  for (const { id, body } of scenes) assert.ok(/<p class="hour[^"]*"><time>\d\d:\d\d<\/time>/.test(body), `${id} has no hour`);
});
