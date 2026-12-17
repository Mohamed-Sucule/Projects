#!/usr/bin/env node
/* assets/then/shoot.mjs — the front page as it was, for "How I build with AI".

     node assets/then/shoot.mjs            every moment
     node assets/then/shoot.mjs now        just the front page as it is today

   Each moment is a commit. Its files are unpacked with `git archive` into a
   temporary folder, served from there, and the first screen photographed in a
   1280 x 800 window in dark mode, four seconds after it loads (long enough for
   the wall of tiles to start moving and the night to settle). Each is saved as
   <name>.webp at 1280 x 800 and <name>-640.webp. "now" is the working tree.

   The old commits need the whole history: in a shallow clone, run
   `git fetch --unshallow` first. Uses Playwright, a development tool; the
   output is committed. */

import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');

/* name, commit (null for the working tree) */
export const MOMENTS = [
  ['eleven', '64c7072'],
  ['wall', '02d6299'],
  ['proof', 'a33596a'],
  ['hiring', 'a5da4d7'],
  ['dusk', '556fb91'],
  ['now', null],
];

const only = process.argv.slice(2);
/* Pages from before the site set a charset in every file were served by
   GitHub Pages as UTF-8, so serve them the same way. */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8' };

function serve(root) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, '127.0.0.1');
  return new Promise((r) => server.once('listening', () => r(server)));
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
for (const [name, commit] of MOMENTS) {
  if (only.length && !only.includes(name)) continue;
  let root = repo;
  let unpacked = null;
  if (commit) {
    unpacked = mkdtempSync(join(tmpdir(), `then-${name}-`));
    try {
      execFileSync('sh', ['-c', `git -C "${repo}" archive ${commit} | tar -x -C "${unpacked}"`], { stdio: ['ignore', 'ignore', 'pipe'] });
    } catch {
      rmSync(unpacked, { recursive: true, force: true });
      console.error(`${name}: commit ${commit} is not in this clone; run git fetch --unshallow`);
      process.exitCode = 1;
      continue;
    }
    root = unpacked;
  }
  const server = await serve(root);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await page.waitForTimeout(4000);
  const png = await page.screenshot({ type: 'png' });
  /* encode in the page, which already knows WebP */
  const [big, small] = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const out = [];
    for (const w of [1280, 640]) {
      const c = document.createElement('canvas');
      c.width = w; c.height = Math.round(w * img.height / img.width);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
      out.push(c.toDataURL('image/webp', 0.82).split(',')[1]);
    }
    return out;
  }, png.toString('base64'));
  await writeFile(join(here, `${name}.webp`), Buffer.from(big, 'base64'));
  await writeFile(join(here, `${name}-640.webp`), Buffer.from(small, 'base64'));
  console.log(name, commit ?? 'working tree');
  await ctx.close();
  server.close();
  if (unpacked) rmSync(unpacked, { recursive: true, force: true });
}
await browser.close();
