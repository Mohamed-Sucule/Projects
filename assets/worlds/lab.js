/* assets/worlds/lab.js — the lab's bench: one specimen of each experiment.

   A cutting mat under a lamp at three in the morning, and on it nine slides,
   one for each piece in the lab, in the order the page lists them: OKLCH
   Studio's hue wheel, a column of Cells adding itself up, Your Sky's chart
   turning, the Lamplighter's beam, the Room's keyhole, a line of Nightshift's
   log being written, Mercury's drop, an Islandsmith island and Beat Lab's
   steps. Each is a sketch of the idea, not a recording. */

import { canvas, seeded, clamp } from '../worlds.js';

export const SPECIMENS = ['OKLCH Studio', 'Cells', 'Your Sky', 'The Lamplighter', 'The Room', 'Nightshift', 'Mercury', 'Islandsmith', 'Beat Lab'];
const oklch = typeof CSS !== 'undefined' && CSS.supports?.('color', 'oklch(0.7 0.1 30)');
const PAD = 18;   // the mat's margin round the slides
const hue = (h, l = 0.74, c = 0.13) => (oklch ? `oklch(${l} ${c} ${h})` : `hsl(${h}, 62%, ${l * 78}%)`);

export default function bench(host, env) {
  const { ctx, fit } = canvas(host);
  const rnd = seeded(303);
  const stars = [...Array(46)].map(() => [rnd() * Math.PI * 2, Math.sqrt(rnd()), 0.4 + rnd() * 1.3]);
  const plough = [[0.2, 0.62], [0.36, 0.55], [0.5, 0.56], [0.62, 0.5], [0.66, 0.34], [0.84, 0.36], [0.8, 0.52]];
  const steps = [[1, 0, 0, 0, 1, 0, 0, 0], [0, 0, 1, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1], [0, 0, 0, 1, 0, 0, 1, 1]];
  let W = 0, H = 0, cells = [];

  const resize = (box) => {
    ({ w: W, h: H } = fit());
    const cols = 3, rows = 3, gap = box.band ? 8 : 14, pad = PAD;   // the mat's margin stays inside the box
    const size = Math.min((box.w - gap * (cols - 1) - pad * 2) / cols, (box.h - gap * (rows - 1) - pad * 2) / rows);
    const x0 = box.x + (box.w - (size * cols + gap * (cols - 1))) * (box.band ? 0.5 : 0.6);
    const y0 = box.y + (box.h - (size * rows + gap * (rows - 1))) / 2;
    cells = SPECIMENS.map((name, i) => ({ name, i, x: x0 + (i % cols) * (size + gap), y: y0 + Math.floor(i / cols) * (size + gap), s: size }));
  };

  function mat() {
    const pad = PAD;
    const x = cells[0].x - pad, y = cells[0].y - pad, r = cells[8];
    const w = r.x + r.s + pad - x, h = r.y + r.s + pad - y;
    ctx.fillStyle = '#0d1729';
    round(x, y, w, h, 10); ctx.fill();
    ctx.save();
    round(x, y, w, h, 10); ctx.clip();
    ctx.lineWidth = 1;
    for (let k = 0, gx = x + 12; gx < x + w; gx += 16, k++) { ctx.strokeStyle = k % 5 ? 'rgba(120, 150, 200, .07)' : 'rgba(120, 150, 200, .14)'; ctx.beginPath(); ctx.moveTo(gx + 0.5, y); ctx.lineTo(gx + 0.5, y + h); ctx.stroke(); }
    for (let k = 0, gy = y + 12; gy < y + h; gy += 16, k++) { ctx.strokeStyle = k % 5 ? 'rgba(120, 150, 200, .07)' : 'rgba(120, 150, 200, .14)'; ctx.beginPath(); ctx.moveTo(x, gy + 0.5); ctx.lineTo(x + w, gy + 0.5); ctx.stroke(); }
    /* The lamp's pool. */
    const pool = ctx.createRadialGradient(x + w * 0.72, y + h * 0.2, 0, x + w * 0.72, y + h * 0.2, Math.max(w, h) * 0.8);
    pool.addColorStop(0, 'rgba(255, 214, 150, .1)'); pool.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = pool; ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(160, 185, 230, .16)'; round(x + 0.5, y + 0.5, w - 1, h - 1, 10); ctx.stroke();
  }

  function round(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* The nine sketches, each in a square of side s with its centre at (x, y). */
  const sketch = [
    (x, y, s, t) => {   // OKLCH Studio: a hue wheel, every swatch checked against its text
      const n = 12, r = s * 0.34, turn = t * 0.25;
      for (let k = 0; k < n; k++) {
        const a = turn + (k / n) * Math.PI * 2;
        ctx.fillStyle = hue((k / n) * 360);
        ctx.beginPath(); ctx.arc(x, y, r, a, a + (Math.PI * 2) / n - 0.06); ctx.arc(x, y, r * 0.62, a + (Math.PI * 2) / n - 0.06, a, true); ctx.fill();
      }
      const h = ((-turn / (Math.PI * 2)) * 360 + 3600) % 360;
      ctx.fillStyle = hue(h, 0.86, 0.09); ctx.beginPath(); ctx.arc(x, y, r * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141820'; ctx.font = `700 ${s * 0.1}px "Archivo", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('AA', x, y + 1);
    },
    (x, y, s, t) => {   // Cells: a column that adds itself up as a figure changes
      const cw = s * 0.62, ch = s * 0.11, x0 = x - cw / 2, y0 = y - ch * 3;
      const beat = Math.floor(t / 1.6), vals = [120, 85, 240, 64].map((v, k) => v + ((beat * (k + 3) * 37) % 90));
      const changed = beat % 4, since = (t % 1.6) / 1.6;
      ctx.font = `500 ${s * 0.075}px "JetBrains Mono", monospace`; ctx.textBaseline = 'middle';
      vals.forEach((v, k) => {
        ctx.fillStyle = k === changed ? `rgba(62, 207, 142, ${0.28 * (1 - since)})` : 'transparent'; ctx.fillRect(x0, y0 + k * ch, cw, ch);
        ctx.strokeStyle = 'rgba(170, 180, 201, .3)'; ctx.strokeRect(x0 + 0.5, y0 + k * ch + 0.5, cw, ch);
        ctx.fillStyle = '#d7deea'; ctx.textAlign = 'right'; ctx.fillText(String(v), x0 + cw - 6, y0 + k * ch + ch / 2 + 1);
        ctx.fillStyle = 'rgba(170, 180, 201, .7)'; ctx.textAlign = 'left'; ctx.fillText(`B${k + 2}`, x0 + 5, y0 + k * ch + ch / 2 + 1);
      });
      ctx.fillStyle = 'rgba(62, 207, 142, .16)'; ctx.fillRect(x0, y0 + 4 * ch + 4, cw, ch);
      ctx.strokeStyle = '#3ecf8e'; ctx.strokeRect(x0 + 0.5, y0 + 4 * ch + 4.5, cw, ch);
      ctx.fillStyle = '#7fe0b4'; ctx.textAlign = 'left'; ctx.fillText('=SUM', x0 + 5, y0 + 4.5 * ch + 5);
      ctx.textAlign = 'right'; ctx.fillText(String(vals.reduce((a, b) => a + b, 0)), x0 + cw - 6, y0 + 4.5 * ch + 5);
    },
    (x, y, s, t) => {   // Your Sky: the chart, turning about the pole
      const r = s * 0.36, turn = t * 0.05;
      ctx.fillStyle = '#0a1226'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(232, 214, 170, .5)'; ctx.lineWidth = 1; ctx.stroke();
      for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * (r + (k % 3 ? 2.5 : 5)), y + Math.sin(a) * (r + (k % 3 ? 2.5 : 5))); ctx.stroke(); }
      ctx.fillStyle = '#f3ead6';
      for (const [a, d, m] of stars) { ctx.globalAlpha = 0.35 + m * 0.4; ctx.beginPath(); ctx.arc(x + Math.cos(a + turn) * d * r * 0.94, y + Math.sin(a + turn) * d * r * 0.94, m * s * 0.006 + 0.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      const at = ([u, v]) => { const dx = (u - 0.5) * r * 1.3, dy = (v - 0.5) * r * 1.3, c = Math.cos(turn), sn = Math.sin(turn); return [x + dx * c - dy * sn, y + dx * sn + dy * c]; };
      ctx.strokeStyle = 'rgba(232, 214, 170, .55)'; ctx.beginPath(); plough.forEach((p, k) => (k ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p)))); ctx.lineTo(...at(plough[3])); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const p of plough) { const [a, b] = at(p); ctx.beginPath(); ctx.arc(a, b, 1.6, 0, Math.PI * 2); ctx.fill(); }
    },
    (x, y, s, t) => {   // The Lamplighter: the beam, one turn every 11.2 seconds
      const sea = y + s * 0.22, a = (t / 11.2) * Math.PI * 2, top = [x, y - s * 0.12];
      ctx.save(); ctx.beginPath(); ctx.rect(x - s / 2 + 4, y - s / 2 + 4, s - 8, sea - (y - s / 2 + 4)); ctx.clip();
      for (const off of [0, Math.PI]) {
        const b = a + off, spread = 0.16, far = s;
        const cone = ctx.createRadialGradient(top[0], top[1], 0, top[0], top[1], far);
        cone.addColorStop(0, `rgba(255, 238, 200, ${0.5 * Math.abs(Math.cos(b))})`); cone.addColorStop(1, 'rgba(255, 238, 200, 0)');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(...top);
        ctx.lineTo(top[0] + Math.cos(b - spread) * far, top[1] + Math.sin(b - spread) * far * 0.35); ctx.lineTo(top[0] + Math.cos(b + spread) * far, top[1] + Math.sin(b + spread) * far * 0.35); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(150, 175, 215, .4)'; ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let u = -0.42; u <= 0.42; u += 0.02) ctx.lineTo(x + u * s, sea + k * 6 + Math.sin(u * 22 + t * 1.4 + k) * 1.2); ctx.stroke(); }
      ctx.fillStyle = '#1b2333'; ctx.beginPath(); ctx.moveTo(x - s * 0.2, sea + 2); ctx.quadraticCurveTo(x, sea - s * 0.08, x + s * 0.22, sea + 2); ctx.fill();
      ctx.fillStyle = '#d9d2c3'; ctx.beginPath(); ctx.moveTo(x - s * 0.055, sea - s * 0.04); ctx.lineTo(x - s * 0.035, y - s * 0.09); ctx.lineTo(x + s * 0.035, y - s * 0.09); ctx.lineTo(x + s * 0.055, sea - s * 0.04); ctx.fill();
      ctx.fillStyle = '#9a3a26'; ctx.fillRect(x - s * 0.045, y - s * 0.01, s * 0.09, s * 0.035);
      ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(top[0], top[1], s * 0.03, 0, Math.PI * 2); ctx.fill();
    },
    (x, y, s, t) => {   // The Room: a keyhole, with someone's light behind it
      const flick = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
      ctx.fillStyle = '#2a2219'; round(x - s * 0.16, y - s * 0.3, s * 0.32, s * 0.6, s * 0.05); ctx.fill();
      ctx.strokeStyle = 'rgba(234, 217, 182, .35)'; ctx.stroke();
      const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.2);
      g.addColorStop(0, `rgba(255, 214, 140, ${flick})`); g.addColorStop(1, 'rgba(255, 140, 60, .25)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - s * 0.06, s * 0.065, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - s * 0.03, y - s * 0.02); ctx.lineTo(x - s * 0.055, y + s * 0.14); ctx.lineTo(x + s * 0.055, y + s * 0.14); ctx.lineTo(x + s * 0.03, y - s * 0.02); ctx.fill();
    },
    (x, y, s, t) => {   // Nightshift: a page of the watch log, a line being written
      const w = s * 0.64, h = s * 0.62, x0 = x - w / 2, y0 = y - h / 2;
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = 'rgba(196, 81, 58, .6)'; ctx.beginPath(); ctx.moveTo(x0 + w * 0.18, y0); ctx.lineTo(x0 + w * 0.18, y0 + h); ctx.stroke();
      ctx.strokeStyle = 'rgba(60, 50, 30, .18)';
      for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x0, y0 + (h / 6) * k); ctx.lineTo(x0 + w, y0 + (h / 6) * k); ctx.stroke(); }
      ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 1.1;
      const lines = 4, p = (t % 9) / 7;
      for (let k = 0; k < lines; k++) {
        const share = clamp(p * lines - k);
        if (share <= 0) break;
        const ly = y0 + (h / 6) * (k + 1) - 3;
        ctx.beginPath();
        for (let u = 0; u <= share * (k === 3 ? 0.5 : 0.92); u += 0.01) ctx.lineTo(x0 + w * (0.22 + u * 0.75), ly + Math.sin(u * 90 + k) * 1.6 - Math.abs(Math.sin(u * 23 + k * 3)) * 1.4);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    },
    (x, y, s, t) => {   // Mercury: a drop of liquid metal, never quite still
      const r = s * 0.24;
      ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        const rr = r * (1 + 0.07 * Math.sin(a * 3 + t * 1.7) + 0.05 * Math.sin(a * 5 - t * 2.3) + 0.03 * Math.sin(a * 2 + t * 0.9));
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9);
      }
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      g.addColorStop(0, '#f4f6fa'); g.addColorStop(0.35, '#9aa3b2'); g.addColorStop(0.6, '#3c4350'); g.addColorStop(1, '#c9ced8');
      ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, .75)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
    },
    (x, y, s, t) => {   // Islandsmith: one number, one island
      const n = Math.floor(t / 4), seed = 4127 + n * 211, fade = Math.min(1, (t % 4) / 0.6, (4 - (t % 4)) / 0.6);
      const r = seeded(seed), waves = [...Array(5)].map(() => [r() * 6.3, 2 + Math.floor(r() * 4), 0.05 + r() * 0.08]);
      const edge = (a, k) => s * 0.27 * k * (1 + waves.reduce((sum, [p, f, amp]) => sum + amp * Math.sin(a * f + p), 0));
      ctx.globalAlpha = fade;
      for (const [k, colour] of [[1, '#c9b27a'], [0.78, '#5f8a55'], [0.45, '#3f6a43'], [0.2, '#8a8a7a']]) {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; ctx.lineTo(x + Math.cos(a) * edge(a, k), y + Math.sin(a) * edge(a, k) * 0.85); }
        ctx.fillStyle = colour; ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.font = `500 ${s * 0.07}px "JetBrains Mono", monospace`; ctx.fillStyle = 'rgba(170, 180, 201, .85)'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`#${seed}`, x + s * 0.4, y + s * 0.4);
    },
    (x, y, s, t) => {   // Beat Lab: four rows of eight steps, and the playhead
      const cw = s * 0.085, gap = s * 0.018, w = 8 * cw + 7 * gap, x0 = x - w / 2, y0 = y - (4 * cw + 3 * gap) / 2;
      const head = Math.floor(t * 4) % 8, colours = ['#f2836b', '#ffcf8a', '#8ad3c3', '#9db4ff'];
      steps.forEach((row, k) => row.forEach((on, i) => {
        const hit = on && i === head;
        ctx.fillStyle = on ? colours[k] : 'rgba(170, 180, 201, .12)';
        ctx.globalAlpha = on ? (hit ? 1 : 0.55) : 1;
        round(x0 + i * (cw + gap), y0 + k * (cw + gap), cw, cw, 2); ctx.fill();
      }));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, .6)'; round(x0 + head * (cw + gap) - 2, y0 - 3, cw + 4, 4 * cw + 3 * gap + 6, 3); ctx.stroke();
    },
  ];

  function draw(t) {
    const box = env.box();
    ctx.clearRect(0, 0, W, H);
    if (!cells.length) return true;
    mat();
    for (const c of cells) {
      const cx = c.x + c.s / 2, cy = c.y + c.s / 2 - (box.band ? 4 : 8);
      ctx.fillStyle = 'rgba(5, 10, 22, .55)'; round(c.x, c.y, c.s, c.s, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(160, 185, 230, .12)'; ctx.lineWidth = 1; round(c.x + 0.5, c.y + 0.5, c.s - 1, c.s - 1, 6); ctx.stroke();
      ctx.save(); round(c.x, c.y, c.s, c.s, 6); ctx.clip();
      sketch[c.i](cx, cy, c.s * 0.86, t);
      ctx.restore();
      if (!box.band) {
        ctx.font = '500 9.5px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = 'rgba(255, 207, 138, .9)'; ctx.fillText(String(c.i + 1).padStart(2, '0'), c.x + 8, c.y + c.s - 9);
        ctx.fillStyle = 'rgba(170, 180, 201, .9)'; ctx.fillText(c.name.toUpperCase(), c.x + 28, c.y + c.s - 9);
      }
    }
    return true;
  }

  return { resize, draw, still: 3 };
}
