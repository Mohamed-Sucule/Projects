/* tests/owl.test.mjs — the owl who works nights (assets/owl.js).

   The owl is drawn and moved in a browser, but where it stands, the curve it
   flies, how far its head turns and which perch it wants are plain arithmetic,
   checked here without one. So are its promises to the page: it is decoration,
   it keeps still with motion off, and the front page gives it the hours it
   perches on. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { SIZE, standOn, flightPoint, flightTime, glide, headTurn, wanted } from '../assets/owl.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const source = read('assets/owl.js');
const night = read('assets/night.js');
const css = read('assets/night.css');
const home = read('index.html');

test('it stands on the last figure of the hour, on top of it', () => {
  const rect = { left: 100, right: 260, top: 400, bottom: 452, width: 160, height: 52 };
  const p = standOn(rect);
  assert.ok(p.x > rect.left + rect.width * 0.75 && p.x < rect.right, `it stands at ${p.x}, not on the last figure`);
  assert.ok(p.y >= rect.top && p.y < rect.top + rect.height * 0.3, `its feet are at ${p.y}, not on the top of the figures`);
  assert.deep([SIZE.footX, SIZE.footY], [32, 70], 'the drawing’s feet moved without the maths that places them');
});

test('it flies a curve from where it was to where it is going: up and over across the page, to the side down it', () => {
  const a = { x: 100, y: 500 }, b = { x: 900, y: 500 };
  const start = flightPoint(a, b, 0), end = flightPoint(a, b, 1);
  assert.close(start.x, a.x); assert.close(start.y, a.y); assert.close(end.x, b.x); assert.close(end.y, b.y);
  const across = [...Array(21).keys()].map((k) => flightPoint(a, b, k / 20));
  assert.ok(Math.min(...across.map((p) => p.y)) < a.y - 40, 'a flight across the page does not rise');
  /* Dropping from an hour near the top to the wire at the bottom, it never climbs off the top of the screen. */
  const drop = [...Array(21).keys()].map((k) => flightPoint({ x: 228, y: 129 }, { x: 212, y: 813 }, k / 20));
  assert.ok(Math.min(...drop.map((p) => p.y)) >= 129 - 1, 'it climbs before it drops');
  assert.ok(drop.some((p) => Math.abs(p.x - 220) > 40), 'a drop is a straight fall, not a flight');
  /* A short hop bows less than a long flight. */
  const hop = Math.min(...[0.25, 0.5, 0.75].map((t) => flightPoint(a, { x: 160, y: 500 }, t).y));
  assert.ok(500 - hop < 500 - Math.min(...across.map((p) => p.y)), 'a hop rises as high as a crossing');
});

test('a flight takes long enough to see and never dawdles, and it pushes off and lands', () => {
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 10, y: 0 }) >= 0.7);
  assert.ok(flightTime({ x: 0, y: 0 }, { x: 5000, y: 3000 }) <= 1.6);
  assert.equal(glide(0), 0); assert.equal(glide(1), 1);
  assert.ok(glide(0.1) < 0.1 && glide(0.9) > 0.9, 'the flight does not ease in and out');
});

test('it watches the pointer, but its head only turns so far', () => {
  const owl = { x: 500, y: 500 };
  assert.equal(headTurn(owl, null), 0);
  assert.ok(headTurn(owl, { x: 900, y: 450 }) > 0 && headTurn(owl, { x: 100, y: 450 }) < 0, 'it looks the wrong way');
  assert.equal(headTurn(owl, { x: 5000, y: 455 }), 40);
  assert.equal(headTurn(owl, { x: -5000, y: 455 }), -40);
});

test('it perches on the hour only where the hour can be seen clear of the bars', () => {
  const view = { top: 0, bottom: 796, width: 1440 };
  assert.equal(wanted({ top: 300, bottom: 352, right: 260 }, view), 'hour');
  assert.equal(wanted({ top: 30, bottom: 82, right: 260 }, view), 'roost', 'it would stand under the top bar');
  assert.equal(wanted({ top: 780, bottom: 832, right: 260 }, view), 'roost', 'it would stand on the wire’s strip');
  assert.equal(wanted({ top: -400, bottom: -348, right: 260 }, view), 'roost');
  assert.equal(wanted(null, view), 'roost');
});

test('it is decoration, keeps still with motion off, and has bits of its own', () => {
  assert.ok(/el\.setAttribute\('aria-hidden', 'true'\)/.test(source), 'the owl is not hidden from assistive technology');
  assert.ok(/if \(moving\(\) && Math\.hypot\(t\.at\.x - pos\.x, t\.at\.y - pos\.y\) > 24\)/.test(source), 'the owl flies with motion off');
  assert.ok(/if \(!moving\(\) \|\| flight\) return;/.test(source), 'the owl blinks and turns its head with motion off');
  assert.ok(/\[data-motion="off"\] \.owl \*, \[data-motion="off"\] \.owl \{ animation: none !important; transition: none !important; \}/.test(css), 'the owl’s drawing moves with motion off');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{ \.owl \*, \.owl \{ animation: none !important;/.test(css), 'the owl moves for someone who asked for less motion');
  for (const bit of ['spin', 'ruffle', 'hunch', 'sleepy', 'flying', 'blink']) assert.ok(css.includes(`.owl.${bit}`), `the owl has no look for ${bit}`);
  assert.ok(/\.ember-dark \.owl \.body/.test(css), 'the owl stays lit in Ember’s dark');
});

test('night.js gives the owl its scenes, its roost and its errands, and logs what it does', () => {
  assert.ok(/import \{ createOwl \} from '\.\/owl\.js';/.test(night), 'night.js does not use the owl');
  assert.ok(/owl\?\.setScene\(scenes\[on\]\);/.test(night), 'the owl is not told which scene is on stage');
  assert.ok(/owl\.setRoost\(roost\);/.test(night), 'the owl has nowhere to roost');
  assert.ok(/owl\?\.sendTo\(document\.getElementById\(a\.hash\.slice\(1\)\)\);/.test(night), 'picking an hour does not send the owl');
  assert.ok(/watch\.find\(what\);/.test(night), 'the owl’s bits are not logged');
  assert.ok(!/flock/.test(night), 'night.js still keeps a flock');
  /* Every scene has an hour for it to stand on. */
  for (const [, id, body] of home.matchAll(/<section id="([a-z-]+)" class="scene[^"]*"[^>]*>([\s\S]*?)<\/section>/g)) {
    assert.ok(/<p class="hour[^"]*"><time>\d\d:\d\d<\/time>/.test(body), `${id} has no hour for the owl to stand on`);
  }
});
