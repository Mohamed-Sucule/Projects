#!/usr/bin/env node
/* assets/media/closeups.mjs — the close-ups on the case studies: one part of the real thing,
   larger than the recording shows it, with numbered pins for the notes beside it.

     node assets/media/closeups.mjs                       Covers, Front Desk and Tally, from here
     node assets/media/closeups.mjs tally                 just the close-ups whose names start so
     node assets/media/closeups.mjs flurdle               today's fire on flurdle.com
     node assets/media/closeups.mjs ember                 Ember, playing itself
     YOUR_PLACE=http://127.0.0.1:4173/ node assets/media/closeups.mjs your-place
                                                          Your Place, from its production build
                                                          (npm run build -w your-place &&
                                                           npm run preview -w your-place)

   Each close-up is one region of a page at a desktop size, shot with enough device pixels to be
   sharp at the width the case study shows it. It is saved as assets/close/<name>.webp, with a copy
   at half the width (<name>-half.webp) for screens that need fewer, and the place of each pin, as
   a percentage of the picture's width and height, goes into assets/close/pins.json, which
   tests/close.test.mjs holds the case studies to. Where a pin points at something on the page,
   it is found by what it points at, so it follows the page if the page moves. A canvas has
   nothing to find, so Flurdle's and Ember's pins are placed by hand in pins.json and kept when
   the pictures are taken again: Flurdle's fire is a new one every day, so a new day's pictures
   need their pins placed again. Your Place is shot from its print file, the PNG its Download
   button makes, not from the screen. Development tools only; the output is committed. */

import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync } from 'node:zlib';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(root, 'assets', 'close');
const only = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

/* Where things are on the page, in CSS pixels. */
async function box(locator) {
  await locator.waitFor({ timeout: 30000 });
  const b = await locator.boundingBox();
  if (!b) throw new Error(`not on the page: ${locator}`);
  return b;
}
/** A point on a box: ax and ay are fractions of its width and height, dx and dy are pixels. */
const at = (b, ax, ay, dx = 0, dy = 0) => ({ x: b.x + b.width * ax + dx, y: b.y + b.height * ay + dy });
/** Just after the last letter of an element's text, on its last line. */
async function after(locator, dx = 18) {
  await locator.waitFor({ timeout: 30000 });
  return locator.evaluate((el, dx) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const lines = [...r.getClientRects()].filter((q) => q.width > 0);
    const q = lines[lines.length - 1];
    return { x: q.right + dx, y: q.top + q.height / 2 };
  }, dx);
}
/** A box with room around it. */
const around = (b, top, right, bottom, left) => ({ x: b.x - left, y: b.y - top, width: b.width + left + right, height: b.height + top + bottom });
/** The smallest box holding them all. */
function union(...bs) {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, width: Math.max(...bs.map((b) => b.x + b.width)) - x, height: Math.max(...bs.map((b) => b.y + b.height)) - y };
}

/* Ember plays itself: the autopilot its own tests use, with the player unhurt. */
const autopilot = (p) => p.evaluate(async () => {
  const { autopilot } = await import('./engine.js');
  window.__ember.begin(null);
  const g = window.__ember.game;
  g.cheat.invulnerable = true;
  const mem = {};
  const step = g.step.bind(g);
  g.step = (dt) => step(dt, autopilot(g, mem));
});

/* Flurdle: past the drill and the welcome, then the solver's best line, replayed on today's map. */
async function bestLine(p) {
  await p.getByText('Skip it').click({ timeout: 15000 });
  await p.click('[data-testid=stand-down]', { timeout: 15000 });
  await p.getByRole('button', { name: /^stand down$/i }).last().click();
  await p.getByRole('button', { name: 'Hide this bar' }).click({ timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Watch the best line' }).click();
}
/* The part of the map the fire is fought over: the same on both of Flurdle's pictures. */
const MAP = { x: 170, y: 330, width: 600, height: 440 };

const ZURICH = '?lat=47.37445&lon=8.54104&z=13.2&t=Z%C3%BCrich&s=Switzerland&size=a3';

/* Each close-up: its name, where it opens, the window it is seen in, how many device pixels to each
   CSS pixel, what to do first, the region to keep, and its pins ('by hand' for a canvas). */
const SHOTS = [
  { name: 'flurdle-turn', url: 'https://flurdle.com/', size: [1280, 800], scale: 2.8, dark: true,
    setup: async (p) => { await bestLine(p); await p.getByText(/cut 3 of/i).first().waitFor({ timeout: 30000 }); await p.waitForTimeout(700); },
    clip: async () => MAP, pins: 'by hand' },
  { name: 'flurdle-out', url: 'https://flurdle.com/', size: [1280, 800], scale: 2.8, dark: true,
    setup: async (p) => { await bestLine(p); await p.getByText(/best line saves \d+ acres/i).first().waitFor({ timeout: 60000 }); await p.waitForTimeout(2200); },
    clip: async () => MAP, pins: 'by hand' },

  { name: 'covers-clash', href: 'apps/covers/index.html', size: [1280, 800], scale: 2.7, dark: true,
    setup: async (p) => { await p.click('#alert'); await p.locator('#modal h2').waitFor(); await p.waitForTimeout(900); },
    clip: async (p) => around(await box(p.locator('#modal')), 22, 22, 22, 60),
    pins: async (p) => {
      const left = (await box(p.locator('#modal'))).x - 30;
      return [
        { x: left, y: at(await box(p.locator('#modal h2')), 0, 0.5).y },
        { x: left, y: at(await box(p.locator('#modal .pad p').first()), 0, 0.5).y },
        { x: left, y: at(await box(p.getByText('Nothing free at that time')), 0, 0.5).y },
      ];
    } },
  { name: 'frontdesk-call', href: 'apps/frontdesk/index.html', size: [1100, 800], scale: 2,
    setup: async (p) => {
      await p.check('#fast');
      await p.click('#playBtn');
      /* the call to its end, then the caller's name at the top of the transcript, and what was
         understood level with it */
      await p.locator('#transcript .turn.desk').filter({ hasText: 'all booked' }).waitFor({ timeout: 40000 });
      await p.waitForTimeout(4000);
      await p.evaluate(() => {
        const talk = document.querySelector('#transcript');
        const name = talk.querySelector('mark.name').closest('li');
        talk.scrollTop += name.getBoundingClientRect().top - talk.getBoundingClientRect().top - 4;
        const rail = document.querySelector('.rail');
        rail.scrollTop += document.querySelector('#s2').getBoundingClientRect().top - talk.getBoundingClientRect().top - 12;
      });
      await p.waitForTimeout(400);
    },
    clip: async (p) => {
      const talk = await box(p.locator('#transcript'));
      const slots = await box(p.locator('#slots'));
      const back = await box(p.locator('#transcript .turn').filter({ hasText: 'Shall I book that in?' }));
      const x = talk.x - 6, y = talk.y - 6;
      return { x, y, width: slots.x + slots.width + 16 - x, height: Math.max(back.y + back.height, slots.y + slots.height) + 18 - y };
    },
    pins: async (p) => [
      await after(p.locator('#transcript mark.name'), 22),
      await after(p.locator('#transcript mark.phone'), 22),
      at(await box(p.locator('#slots')), 0, 0, -26, 10),
      await after(p.locator('#transcript .turn').filter({ hasText: 'Shall I book that in?' }).locator('.words'), 20),
    ] },

  { name: 'tally-audit', href: 'apps/tally/index.html', size: [900, 760], scale: 2, dark: true,
    setup: async (p) => { await p.locator('.verdict .sum.drawn, .verdict .sum.still').waitFor({ timeout: 15000 }); await p.waitForTimeout(1200); },
    clip: async (p) => around(union(await box(p.locator('#audit-eyebrow')), await box(p.locator('.verdict .ring')), await box(p.locator('.tallies'))), 22, 14, 14, 14),
    pins: async (p) => [
      at(await box(p.locator('.verdict .sum')), 1, 0.12, 6, 0),
      await after(p.locator('#audit-eyebrow'), 22),
      await after(p.locator('.verdict-line'), 22),
      await after(p.locator('.tallies > div').last().locator('b'), 22),
    ] },
  { name: 'tally-finding', href: 'apps/tally/index.html', size: [1280, 800], scale: 3, dark: true,
    setup: async (p) => { await p.locator('button.inv', { hasText: 'SC-6008' }).click(); await p.locator('#drawer .by-code').waitFor(); await p.waitForTimeout(800); },
    clip: async (p) => {
      const drawer = await box(p.locator('#drawer'));
      const end = await box(p.locator('#drawer .by-code'));
      return { x: drawer.x, y: drawer.y, width: drawer.width, height: end.y + end.height + 26 - drawer.y };
    },
    pins: async (p) => [
      await after(p.locator('#drawer .eyebrow'), 22),
      await after(p.locator('#drawer .case-detail'), 22),
      at(await box(p.locator('#drawer blockquote.clause').first()), 1, 0, -18, 0),
      await after(p.locator('#drawer .by-code'), 22),
    ] },

  { name: 'your-place-panel', app: 'your-place', href: `${ZURICH}&style=noir`, size: [1440, 900], scale: 3, dark: true,
    clip: async (p) => {
      const styles = await box(p.getByRole('radiogroup', { name: 'Style' }));
      const links = await box(p.getByRole('button', { name: /Copy link/ }));
      return around(union(styles, links), 56, 14, 14, 14);
    },
    pins: async (p) => {
      const thumbs = await box(p.getByRole('radiogroup', { name: 'Style' }));
      return [
        at(thumbs, 0, 0.62, 2, 0),
        at(await box(p.locator('label.style[data-active="true"]')), 1, 0, -4, 4),
        at(await box(p.locator('.size-note')), 0, 0.5, -2, 0),
        at(await box(p.getByRole('button', { name: /Copy link/ })), 1, 0, -6, 2),
      ];
    } },
  /* the foot of the print file itself: the PNG the Download button makes, cut down to its words */
  { name: 'your-place-foot', app: 'your-place', href: `${ZURICH}&style=noir`, size: [1440, 900], scale: 1, dark: true,
    print: { x: 0.1, y: 0.655, width: 0.9, height: 0.345, out: 1760 }, pins: 'by hand' },

  { name: 'ember-room', href: 'play/ember/index.html', size: [1280, 800], scale: 2,
    setup: async (p) => { await autopilot(p); await p.waitForTimeout(9000); },
    clip: async () => ({ x: 300, y: 40, width: 720, height: 480 }), pins: 'by hand' },
  { name: 'ember-warden', href: 'play/ember/index.html', size: [1280, 800], scale: 2,
    setup: async (p) => {
      await autopilot(p);
      await p.waitForFunction(() => window.__ember.game?.boss && window.__ember.game.mode === 'play', null, { timeout: 240000, polling: 500 });
      await p.waitForTimeout(5000);
    },
    clip: async () => ({ x: 280, y: 100, width: 720, height: 480 }), pins: 'by hand' },
];

/* Your Place's map, from the Zürich tiles its tests use, so no map service is called. */
let tiles;
async function serveTiles(ctx) {
  tiles ??= new DatabaseSync(join(root, 'your-place/.cache/zurich.mbtiles'), { readOnly: true });
  const cors = { 'access-control-allow-origin': '*' };
  await ctx.route('https://tiles.openfreemap.org/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/planet') return route.fulfill({ json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/fixture/{z}/{x}/{y}.pbf'], maxzoom: 14 }, headers: cors });
    const m = /\/fixture\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(url.pathname);
    if (!m) return route.fulfill({ status: 404 });
    const [z, x, y] = m.slice(1).map(Number);
    const row = tiles.prepare('SELECT tile_data FROM tiles WHERE zoom_level = ? AND tile_column = ? AND tile_row = ?').get(z, x, 2 ** z - 1 - y);
    return route.fulfill(row ? { body: gunzipSync(row.tile_data), contentType: 'application/x-protobuf', headers: cors } : { status: 204, headers: cors });
  });
}

/* A PNG, cut to a region (fractions of it) and encoded as WebP at a width and at half of it, in
   the page, which already knows WebP. */
const encode = (page, png, cut, width) => page.evaluate(async ({ b64, cut, width }) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const sx = img.naturalWidth * cut.x, sy = img.naturalHeight * cut.y;
  const sw = img.naturalWidth * cut.width, sh = img.naturalHeight * cut.height;
  const at = (w) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(w * sh / sw);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return { data: c.toDataURL('image/webp', 0.84).split(',')[1], width: c.width, height: c.height };
  };
  return { full: at(width), half: at(Math.round(width / 2)) };
}, { b64: png.toString('base64'), cut, width });

const percent = (v) => Math.round(v * 1000) / 10;
const pinsFile = join(out, 'pins.json');
const pins = JSON.parse(await readFile(pinsFile, 'utf8').catch(() => '{}'));
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
for (const shot of SHOTS) {
  if (only.length ? !only.some((o) => shot.name.startsWith(o)) : shot.app || shot.url || shot.name.startsWith('ember')) continue;
  if (shot.app === 'your-place' && !process.env.YOUR_PLACE) { console.log(`${shot.name}: skipped, needs YOUR_PLACE=<preview url>`); continue; }
  const [w, h] = shot.size;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shot.scale, locale: 'en-GB', timezoneId: 'Europe/London',
    colorScheme: shot.dark ? 'dark' : 'light', acceptDownloads: true });
  if (shot.app === 'your-place') await serveTiles(ctx);
  const page = await ctx.newPage();
  const href = shot.url ?? (shot.app === 'your-place' ? new URL(shot.href, process.env.YOUR_PLACE).href : `${base}/${shot.href}`);
  await page.goto(href, { waitUntil: 'load', timeout: 60000 });
  await page.addStyleTag({ content: '[data-navigator] { display: none !important; }' });
  if (shot.app === 'your-place') await page.locator('[data-testid="poster"][data-ready="true"]').waitFor({ timeout: 60000 });
  else await page.waitForTimeout(2000);
  await shot.setup?.(page);

  let png, cut, width, clip;
  if (shot.print) {
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 180000 }), page.getByRole('button', { name: /^Download$/ }).click()]);
    png = await readFile(await download.path());
    cut = shot.print; width = shot.print.out;
  } else {
    const c = await shot.clip(page);
    clip = { x: Math.round(c.x), y: Math.round(c.y), width: Math.round(c.width), height: Math.round(c.height) };
    png = await page.screenshot({ type: 'png', clip });
    cut = { x: 0, y: 0, width: 1, height: 1 };
    width = Math.round(clip.width * shot.scale);
  }
  const { full, half } = await encode(page, png, cut, width);
  await writeFile(join(out, `${shot.name}.webp`), Buffer.from(full.data, 'base64'));
  await writeFile(join(out, `${shot.name}-half.webp`), Buffer.from(half.data, 'base64'));

  const placed = shot.pins === 'by hand'
    ? pins[shot.name]?.pins ?? []
    : (await shot.pins(page)).map((pt) => [percent((pt.x - clip.x) / clip.width), percent((pt.y - clip.y) / clip.height)]);
  const astray = placed.filter(([x, y]) => x < 2 || x > 98 || y < 2 || y > 98);
  if (astray.length) console.warn(`${shot.name}: pins at the edge or off the picture: ${JSON.stringify(astray)}`);
  pins[shot.name] = { width: full.width, height: full.height, pins: placed };
  console.log(`${shot.name}: ${full.width} x ${full.height}, pins ${JSON.stringify(placed)}`);
  await ctx.close();
}
await browser.close();
server.close();
await writeFile(pinsFile, `${JSON.stringify(pins, null, 2)}\n`);
