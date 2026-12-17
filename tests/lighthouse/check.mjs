#!/usr/bin/env node
/* tests/lighthouse/check.mjs — Lighthouse on the pages people land on.

     node tests/lighthouse/check.mjs            every page below
     node tests/lighthouse/check.mjs work/      just the pages whose path contains this
     node tests/lighthouse/check.mjs /          just the front page

   Serves this checkout, runs Lighthouse with its phone settings on each page,
   and exits 1 if accessibility, best practices or SEO fall below 100, or
   performance below 90. Performance gets room because it moves a little from
   run to run on a shared machine, and a page under the line is run once more
   before it counts; the other three do not move.

   Lighthouse comes from npx at a pinned version; the browser is Playwright's,
   installed at the root by npm ci. A CI machine has no graphics card, like
   Lighthouse's own, so this is also the check that the sky gives way when the
   browser would draw it in software. */

import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const LIGHTHOUSE = 'lighthouse@13.7.0';
export const PAGES = [
  '',
  'work/flurdle/',
  'work/your-place/',
  'work/covers/',
  'work/ember/',
  'work/tally/',
  'writing/how-i-build-with-ai/',
  'lab/',
  'cv/',
];
export const FLOOR = { performance: 0.9, accessibility: 1, 'best-practices': 1, seo: 1 };

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain', '.ico': 'image/x-icon',
};

/** The scores under their floor, as [category, score] pairs. */
export function short(scores, floor = FLOOR) {
  return Object.entries(floor).filter(([k, min]) => !(scores[k] >= min)).map(([k]) => [k, scores[k]]);
}

async function main() {
  const only = process.argv[2];
  const list = PAGES.filter((p) => !only || (only === '/' ? p === '' : p.includes(only)));
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(root, '.' + path);
    if (!file.startsWith(root)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const out = await mkdtemp(join(tmpdir(), 'lighthouse-'));
  /* Playwright is loaded here, not at the top, so the unit tests can read the
     list and the floor without it installed. */
  const env = { ...process.env, CHROME_PATH: process.env.CHROME_PATH || (await import('playwright')).chromium.executablePath() };

  async function run(page, n) {
    const file = join(out, `${n}.json`);
    await promisify(execFile)('npx', ['--yes', LIGHTHOUSE, base + page, '--quiet', '--output=json', `--output-path=${file}`,
      '--chrome-flags=--headless=new --no-sandbox'], { env, maxBuffer: 1 << 26 });
    const report = JSON.parse(await readFile(file, 'utf8'));
    if (report.runtimeError) throw new Error(`${page || '/'}: ${report.runtimeError.message}`);
    return Object.fromEntries(Object.entries(report.categories).map(([k, v]) => [k, v.score]));
  }

  let failed = 0, n = 0;
  for (const page of list) {
    let scores = await run(page, n++);
    if (short(scores).length) scores = await run(page, n++);
    const misses = short(scores);
    const line = Object.keys(FLOOR).map((k) => `${k} ${Math.round(scores[k] * 100)}`).join(' · ');
    console.log(`${misses.length ? '✗' : '✓'} /${page}  ${line}`);
    if (misses.length) failed++;
  }
  await rm(out, { recursive: true, force: true });
  server.close();
  console.log(failed ? `\n${failed} of ${list.length} pages under the line` : `\nall ${list.length} pages at or over the line`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
