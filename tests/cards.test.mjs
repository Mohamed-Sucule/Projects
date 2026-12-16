/* tests/cards.test.mjs — the picture each page shows when its link is shared.

   Every page a link is likely to point at has a card of its own in
   assets/cards/ (built by assets/cards/build.mjs): checked here are that
   each card exists at the size the networks ask for, and that the page's
   tags point at it, with its size, a description of it, and the large
   picture on X as well. */

import { readFileSync, existsSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { CARDS } from '../assets/cards/build.mjs';

const SITE = 'https://mohamed-sucule.github.io/Projects/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
/** Width and height from a PNG's header. */
const size = (f) => { const b = readFileSync(new URL(`../${f}`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('every card is a 1200 × 630 PNG', () => {
  for (const c of CARDS) {
    const f = `assets/cards/${c.id}.png`;
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `${f} is missing: run node assets/cards/build.mjs ${c.id}`);
    assert.deep(size(f), [1200, 630], `${f} is the wrong size`);
  }
});

test('every case study, the lab, the CV and every write-up shares its own card, not the front page’s', () => {
  const pages = CARDS.map((c) => c.page);
  for (const slug of ['flurdle', 'your-place', 'covers', 'ember', 'tally']) assert.ok(pages.includes(`work/${slug}/`), `${slug} has no card`);
  for (const p of ['lab/', 'cv/']) assert.ok(pages.includes(p), `${p} has no card`);
  for (const c of CARDS) {
    const html = read(`${c.page}index.html`);
    const img = `${SITE}assets/cards/${c.id}.png`;
    assert.ok(html.includes(`<meta property="og:image" content="${img}" />`), `${c.page} does not share its card`);
    assert.ok(html.includes(`<meta name="twitter:image" content="${img}" />`), `${c.page} shows no card on X`);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'), `${c.page} shows a small card on X`);
    assert.ok(/<meta property="og:image:width" content="1200" \/>\n<meta property="og:image:height" content="630" \/>/.test(html), `${c.page} does not give its card's size`);
    assert.ok(/<meta property="og:image:alt" content="[^"]{20,}" \/>/.test(html), `${c.page} does not describe its card`);
  }
});

test('the CV is titled what the site and the CV call the role', () => {
  const cv = read('cv/index.html');
  assert.ok(!/Frontend Engineer/.test(cv.match(/<head>[\s\S]*?<\/head>/)[0]), 'the CV’s title still says Frontend Engineer');
  assert.ok(/<title>CV — Mohamed Sucule, Design Engineer<\/title>/.test(cv), 'the CV’s title is not Design Engineer');
});
