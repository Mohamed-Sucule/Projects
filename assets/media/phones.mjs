#!/usr/bin/env node
/* assets/media/phones.mjs — the phone screenshots on the case studies and the front page.

     node assets/media/phones.mjs                          Covers, Front Desk, Ember and Tally
     node assets/media/phones.mjs ember                    just the shots whose names start so
     YOUR_PLACE=http://127.0.0.1:4173/ node assets/media/phones.mjs your-place
                                                           Your Place, from its production build
                                                           (npm run build -w your-place &&
                                                            npm run preview -w your-place)

   Each screen is opened on a 390 x 844 phone at 2x, put into the state worth showing, and saved
   as <name>.webp at 520 x 1125, the size of Flurdle's. Your Place draws real OpenStreetMap tiles
   of Zürich from the copy its tests use (npm run fixtures -w your-place), so no map service is
   called. Tally is shot from its static copy in apps/tally/, in its dark scheme, as its scene is
   at two in the morning. The site's navigator is hidden, so the picture is only the project. Development tools
   only; the output is committed. */

import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync } from 'node:zlib';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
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

const ZURICH = '?lat=47.37445&lon=8.54104&z=13.2&t=Z%C3%BCrich&s=Switzerland&size=a3';

/* Each shot: its name, where it opens, and what to do before the picture is taken. */
const SHOTS = [
  { name: 'covers-service', href: 'apps/covers/index.html' },
  /* one click event only: a tap's pointer events would select the party and then let it go */
  { name: 'covers-party', href: 'apps/covers/index.html', setup: async (p) => {
    await p.locator('#rail >> text=Zieliński').dispatchEvent('click');
    await p.waitForTimeout(600);
  } },
  { name: 'covers-clash', href: 'apps/covers/index.html', setup: async (p) => {
    await p.click('#alert');
    await p.waitForTimeout(900);
  } },
  { name: 'frontdesk-call', href: 'apps/frontdesk/index.html', setup: async (p) => {
    await p.check('#fast');
    await p.click('#playBtn');
    await p.waitForTimeout(9000);
  } },
  { name: 'ember-title', href: 'play/ember/index.html' },
  { name: 'ember-first-room', href: 'play/ember/index.html', setup: async (p) => {
    await autopilot(p);
    await p.waitForTimeout(9000);
  } },
  { name: 'ember-warden', href: 'play/ember/index.html', setup: async (p) => {
    await autopilot(p);
    await p.waitForFunction(() => window.__ember.game?.boss && window.__ember.game.mode === 'play', null, { timeout: 240000, polling: 500 });
    await p.waitForTimeout(5000);
  } },
  { name: 'your-place-poster', app: 'your-place', href: `${ZURICH}&style=noir` },
  { name: 'your-place-styles', app: 'your-place', href: `${ZURICH}&style=golden-hour`, setup: async (p) => {
    await p.getByRole('heading', { name: /Style/ }).evaluate((h) => h.scrollIntoView({ block: 'start' }));
    await p.evaluate(() => window.scrollBy(0, -12));
    await p.waitForTimeout(2500);
  } },
  { name: 'your-place-checkout', app: 'your-place', href: `${ZURICH}&style=paper`, setup: async (p) => {
    await p.getByRole('button', { name: /^Order this print/ }).click();
    await p.getByRole('dialog', { name: 'Checkout' }).waitFor({ timeout: 60000 });
    await p.waitForTimeout(600);
  } },
  { name: 'your-place-posted', app: 'your-place', href: `${ZURICH}&style=paper`, setup: async (p) => {
    await p.getByRole('button', { name: /^Order this print/ }).click();
    const checkout = p.getByRole('dialog', { name: 'Checkout' });
    await checkout.waitFor({ timeout: 60000 });
    await checkout.getByRole('button', { name: /^Pay/ }).click();
    await p.getByText(/tracking number/).waitFor({ timeout: 30000 });
    await p.waitForTimeout(400);
  } },
  /* Tally: the audit circled, a charge opened to its clause, the hidden instruction it caught,
     a letter approved, and the evals. */
  { name: 'tally-audit', href: 'apps/tally/index.html', dark: true, setup: async (p) => { await p.waitForTimeout(900); } },
  { name: 'tally-finding', href: 'apps/tally/index.html', dark: true, setup: async (p) => {
    await p.locator('button.inv', { hasText: 'SC-6008' }).click();
    await p.waitForTimeout(800);
  } },
  { name: 'tally-hidden', href: 'apps/tally/index.html#docs', dark: true, setup: async (p) => {
    await p.locator('.doc.flagged').click();
    await p.locator('.passage.flagged').waitFor();
    /* the caught passage whole, at the foot of the screen, with as much as fits above it */
    await p.evaluate(() => {
      const body = document.querySelector('#drawer-body');
      const passage = body.querySelector('.passage.flagged');
      body.scrollTop = passage.offsetTop + passage.offsetHeight - body.clientHeight + 24;
    });
    await p.waitForTimeout(700);
  } },
  { name: 'tally-letter', href: 'apps/tally/index.html', dark: true, setup: async (p) => {
    await p.selectOption('select', 'brightwater');
    await p.evaluate(() => scrollTo(0, document.querySelector('#letters').getBoundingClientRect().top + scrollY - 104));
    await p.locator('.letter .btn.primary').first().click();
    await p.waitForTimeout(900);
  } },
  { name: 'tally-evals', href: 'apps/tally/index.html#evals', dark: true },
];

/* Your Place's map, from the Zürich tiles its tests use. */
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

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
for (const shot of SHOTS) {
  if (only.length && !only.some((o) => shot.name.startsWith(o))) continue;
  if (shot.app === 'your-place' && !process.env.YOUR_PLACE) { console.log(`${shot.name}: skipped, needs YOUR_PLACE=<preview url>`); continue; }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-GB', timezoneId: 'Europe/London', colorScheme: shot.dark ? 'dark' : 'light' });
  if (shot.app === 'your-place') await serveTiles(ctx);
  const page = await ctx.newPage();
  await page.goto(shot.app === 'your-place' ? new URL(shot.href, process.env.YOUR_PLACE).href : `${base}/${shot.href}`, { waitUntil: 'load' });
  await page.addStyleTag({ content: '[data-navigator] { display: none !important; }' });
  if (shot.app === 'your-place') await page.locator('[data-testid="poster"][data-ready="true"]').waitFor({ timeout: 60000 });
  else await page.waitForTimeout(2000);
  await shot.setup?.(page);
  const png = await page.screenshot({ type: 'png' });
  /* encode in the page, which already knows WebP */
  const webp = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 520; c.height = 1125;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.86).split(',')[1];
  }, png.toString('base64'));
  await writeFile(join(here, `${shot.name}.webp`), Buffer.from(webp, 'base64'));
  console.log(shot.name);
  await ctx.close();
}
await browser.close();
server.close();
