/* tests/play.test.mjs — the night, played: sound (sound.js), the night watch
   (watch.js), the doors into the projects (doors.js), the firefly (firefly.js),
   the lights (lights.js) and the workshop (xray.js).

   What can be worked out is checked as arithmetic: the wire's notes, how loud
   each part of the night is at each hour, which clicks open a door, what the
   log remembers. The rest is checked against the page, the stylesheet and the
   scripts: every secret the log promises can actually be found, nothing makes
   a sound until asked, and all of it stays out of the way of reading the work. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { wireNote, ambience, thunderAfter } from '../assets/sound.js';
import { FINDS, WORKSHOP_AT, LETTER_AT, parse, opened } from '../assets/watch.js';
import { DOORS, opensDoor, DOOR_MS, doorWait } from '../assets/doors.js';
import { SAYS, sayFor } from '../assets/firefly.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const home = read('index.html');
const css = read('assets/night.css');
const night = read('assets/night.js');
const rule = (sel) => { const i = css.indexOf(sel); assert.ok(i >= 0, `no rule for ${sel}`); return css.slice(i, css.indexOf('}', i)); };

/* ── sound ─────────────────────────────────────────────────────────────── */

test('the wire is tuned: a pentatonic scale from D, rising from nightfall to five', () => {
  assert.ok(Math.abs(wireNote(0) - 293.66) < 0.01, 'the first hour is not a D');
  const steps = Array.from({ length: 8 }, (_, i) => Math.round(12 * Math.log2(wireNote(i) / wireNote(0))));
  assert.deep(steps, [0, 2, 4, 7, 9, 12, 14, 16]);
  const lamps = (home.match(/<li><a href="#[\w-]+"><time>/g) ?? []).length;
  assert.equal(lamps, 8, `the wire has ${lamps} hours, and the scale is written for eight`);
});

test('the night sounds like its hour', () => {
  const at = (m, rain = 0) => ambience(m, rain);
  assert.ok(at(0).owls > 0.9 && at(0).crickets === 0, 'nightfall has no owl in it');
  assert.ok(at(180).crickets > 0.9 && at(180).owls === 0, 'midnight has no crickets');
  assert.ok(at(480).crickets === 0, 'the crickets sing on past five');
  assert.ok(!('chorus' in at(480)) && !('starlings' in at(0)), 'there is daylight birdsong in the night');
  assert.ok(at(360, 1).crickets === 0, 'crickets sing through the storm');
  assert.ok(at(360, 1).air > at(360, 0).air, 'the storm brings no wind');
  for (let m = 0; m <= 480; m += 15) for (const r of [0, 0.5, 1]) {
    for (const [part, v] of Object.entries(at(m, r))) assert.ok(v >= 0 && v <= 1, `${part} is ${v} at ${m}`);
  }
  assert.ok(Math.abs(thunderAfter(1) - 2.9) < 1e-9, 'thunder does not travel at the speed of sound');
  assert.ok(/heard\(\)\?\.cue\('thunder', \{ delay: km \* 2\.9 \}\)/.test(night), 'the thunder is not as late as the lightning is far');
});

test('nothing makes a sound until it is asked to', () => {
  assert.ok(/<button class="sound" type="button" aria-pressed="false"/.test(home), 'the sound button starts pressed');
  assert.ok(!/from '\.\/sound\.js'/.test(night), 'the sound module is loaded with the page, not when asked for');
  assert.ok(/await import\('\.\/sound\.js'\)/.test(night), 'the sound module is not fetched on demand');
  /* The only places sound is turned on: its buttons, and the first press after a visit that left it on. */
  const ons = [...night.matchAll(/setSound\(true/g)].length;
  assert.equal(ons, 1, `sound is switched on in ${ons} places`);
  assert.ok(/localStorage\.getItem\('night:sound'\) === 'on'/.test(night));
  assert.ok(!/autoplay/.test(home.replace(/<video[^>]*>/g, '')), 'something autoplays');
});

/* ── the night watch ──────────────────────────────────────────────────── */

test('the log has eight things to find, each with a hint and how it works', () => {
  assert.equal(FINDS.length, 8);
  assert.equal(new Set(FINDS.map((f) => f.id)).size, FINDS.length, 'two finds share an id');
  for (const f of FINDS) {
    assert.ok(f.title && f.hint && f.how, `${f.id} is missing words`);
    assert.ok(f.how.length > 60, `${f.id} says too little about how it works`);
  }
  assert.ok(home.includes(`0/${FINDS.length}`), 'the count in the top bar does not match the log');
  assert.ok(0 < WORKSHOP_AT && WORKSHOP_AT < LETTER_AT && LETTER_AT <= FINDS.length);
});

test('every secret in the log can actually be found', () => {
  const owl = read('assets/owl.js');
  for (const f of FINDS) {
    const found = new RegExp(`watch\\??\\.find\\('${f.id}'\\)`).test(night)
      || (new RegExp(`onBit\\('${f.id}'\\)`).test(owl) && /watch\.find\(what\)/.test(night));
    assert.ok(found, `nothing on the page finds "${f.title}"`);
  }
});

test('the log remembers only what makes sense', () => {
  assert.deep(parse(null), {});
  assert.deep(parse('not json'), {});
  assert.deep(parse('[1,2]'), {});
  assert.deep(parse(JSON.stringify({ owl: '21:41', moon: 'yesterday', ghost: '01:00', star: 3 })), { owl: '21:41' });
  assert.deep(opened(WORKSHOP_AT - 1), { workshop: false, letter: false, whole: false });
  assert.deep(opened(WORKSHOP_AT), { workshop: true, letter: false, whole: false });
  assert.deep(opened(FINDS.length), { workshop: true, letter: true, whole: true });
});

test('the log is a real dialog, and its letter waits', () => {
  assert.ok(/<dialog class="log" id="log" aria-labelledby="log-title">/.test(home));
  assert.ok(/<h2 id="log-title">/.test(home), 'the log has no heading');
  assert.ok(/<section class="letter" hidden/.test(home), 'the letter is open before anything is found');
  assert.ok(/<p class="sr-only" id="watch-status" role="status" aria-live="polite">/.test(home), 'finding something is not announced');
  assert.ok(/<div class="logged" aria-hidden="true">/.test(home), 'the note under the bar is read twice');
  /* The workshop is fetched when it is first opened, and X only opens it once it is unlocked. */
  assert.ok(/await import\('\.\/xray\.js'\)/.test(night) && !/from '\.\/xray\.js'/.test(night));
  assert.ok(/if \(watch\.open\.workshop\) openWorkshop/.test(night), 'X opens the workshop before it is unlocked');
});

/* ── the doors ────────────────────────────────────────────────────────── */

test('every project has a door, and every door has a project', () => {
  const works = [...home.matchAll(/<section id="([\w-]+)" class="scene work/g)].map((m) => m[1]);
  for (const id of works) assert.ok(DOORS[id], `${id} has no door`);
  for (const id of Object.keys(DOORS)) assert.ok(works.includes(id), `a door for ${id}, which is not on the page`);
  for (const [id, d] of Object.entries(DOORS)) {
    assert.ok(/^#[0-9a-f]{6}$/.test(d.bg) && /^#[0-9a-f]{6}$/.test(d.ink), `${id}'s door has no colours`);
    assert.ok(d.line.length <= 60, `${id}'s line is too long to read in a moment`);
    assert.ok(css.includes(`.door[data-motif="${d.motif}"]`), `${id}'s motif "${d.motif}" is not drawn`);
  }
});

test('a door only opens for a plain click', () => {
  const link = { href: 'https://example.com/a', getAttribute: () => 'apps/a/' };
  assert.equal(opensDoor({ button: 0 }, link), true);
  assert.equal(opensDoor({ button: 1 }, link), false, 'a middle click');
  for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) assert.equal(opensDoor({ button: 0, [key]: true }, link), false, key);
  assert.equal(opensDoor({ button: 0, defaultPrevented: true }, link), false);
  assert.equal(opensDoor({ button: 0 }, { ...link, target: '_blank' }), false, 'a new tab');
  assert.equal(opensDoor({ button: 0 }, { ...link, download: 'x' }), false, 'a download');
  assert.equal(opensDoor({ button: 0 }, { href: 'x', getAttribute: () => '#ember' }), false, 'a jump on the page');
  const doors = read('assets/doors.js');
  assert.ok(/if \(!moving\(\) \|\| !opensDoor\(e, a\)\) return;/.test(doors), 'a door opens with motion off');
  assert.ok(/pageshow[\s\S]*persisted[\s\S]*classList\.remove\('open'\)/.test(doors), 'coming back finds the door still shut over the page');
  assert.ok(doors.includes("door.setAttribute('aria-hidden', 'true')"));
});

test('the first door of a visit is the whole ceremony, and the rest are quick', () => {
  assert.equal(doorWait(false), DOOR_MS.first);
  assert.equal(doorWait(true), DOOR_MS.again);
  assert.ok(DOOR_MS.again <= 400 && DOOR_MS.first >= 2 * DOOR_MS.again, `doors after the first take ${DOOR_MS.again} ms of ${DOOR_MS.first}`);
  const doors = read('assets/doors.js');
  assert.ok(/setTimeout\(\(\) => location\.assign\(a\.href\), doorWait\(again\)\)/.test(doors), 'the wait is not the one chosen');
  assert.ok(/try \{ return sessionStorage\.getItem/.test(doors) && /try \{ sessionStorage\.setItem/.test(doors), 'a private window would throw');
  /* The quick door's opening has to finish inside the quick wait, or the page leaves mid-swing. */
  const quick = css.match(/\.door\.open\.quick \{ animation-duration: ([\d.]+)s; \}/);
  assert.ok(quick && Number(quick[1]) * 1000 <= DOOR_MS.again + 40, 'the quick door is drawn slower than it waits');
});

/* ── the firefly, the lights and the storm ────────────────────────────── */

test('the firefly says what a thing does, and only with a mouse', () => {
  const at = (sel) => ({ closest: (s) => (s === sel ? {} : null) });
  for (const [sel, words] of SAYS) assert.equal(sayFor(at(sel)), words);
  assert.equal(sayFor({ closest: () => null }), '');
  assert.equal(sayFor(null), '');
  assert.ok(css.includes('@media not all and (hover: hover) and (pointer: fine) { .firefly { display: none; } }'), 'a firefly on a touch screen');
  assert.ok(rule('.firefly {').includes('pointer-events: none'));
  assert.ok(css.includes('.ember-dark .firefly, .workshop .firefly { opacity: 0 !important; }'), 'two lights in Ember');
});

test('the lights go out under the top bar, never over it, and come back', () => {
  assert.ok(/<button class="lights" type="button" aria-pressed="false" aria-label="Lights out"/.test(home));
  const dark = Number(rule('canvas.lightsout {').match(/z-index: (\d+)/)[1]);
  const bar = Number(rule('.top {').match(/z-index: (\d+)/)[1]);
  assert.ok(dark < bar, 'the dark covers the switch');
  assert.ok(rule('canvas.lightsout {').includes('pointer-events: none'));
  const lights = read('assets/lights.js');
  assert.ok(/e\.key === 'Escape' && out\) set\(false\)/.test(lights), 'Escape does not put the lights back on');
  assert.ok(/const ease = on \? 0\.22 : 1/.test(lights) && /const f = on \? flicker\(t\) : 1/.test(lights), 'the light trails or flickers with motion off');
});

test('the storm flashes gently: rarely, briefly, and never with motion off', () => {
  assert.ok(/if \(moving && state\.rain > 0\.75\)/.test(night), 'lightning without motion');
  assert.ok(/nextBolt = now \+ 7000 \+ Math\.random\(\) \* 9000/.test(night), 'lightning more often than every seven seconds');
  assert.ok(/\? 0\.2 : 0\.12\) \* state\.rain/.test(night), 'the flash is too bright');
});

test('things in the sky are only touched where the page has nothing of its own', () => {
  assert.ok(/const OWN = 'a, button, input, textarea, select, summary, label, video, dialog, \.top, \.rail/.test(night));
  assert.ok(/if \(target\?\.closest\?\.\(OWN\)\) return '';/.test(night), 'a press on a link also pokes the sky');
});
