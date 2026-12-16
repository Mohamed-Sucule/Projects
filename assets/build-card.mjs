#!/usr/bin/env node
/* assets/build-card.mjs — photographs the front page's first screen for the
   picture a shared link shows: assets/og-card.png, 1200 × 630.

     node assets/build-card.mjs

   It is the page itself, served from this folder, with the clouds painted, the
   moon up and the owl on its hour; only the bars, the notes in the margin and
   the buttons are left out, because a picture cannot be clicked. The clouds are
   drawn on the graphics card, so this runs Chromium with a software one and
   lets the page use it (the page itself refuses software rendering, rightly). */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = fileURLToPath(new URL('./og-card.png', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, path.endsWith('/') ? `${path}index.html` : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await tab.addInitScript(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) { return get.call(this, type, o && o.failIfMajorPerformanceCaveat ? { ...o, failIfMajorPerformanceCaveat: false } : o); };
  /* The page also asks the card its name, and gives way to software by name: here it is told a card's. */
  const param = WebGLRenderingContext.prototype.getParameter;
  WebGLRenderingContext.prototype.getParameter = function (p) { return p === 0x9246 || p === 0x1F01 ? 'a graphics card, for the photograph' : param.call(this, p); };
  /* Motion off: everything in place at once, nothing halfway through rising. */
  try { localStorage.setItem('night:motion', 'off'); } catch { /* fine */ }
});
await tab.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
await tab.addStyleTag({ content: `
  .top, .rail, .horizon, .scribble, .hero .intro > p:not(.lede), .hero .ctas, [data-navigator] { display: none !important; }
  .hero > .wrap { padding-top: 0 !important; }
  .hero { padding-block: 92px 0 !important; }
  .hero h1 { font-size: 104px !important; }
  .hero .lede { max-width: 26ch; }
` });
await tab.evaluate(() => document.fonts.ready);
await tab.waitForFunction(() => document.querySelector('.sky')?.classList.contains('clouded'), null, { timeout: 30000 }).catch(() => {});
/* The bars are gone and the type is bigger, so the page measures again and the owl finds its hour. */
await tab.evaluate(() => dispatchEvent(new Event('resize')));
await tab.waitForTimeout(1500);
await tab.screenshot({ path: out });
await browser.close();
server.close();
console.log(`wrote ${out}`);
