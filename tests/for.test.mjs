/* tests/for.test.mjs — links that say who they are for (?for=ai).

   A link sent with an application can name its reader, and the front page's
   short way round then names the work that reader should see first. Those
   links are sent out by hand and kept in inboxes, so every one has to keep
   working: each reader's picks must be on the page or on the site, an unknown
   reader must leave the page as it is, and nothing in the address may reach
   the page as anything but a choice between the readers written here. */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.mjs';
import { READERS, reader, parts, tailor } from '../assets/for.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const home = readFileSync(join(root, 'index.html'), 'utf8');
const scenes = new Set([...home.matchAll(/<section id="([a-z-]+)" class="scene/g)].map((m) => m[1]));

test('every reader is sent to work that is on the page or on the site', () => {
  assert.deep(Object.keys(READERS).sort(), ['ai', 'design', 'frontend', 'games']);
  for (const [key, { picks }] of Object.entries(READERS)) {
    assert.equal(picks.length, 2, `${key} names ${picks.length} pieces`);
    for (const { href } of picks) {
      if (href.startsWith('#')) assert.ok(scenes.has(href.slice(1)), `${key} goes to ${href}, which is not a scene on the front page`);
      else assert.ok(existsSync(join(root, href, 'index.html')), `${key} goes to ${href}, which is not on the site`);
    }
    assert.ok(picks[0].href.startsWith('#'), `${key} should start with a case study on the page`);
  }
});

test('the address names a reader only from the list', () => {
  assert.equal(reader('?for=ai'), 'ai');
  assert.equal(reader('?for=Frontend'), 'frontend');
  assert.equal(reader('?utm_source=x&for=games%20'), 'games');
  for (const search of ['', '?', '?for=', '?for=nobody', '?for=__proto__', '?for=constructor', '?for=<b>hi</b>', '?ai']) {
    assert.equal(reader(search), null, `${search} should name nobody`);
  }
});

test('each reader gets one plain sentence with two links', () => {
  for (const key of Object.keys(READERS)) {
    const p = parts(key);
    const links = p.filter((x) => typeof x !== 'string');
    assert.equal(links.length, 2, `${key}: ${links.length} links`);
    const text = p.map((x) => (typeof x === 'string' ? x : x.text)).join('');
    assert.ok(text.startsWith(READERS[key].asks + ' Start with '), text);
    assert.ok(/[^.]\.$/.test(text), `${key} does not end in one full stop: ${text}`);
    assert.ok(!/\s{2}|\s[,.]/.test(text), `${key} has stray spaces: ${text}`);
  }
});

/* The least of a document that tailor() needs. */
function page() {
  const short = { children: ['Two minutes? …'], dataset: {}, replaceChildren(...c) { this.children = c; } };
  return {
    short,
    querySelector: (sel) => (sel === '.hero .short' ? short : null),
    createTextNode: (text) => ({ text }),
    createElement: () => ({}),
  };
}

test('the page is rewritten for a reader it knows, and left alone otherwise', () => {
  const doc = page();
  assert.equal(tailor(doc, '?for=ai'), 'ai');
  assert.equal(doc.short.dataset.for, 'ai');
  const said = doc.short.children.map((c) => c.text ?? c.textContent).join('');
  assert.equal(said, 'Here for AI? Start with Tally, where the model reads and code decides, then how I build with AI.');
  assert.deep(doc.short.children.filter((c) => 'href' in c).map((c) => c.href), ['#tally', 'writing/how-i-build-with-ai/']);
  for (const search of ['', '?for=nobody']) {
    const untouched = page();
    assert.equal(tailor(untouched, search), null);
    assert.deep(untouched.short.children, ['Two minutes? …']);
  }
});

test('the front page asks for it', () => {
  const night = readFileSync(join(root, 'assets/night.js'), 'utf8');
  assert.ok(night.includes("import { tailor } from './for.js';"), 'night.js does not import tailor');
  assert.ok(night.includes('tailor(document, location.search)'), 'night.js does not call tailor');
  assert.ok(home.includes('<p class="short">'), 'the short way round is gone from the first screen');
});
