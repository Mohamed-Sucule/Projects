/* tests/close.test.mjs — the close-ups on the case studies.

   Each case study has a chapter called Up close: two parts of the real thing,
   larger than the recording shows them, each with numbered pins on the picture
   and a numbered note for each pin beside it. assets/media/closeups.mjs takes
   the pictures and writes down where each pin goes, in assets/close/pins.json;
   these tests hold the pages to that, so a picture taken again cannot leave its
   pins pointing at where things used to be. */

import { readFileSync, existsSync, statSync } from 'node:fs';
import { test, assert } from './harness.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const size = (f) => statSync(new URL(`../${f}`, import.meta.url)).size;
const PINS = JSON.parse(read('assets/close/pins.json'));
const CASES = ['flurdle', 'your-place', 'covers', 'ember', 'tally'];

/* Each close-up on a page: its picture, its pins and its notes. */
function closeups(id) {
  const html = read(`work/${id}/index.html`);
  const chapter = html.match(/<section class="chapter" aria-labelledby="c-close">([\s\S]*?)<\/section>/);
  if (!chapter) return null;
  return [...chapter[1].matchAll(/<figure class="close[^"]*">([\s\S]*?)<\/figure>/g)].map(([, fig]) => {
    const img = fig.match(/<img src="\.\.\/\.\.\/assets\/close\/([a-z-]+)\.webp" srcset="([^"]+)"[^>]*width="(\d+)" height="(\d+)" alt="([^"]*)"/);
    return {
      name: img?.[1], srcset: img?.[2], width: Number(img?.[3]), height: Number(img?.[4]), alt: img?.[5] ?? '',
      pins: [...fig.matchAll(/<span class="pin" style="--x: ([\d.]+)%; --y: ([\d.]+)%" aria-hidden="true">(\d+)<\/span>/g)].map(([, x, y, n]) => [Number(x), Number(y), Number(n)]),
      allPins: (fig.match(/class="pin"/g) || []).length,
      notes: [...fig.matchAll(/<li><strong>([^<]+)<\/strong> ([^<]+)<\/li>/g)].map(([, head, says]) => ({ head, says })),
      allNotes: (fig.match(/<li>/g) || []).length,
      label: fig.match(/<figcaption>\s*<p class="label">([^<]+)/)?.[1],
    };
  });
}

test('every case study has an Up close chapter of two close-ups', () => {
  for (const id of CASES) {
    const figs = closeups(id);
    assert.ok(figs, `work/${id} has no Up close chapter`);
    assert.equal(figs.length, 2, `work/${id} has ${figs.length} close-ups`);
    for (const f of figs) {
      assert.ok(f.name, `work/${id}: a close-up's picture is not one of assets/close/`);
      assert.ok(f.label, `work/${id}: ${f.name} does not say what it is`);
    }
  }
});

test('each pin has its note, in order, and every note has its pin', () => {
  for (const id of CASES) {
    for (const f of closeups(id)) {
      assert.equal(f.pins.length, f.allPins, `work/${id}: a pin on ${f.name} is not hidden from screen readers, or is written differently`);
      assert.equal(f.notes.length, f.allNotes, `work/${id}: a note on ${f.name} has no heading`);
      assert.ok(f.notes.length >= 3, `work/${id}: ${f.name} has ${f.notes.length} notes`);
      assert.equal(f.pins.length, f.notes.length, `work/${id}: ${f.name} has ${f.pins.length} pins for ${f.notes.length} notes`);
      f.pins.forEach(([, , n], i) => assert.equal(n, i + 1, `work/${id}: ${f.name}'s pins are not numbered in order`));
    }
  }
});

test('the pins are where the pictures were taken to put them, and on the pictures', () => {
  for (const id of CASES) {
    for (const f of closeups(id)) {
      const taken = PINS[f.name];
      assert.ok(taken, `assets/close/pins.json knows nothing of ${f.name}: run assets/media/closeups.mjs`);
      assert.equal(f.width, taken.width, `work/${id}: ${f.name} is ${taken.width} wide, not ${f.width}`);
      assert.equal(f.height, taken.height, `work/${id}: ${f.name} is ${taken.height} tall, not ${f.height}`);
      assert.equal(taken.pins.length, f.pins.length, `work/${id}: ${f.name} was taken with ${taken.pins.length} pins`);
      f.pins.forEach(([x, y], i) => {
        assert.ok(Math.abs(x - taken.pins[i][0]) < 0.15 && Math.abs(y - taken.pins[i][1]) < 0.15,
          `work/${id}: pin ${i + 1} on ${f.name} is at ${x}%, ${y}%, but was placed at ${taken.pins[i].join('%, ')}%`);
        assert.ok(x > 1.5 && x < 98.5 && y > 1.5 && y < 98.5, `work/${id}: pin ${i + 1} on ${f.name} is off the edge of the picture`);
      });
    }
  }
});

test('each close-up is described, offered at two sizes, and light', () => {
  for (const id of CASES) {
    for (const f of closeups(id)) {
      assert.ok(f.alt.length > 60, `work/${id}: ${f.name} is not described`);
      const full = `assets/close/${f.name}.webp`, half = `assets/close/${f.name}-half.webp`;
      assert.ok(existsSync(new URL(`../${full}`, import.meta.url)) && existsSync(new URL(`../${half}`, import.meta.url)), `${f.name} is missing a size`);
      assert.ok(f.srcset.includes(`${f.name}-half.webp ${Math.round(f.width / 2)}w`) && f.srcset.includes(`${f.name}.webp ${f.width}w`), `work/${id}: ${f.name}'s srcset does not name both sizes`);
      assert.ok(size(half) < size(full), `${half} is no lighter than the full size`);
      assert.ok(size(full) < 250_000, `${full} is ${Math.round(size(full) / 1000)} kB`);
    }
  }
});

test('a wide close-up pans on a phone, and the keyboard can reach it only while it does', () => {
  const css = read('assets/site.css');
  const js = read('assets/site.js');
  for (const id of CASES) {
    const html = read(`work/${id}/index.html`);
    for (const m of html.matchAll(/<figure class="close wide">([\s\S]*?)<\/figure>/g)) {
      assert.ok(/^\s*<div class="pan"><div class="pic">/.test(m[1]), `work/${id}: a wide close-up does not pan on a phone`);
      assert.ok(/<span class="swipe">/.test(m[1]), `work/${id}: a wide close-up does not say it can be scrolled across`);
    }
  }
  assert.ok(/\.close\.wide \.pan \{ overflow-x: auto;/.test(css), 'a wide close-up no longer scrolls on a phone');
  assert.ok(/scrollWidth > pan\.clientWidth \+ 1\) pan\.tabIndex = 0;\s*else pan\.removeAttribute\('tabindex'\)/.test(js), 'a panning close-up cannot be reached from the keyboard, or always can');
});

test('every picture taken has a page to be on', () => {
  const shown = new Set(CASES.flatMap((id) => closeups(id).map((f) => f.name)));
  for (const name of Object.keys(PINS)) assert.ok(shown.has(name), `${name} was taken but is not on any case study`);
});
