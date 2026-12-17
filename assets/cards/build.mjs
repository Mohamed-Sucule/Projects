#!/usr/bin/env node
/* assets/cards/build.mjs — the picture each page shows when its link is shared.

     node assets/cards/build.mjs              every card
     node assets/cards/build.mjs tally lab    just these

   One 1200 × 630 PNG per page, in assets/cards/: the page's own name and line,
   set in the site's type, beside a picture of the thing itself, in that
   project's colours (the same ones its door opens in). The front page keeps
   its own card, a photograph of its first screen (assets/build-card.mjs).

   Each card is laid out as a small HTML page and photographed with Playwright,
   served from this checkout so the fonts and pictures are the site's own.
   Development tool only; the output is committed. */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOORS } from '../doors.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const here = fileURLToPath(new URL('.', import.meta.url));
const only = process.argv.slice(2);
const NIGHT = { bg: '#0b1026', ink: '#ffcf8a' };

/** Every card: where it goes, what it says, and what it shows. */
export const CARDS = [
  { id: 'flurdle', page: 'work/flurdle/', ...DOORS.flurdle, label: '01 / Case study · Live product', title: 'Flurdle',
    line: 'Four daily puzzles, nearly 3,000 visitors and a £4 membership: designed, built and run end to end.',
    show: { kind: 'screen', src: 'assets/media/flurdle.webp', focus: '18% 40%' } },
  { id: 'your-place', page: 'work/your-place/', ...DOORS['your-place'], label: '02 / Case study · Product', title: 'Your Place',
    line: 'Any place on Earth, as a poster you would hang. The first one took 41.7 seconds; now it takes 0.39.',
    show: { kind: 'poster', src: 'assets/your-place-poster.webp' } },
  { id: 'covers', page: 'work/covers/', ...DOORS.covers, label: '03 / Case study · Product concept', title: 'Covers',
    line: 'A booking system that opens at 19:42 on a Saturday, where every refusal says why and what to do instead.',
    show: { kind: 'screen', src: 'assets/media/covers.webp', focus: '62% 50%' } },
  { id: 'ember', page: 'work/ember/', ...DOORS.ember, label: '04 / Case study · Game and interaction', title: 'Ember',
    line: 'An action game in the dark, and the tests that make sure the dark is never unfair.',
    show: { kind: 'screen', src: 'assets/media/ember.webp', focus: '50% 55%', lift: 1.35 } },
  { id: 'tally', page: 'work/tally/', ...DOORS.tally, label: '05 / Case study · AI product', title: 'Tally',
    line: 'An AI that reads the contracts while plain code decides what is owed: 23 planted errors found, to the penny.',
    show: { kind: 'screen', src: 'assets/media/tally.webp', focus: '0% 18%' } },
  { id: 'lab', page: 'lab/', ...NIGHT, label: 'Experiments', title: 'Lab',
    line: 'Nine experiments, each one idea taken as far as it will go: the place a technique is tried before it earns real work.',
    show: { kind: 'polaroids', srcs: ['assets/shots/oklch-studio-960.webp', 'assets/shots/cells-960.webp', 'assets/shots/lamplighter-960.webp'] } },
  { id: 'cv', page: 'cv/', ...NIGHT, label: 'Design engineer · Birmingham, UK', title: 'CV',
    line: 'Interaction design, React, TypeScript and accessibility. 5 years at Capgemini and SynchrTrade, SC cleared.',
    show: { kind: 'sheet', url: 'cv/' } },
  { id: 'designing-fireline', page: 'writing/designing-fireline/', ...DOORS.flurdle, label: 'Write-up · Flurdle', title: 'Designing Fireline',
    line: 'A daily puzzle played on a map of the future: twelve concepts scored, and a redesign after players spoke.',
    show: { kind: 'screen', src: 'assets/media/flurdle.webp', focus: '18% 40%' }, small: true },
  { id: 'fast-map-posters', page: 'writing/fast-map-posters/', ...DOORS['your-place'], label: 'Write-up · Your Place', title: 'From 41.7 s to 0.39',
    line: 'Making a map poster fast: fewer tiles, one browser call that slowed as the path grew, and a Web Worker.',
    show: { kind: 'poster', src: 'assets/your-place-poster.webp' }, small: true },
  { id: 'designing-ember', page: 'writing/designing-ember/', ...DOORS.ember, label: 'Write-up · Ember', title: 'Designing Ember',
    line: 'One number for health and sight, light cast from the flame every frame, and every blow shown before it lands.',
    show: { kind: 'screen', src: 'assets/media/ember.webp', focus: '50% 55%', lift: 1.35 }, small: true },
  { id: 'recalculating-a-spreadsheet', page: 'writing/recalculating-a-spreadsheet/', ...NIGHT, label: 'Write-up · Cells', title: 'From 681 ms to 133',
    line: 'Recalculating 200,000 formulas: the cost was in maps keyed by numbers too big for V8’s small integers.',
    show: { kind: 'screen', src: 'assets/shots/cells-960.webp', focus: '40% 30%', light: true }, small: true },
  { id: 'turning-the-sky', page: 'writing/turning-the-sky/', ...NIGHT, label: 'Write-up · Your Sky', title: 'Turning the sky',
    line: 'One rotation, 5,044 stars and the clocks of every country: why “21:30 in Paris” is harder than it looks.',
    show: { kind: 'screen', src: 'assets/shots/your-sky-960.webp', focus: '20% 50%' }, small: true },
  { id: 'how-i-build-with-ai', page: 'writing/how-i-build-with-ai/', ...NIGHT, label: 'Write-up · Working with AI', title: 'How I build with AI',
    line: 'What Claude does, what I keep, what the checks caught, and a front page that went from thirty things to five.',
    show: { kind: 'screen', src: 'assets/then/proof.webp', focus: '22% 45%' }, small: true },
];

const css = (c) => `
@font-face { font-family: 'Archivo'; src: url(assets/fonts/archivo.woff2) format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: 'JetBrains Mono'; src: url(assets/fonts/jetbrains-mono.woff2) format('woff2'); font-weight: 100 800; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; background: ${c.bg}; color: #f3eee4; font-family: 'Archivo', sans-serif;
  background-image: radial-gradient(900px 520px at 88% 8%, color-mix(in srgb, ${c.ink} 16%, transparent), transparent 70%),
    radial-gradient(700px 400px at 0% 100%, color-mix(in srgb, ${c.ink} 7%, transparent), transparent 70%); }
.words { position: absolute; left: 64px; top: 56px; bottom: 54px; width: ${c.small ? 560 : 540}px; display: flex; flex-direction: column; }
.mark { display: flex; align-items: center; gap: 12px; font: 600 21px/1 'Archivo'; font-stretch: 112%; letter-spacing: .01em; }
.mark::before { content: ''; width: 15px; height: 15px; background: #ffcf8a; }
.label { margin-top: auto; font: 500 15px/1.3 'JetBrains Mono'; letter-spacing: .14em; text-transform: uppercase; color: ${c.ink}; }
h1 { margin-top: 14px; font-weight: 800; font-stretch: 125%; text-transform: uppercase; line-height: .9; letter-spacing: -.005em; white-space: ${c.small ? 'normal' : 'nowrap'}; }
p { margin-top: 22px; font: 400 25px/1.32 'Archivo'; color: color-mix(in srgb, #f3eee4 86%, transparent); text-wrap: pretty; }
.at { margin-top: auto; padding-top: 26px; font: 500 14px/1 'JetBrains Mono'; letter-spacing: .06em; color: color-mix(in srgb, #f3eee4 55%, transparent); }
.show { position: absolute; inset: 0 0 0 ${c.small ? 660 : 640}px; }
.screen { position: absolute; left: 0; top: 70px; width: 820px; height: 512px; border-radius: 14px; overflow: hidden; rotate: -3deg;
  border: 1px solid rgba(255, 255, 255, .16); box-shadow: 0 50px 90px -30px rgba(0, 0, 0, .85), 0 0 0 1px rgba(0, 0, 0, .4); background: #000; }
.screen img { width: 100%; height: 100%; object-fit: cover; }
.poster { position: absolute; left: 70px; top: 52px; width: 370px; rotate: -4deg; padding: 14px; background: #f4efe6;
  box-shadow: 0 50px 90px -30px rgba(0, 0, 0, .9); }
.poster img { display: block; width: 100%; }
.polaroid { position: absolute; width: 300px; padding: 12px 12px 46px; background: #f4efe6; box-shadow: 0 40px 70px -28px rgba(0, 0, 0, .9); }
.polaroid img { display: block; width: 100%; aspect-ratio: 8 / 6; object-fit: cover; }
.sheet { position: absolute; left: 40px; top: 46px; width: 560px; height: 700px; rotate: -3deg; background: #fff; overflow: hidden;
  box-shadow: 0 50px 90px -30px rgba(0, 0, 0, .9); }
.sheet img { width: 100%; }
`;

function picture(c) {
  const s = c.show;
  if (s.kind === 'screen') {
    const filter = s.lift ? `filter: brightness(${s.lift}) saturate(1.1);` : '';
    return `<div class="screen"><img src="${s.src}" style="object-position: ${s.focus}; ${filter}" alt=""></div>`;
  }
  if (s.kind === 'poster') return `<div class="poster"><img src="${s.src}" alt=""></div>`;
  if (s.kind === 'polaroids') {
    const at = [['30px', '96px', '-7deg'], ['200px', '40px', '4deg'], ['120px', '300px', '-2deg']];
    return s.srcs.map((src, i) => `<div class="polaroid" style="left:${at[i][0]};top:${at[i][1]};rotate:${at[i][2]}"><img src="${src}" alt=""></div>`).join('');
  }
  if (s.kind === 'sheet') return `<div class="sheet"><img src="${s.shot}" alt=""></div>`;
  return '';
}

const page = (c, base) => `<!doctype html><html><head><meta charset="utf-8"><base href="${base}/"><style>${css(c)}</style></head><body>
<div class="words">
  <div class="mark">Mohamed Sucule</div>
  <div class="label">${c.label}</div>
  <h1>${c.title}</h1>
  <p>${c.line}</p>
  <div class="at">mohamed-sucule.github.io/Projects</div>
</div>
<div class="show">${picture(c)}</div>
</body></html>`;

async function main() {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
    '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.pdf': 'application/pdf' };
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
    try {
      const body = await readFile(file);
      /* The card is set from a page with no address of its own, so the fonts
         are asked for across origins and need saying yes to. */
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

  for (const c of CARDS) {
    if (only.length && !only.includes(c.id)) continue;
    /* The CV card shows the CV itself, photographed first. */
    if (c.show.kind === 'sheet') {
      const tab = await browser.newPage({ viewport: { width: 900, height: 1120 }, deviceScaleFactor: 1 });
      await tab.goto(`${base}/${c.show.url}`, { waitUntil: 'load' });
      await tab.addStyleTag({ content: 'nav.bar { display: none !important; } body { background: #fff !important; }' });
      await tab.evaluate(() => document.fonts.ready);
      const shot = await tab.screenshot({ clip: { x: 0, y: 0, width: 900, height: 1120 } });
      c.show.shot = `data:image/png;base64,${shot.toString('base64')}`;
      await tab.close();
    }
    const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await tab.setContent(page(c, base), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    /* The title as big as it will go on its line (or two, for a write-up). */
    await tab.evaluate((small) => {
      const h = document.querySelector('h1'), box = document.querySelector('.words');
      let size = small ? 64 : 112;
      h.style.fontSize = `${size}px`;
      const fits = () => h.scrollWidth <= box.clientWidth && (!small || h.getBoundingClientRect().height <= size * 0.9 * 2 + 2);
      while (!fits() && size > 36) { size -= 2; h.style.fontSize = `${size}px`; }
    }, Boolean(c.small));
    await tab.waitForTimeout(150);
    await tab.screenshot({ path: join(here, `${c.id}.png`) });
    await tab.close();
    console.log(`wrote assets/cards/${c.id}.png`);
  }
  await browser.close();
  server.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
