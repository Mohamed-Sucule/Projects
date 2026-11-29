#!/usr/bin/env node
/* assets/scene.mjs — draws the night on the front page, once, as flat shapes.

     node assets/scene.mjs          writes the scene into index.html
     node assets/scene.mjs --check  fails if index.html is out of date

   The hills, the pines, the grass and the clouds are made here from a fixed
   seed and written into the page as plain SVG, so the first screen arrives
   whole: no script has to run before the night is there, and it is the same
   night on every visit. The look is flat colour and hard edges, a few tones of
   one blue, depth from value alone, and nothing outlined.

   Each tuft of grass and each cloud is an <svg> of its own, so the browser can
   move it as a layer (a transform on the element) without repainting the
   picture underneath. The moon and its rings are CSS. */

import { readFileSync, writeFileSync } from 'node:fs';

const W = 1600;   // the hills' drawing is 1600 wide and 520 tall,
const H = 520;    // cropped from the middle on a narrow screen
const round = (v) => Math.round(v * 10) / 10;

/* A small seeded random number generator (mulberry32), so the night is the same every build. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* One-dimensional value noise, a few octaves, for the line of a ridge. */
function ridgeNoise(seed) {
  const r = rng(seed);
  const knots = Array.from({ length: 512 }, () => r());
  const smooth = (t) => t * t * (3 - 2 * t);
  const at = (x) => { const i = Math.floor(x); const f = x - i; return knots[i & 511] + (knots[(i + 1) & 511] - knots[i & 511]) * smooth(f); };
  return (x, octaves = 4) => { let v = 0, amp = 0.5, freq = 1; for (let o = 0; o < octaves; o++) { v += at(x * freq) * amp; amp /= 2; freq *= 2.03; } return v; };
}

/* A ridge as a closed path: a line across the width, then down to the floor. */
function ridge({ seed, base, height, scale, octaves, step = 8, sharp = 0 }) {
  const n = ridgeNoise(seed);
  const pts = [];
  for (let x = -step; x <= W + step; x += step) {
    let v = n(x / scale, octaves);
    if (sharp) v = 1 - Math.abs(v * 2 - 1) * sharp - (1 - sharp) * (1 - v); // folds the noise into peaks
    pts.push([x, base - v * height]);
  }
  return { pts, d: `M${pts.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}L${W + step} ${H}L${-step} ${H}Z` };
}
const heightAt = (pts, x) => {
  for (let k = 1; k < pts.length; k++) if (pts[k][0] >= x) { const [x0, y0] = pts[k - 1]; const [x1, y1] = pts[k]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
};

/* A pine: a thin trunk under tiers that widen toward the ground, each tier's
   edge cut into a few teeth, so it reads as needles at any size. */
function pine(r, x, ground, height) {
  const tiers = 6 + Math.floor(r() * 4);
  const top = ground - height;
  const half = height * (0.15 + r() * 0.04);
  let d = `M${round(x - height * 0.012)} ${round(ground + 6)}L${round(x - height * 0.012)} ${round(top + height * 0.3)}L${round(x + height * 0.012)} ${round(top + height * 0.3)}L${round(x + height * 0.012)} ${round(ground + 6)}Z`;
  for (let t = 0; t < tiers; t++) {
    const f0 = t / tiers, f1 = (t + 1.35) / tiers;
    const y0 = top + (height * 0.92) * f0;
    const y1 = Math.min(ground - height * 0.08, top + (height * 0.92) * f1);
    const w = half * (0.25 + 0.75 * Math.pow(f1, 0.9)) * (0.9 + r() * 0.2);
    const lean = (r() - 0.5) * w * 0.12;
    const teeth = 3;
    let side = '';
    for (let k = 1; k <= teeth; k++) {
      const yy = y0 + ((y1 - y0) * k) / teeth;
      const ww = (w * k) / teeth;
      side += `L${round(x + lean + ww)} ${round(yy)}L${round(x + lean + ww * 0.72)} ${round(yy - (y1 - y0) / teeth * 0.35)}`;
    }
    let back = '';
    for (let k = teeth; k >= 1; k--) {
      const yy = y0 + ((y1 - y0) * k) / teeth;
      const ww = (w * k) / teeth;
      back += `L${round(x + lean - ww * 0.72)} ${round(yy - (y1 - y0) / teeth * 0.35)}L${round(x + lean - ww)} ${round(yy)}`;
    }
    d += `M${round(x + lean * 0.3)} ${round(y0)}${side}L${round(x + lean - w)} ${round(y1)}${back.replace(/^L[^L]+L[^L]+/, '')}Z`;
  }
  return d;
}

/* A blade of grass: a thin curved spike, its tip bent the way the wind blows. */
function blade(r, x, ground, height) {
  const w = 1.6 + r() * 2.2;
  const bend = (6 + r() * 16) * (height / 60);
  const tipX = x + bend, tipY = ground - height;
  return `M${round(x - w)} ${round(ground)}Q${round(x - w * 0.4 + bend * 0.25)} ${round(ground - height * 0.6)} ${round(tipX)} ${round(tipY)}Q${round(x + w * 0.4 + bend * 0.2)} ${round(ground - height * 0.55)} ${round(x + w)} ${round(ground)}Z`;
}

/* A cloud: a run of round tops on a flat floor, the way they are drawn rather than the way they are. */
function cloud(r, width) {
  const h = width * (0.14 + r() * 0.06);
  const bumps = 3 + Math.floor(r() * 3);
  const floor = h;
  let d = `M0 ${round(floor)}`;
  let x = 0;
  const widths = Array.from({ length: bumps }, () => 0.6 + r());
  const total = widths.reduce((a, b) => a + b, 0);
  widths.forEach((wf, k) => {
    const bw = (width * wf) / total;
    const peak = k === 0 || k === bumps - 1 ? h * (0.45 + r() * 0.2) : h * (0.75 + r() * 0.25);
    d += `C${round(x)} ${round(floor - peak * 1.1)} ${round(x + bw)} ${round(floor - peak * 1.1)} ${round(x + bw)} ${round(floor - (k === bumps - 1 ? 0 : peak * 0.35))}`;
    x += bw;
  });
  d += 'Z';
  return { d, h: round(h + 2), w: round(width) };
}

/* ── The scene ───────────────────────────────────────────────────────────── */

/* The far range is drawn peak by peak, so each peak can have a lit face: the
   slope that falls away toward the moon, in a lighter blue. */
function range({ seed, base, peaks }) {
  const r = rng(seed);
  const pts = [];
  const lit = [];
  const jag = (a, b, n) => {
    const out = [];
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const wob = k === n ? 0 : (r() - 0.5) * 14;
      out.push([a[0] + (b[0] - a[0]) * t + wob * 0.4, a[1] + (b[1] - a[1]) * t + wob]);
    }
    return out;
  };
  let prev = [-60, base - 40];
  pts.push(prev);
  for (const [x, h] of peaks) {
    const peak = [x, base - h];
    const valley = [x + (r() * 0.25 + 0.35) * 260, base - h * (0.25 + r() * 0.25)];
    const up = jag(prev, peak, 6);
    const down = jag(peak, valley, 6);
    pts.push(...up, ...down);
    /* The lit face: the ridge from the peak down to the valley, closed back up
       to the peak through a point below the middle of the slope. */
    const foot = [peak[0] + (valley[0] - peak[0]) * 0.28, peak[1] + (valley[1] - peak[1]) * 0.85 + 26];
    lit.push(`M${round(peak[0])} ${round(peak[1])}${down.map(([a, b]) => `L${round(a)} ${round(b)}`).join('')}L${round(foot[0])} ${round(foot[1])}Z`);
    prev = valley;
  }
  pts.push(...jag(prev, [W + 60, base - 30], 4));
  return { pts, d: `M${pts.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}L${W + 60} ${H}L-60 ${H}Z`, lit: lit.join('') };
}
const far = range({ seed: 11, base: 380, peaks: [[60, 130], [330, 170], [640, 140], [900, 230], [1190, 330], [1470, 210], [1680, 150]] });
const mid = ridge({ seed: 23, base: 430, height: 130, scale: 330, octaves: 4, sharp: 0.3 });
const near = ridge({ seed: 37, base: 470, height: 90, scale: 520, octaves: 3 });

const r = rng(7);
let trees = '';
/* A stand of pines on the near hill, right of centre, rising toward the moon. */
for (const [x, h] of [[1040, 250], [1082, 330], [1120, 210], [1165, 290], [1198, 180], [1236, 238], [990, 160], [1290, 150], [420, 120], [452, 160], [480, 104]]) {
  trees += pine(r, x, heightAt(near.pts, x) + 4, h);
}

/* Grass across the foreground, dealt into five tufts that sway out of step. */
const TUFTS = 5;
const grass = Array.from({ length: TUFTS }, () => '');
const gr = rng(91);
for (let x = -10, k = 0; x < W + 10; x += 5 + gr() * 7, k++) {
  const tall = 24 + gr() * 56 + (gr() < 0.08 ? 40 : 0);
  grass[k % TUFTS] += blade(gr, x, H + 2, tall);
}

const cr = rng(53);
const clouds = [
  { width: 560, top: 22, speed: 210, delay: -40, layer: 'high' },
  { width: 380, top: 24, speed: 160, delay: -120, layer: 'front' },
  { width: 720, top: 46, speed: 260, delay: -200, layer: 'low' },
  { width: 300, top: 14, speed: 180, delay: -15, layer: 'high' },
  { width: 460, top: 58, speed: 240, delay: -90, layer: 'low' },
].map((c) => ({ ...c, ...cloud(cr, c.width) }));

/* Stars: one still field, and a few that breathe. */
const sr = rng(5);
let stars = '';
for (let k = 0; k < 90; k++) {
  const x = sr() * 1600, y = sr() * 560, s = sr() < 0.85 ? 1.1 : 2;
  stars += `M${round(x)} ${round(y)}h${s}v${s}h-${s}Z`;
}
const breathing = Array.from({ length: 7 }, () => [round(4 + sr() * 92), round(4 + sr() * 50), round(sr() * 6)]);

/* ── Markup ─────────────────────────────────────────────────────────────── */

const svg = (cls, view, inner, extra = '') => `<svg class="${cls}" viewBox="${view}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"${extra}>${inner}</svg>`;
const markup = [
  `<div class="scene" aria-hidden="true">`,
  `  <svg class="stars" viewBox="0 0 1600 560" preserveAspectRatio="xMidYMin slice" focusable="false"><path d="${stars}"/></svg>`,
  ...breathing.map(([x, y, d]) => `  <i class="star" style="left:${x}%;top:${y}%;animation-delay:-${d}s"></i>`),
  `  <div class="moon"><i></i></div>`,
  ...clouds.map((c) => `  <svg class="cloud ${c.layer}" viewBox="0 -6 ${c.w} ${c.h + 6}" style="--w:${c.w};--top:${c.top}%;--speed:${c.speed}s;--delay:${c.delay}s" focusable="false"><path class="lit" d="${c.d}" transform="translate(0 -4)"/><path d="${c.d}"/></svg>`),
  `  ${svg('hills', `0 0 ${W} ${H}`, `<path class="far" d="${far.d}"/><path class="lit" d="${far.lit}"/><path class="mid" d="${mid.d}"/><path class="near" d="${near.d}"/><path class="near" d="${trees}"/>`)}`,
  ...grass.map((d, k) => `  ${svg(`grass g${k}`, `0 0 ${W} ${H}`, `<path d="${d}"/>`)}`),
  `</div>`,
].join('\n');

const page = new URL('../index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const start = html.indexOf('<!-- scene -->');
const end = html.indexOf('<!-- /scene -->');
if (start < 0 || end < 0) throw new Error('index.html has no <!-- scene --> … <!-- /scene --> markers');
const next = `${html.slice(0, start)}<!-- scene -->\n${markup}\n${html.slice(end)}`;
if (process.argv.includes('--check')) {
  if (next !== html) { console.error('index.html has an old scene: run node assets/scene.mjs'); process.exit(1); }
  console.log('the scene is up to date');
} else {
  writeFileSync(page, next);
  console.log(`wrote the scene: ${(markup.length / 1024).toFixed(1)} KB`);
}
