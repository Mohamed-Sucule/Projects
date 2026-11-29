/* tests/margin.test.mjs — the notes in the margin of the front page, and what
   is no longer in its sky.

   The notes are a designer's pencil: a few, pointing at real things, and only
   decoration, hidden from assistive technology and never in the way of a
   click. The sky has no sun to pull and no pictures drawn in its stars: both
   were taken out, and this keeps them out. */

import { readFileSync, existsSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { sunTop } from '../assets/clouds.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('assets/night.css');
const night = read('assets/night.js');
const home = read('index.html');
const rule = (sel) => { const i = css.indexOf(sel); assert.ok(i >= 0, `no rule for ${sel}`); return css.slice(i, css.indexOf('}', i)); };

test('there is no sun to pull, and no pictures in the stars', () => {
  assert.equal(sunTop(0), 100, 'the clouds have lost track of where a set sun would be');
  assert.ok(!/sun-grip|pullTo/.test(night + css), 'the page still hands out the sun');
  assert.ok(!home.includes('pull me down'), 'the page still offers the sun');
  assert.ok(!/startConstellations|sky-chart/.test(night + css), 'the stars still draw pictures between the projects');
  assert.ok(!existsSync(new URL('../assets/whimsy.js', import.meta.url)), 'the constellations’ module is back');
});

test('the notes in the margin are a few, and only decoration', () => {
  const notes = [...home.matchAll(/<(p|span) class="scribble[^"]*"([^>]*)>/g)];
  assert.ok(notes.length >= 4 && notes.length <= 8, `${notes.length} notes: charming, or busy?`);
  for (const m of notes) assert.ok(m[2].includes('aria-hidden="true"'), 'a note is read aloud');
  assert.ok(rule('.scribble {').includes('pointer-events: none'), 'a note can take a click');
  /* Telling someone with a touch screen to move their mouse is not whimsy. */
  assert.ok(/@media \(hover: none\), \(pointer: coarse\) \{ \.scribble\.in-frame \{ display: none; \} \}/.test(css), 'the mouse note shows on touch screens');
  assert.ok(home.includes('scribble in-frame') && home.includes('move your mouse'), 'the mouse note is not the in-frame one');
  /* A figure's caption stays its first or last child. */
  for (const fig of home.match(/<figure class="frame[\s\S]*?<\/figure>/g)) {
    const kids = fig.replace(/^<figure[^>]*>/, '').replace(/<\/figure>$/, '').trim();
    if (kids.includes('<figcaption')) assert.ok(kids.endsWith('</figcaption>') || kids.startsWith('<figcaption'), 'a note pushed a caption into the middle of its figure');
  }
});
