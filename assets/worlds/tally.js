/* assets/worlds/tally.js — Tally's ledger, ringing what was over-charged.

   A page ruled as its door was: feint lines, a red double margin and two money
   columns. Invoices are written in one at a time, each set against its
   contract, and where a supplier charged more than the contract allows, the
   figure is ringed in red and the difference noted in the margin, the way
   Tally rings the total on its first screen. Then the whole audit's total is
   written under them, and ringed. Every line is a real one from Tally's demo
   books (tally/data), so are the figures, and so is the total. */

import { canvas, clamp, ease } from '../worlds.js';

/* date, invoice, supplier, line, billed, contract, over (pounds, 0 if it matches) */
export const ROWS = [
  ['27 Mar', 'NF-2025', 'Northsea Fish', 'Salmon fillet, 17 kg', '£14.20/kg', '£14.20/kg', 0],
  ['31 Mar', 'NF-2026', 'Northsea Fish', 'Salmon fillet, 13 kg', '£15.10/kg', '£14.20/kg', 11.7],
  ['09 Apr', 'GL-1043', 'Greenleaf', 'Delivery, £85.93 order', '£15.00', '£15.00', 0],
  ['11 Apr', 'GL-1044', 'Greenleaf', 'Delivery, £359.04 order', '£15.00', 'free', 15],
  ['28 May', 'NF-2079', 'Northsea Fish', 'Copy of NF-2041', '£751.70', 'paid', 751.7],
  ['01 Jun', 'SC-6006', 'Sparkle', 'Monthly fee', '£1,920.00', '£1,920.00', 0],
  ['01 Jul', 'SC-6007', 'Sparkle', 'Monthly fee', '£1,980.00', '£1,920.00', 60],
  ['13 Aug', 'BW-4010', 'Brightwater', 'Labour, 2.5 hours', '£65.00/h', '£60.00/h', 12.5],
];
export const TOTAL = '£1,908.76';   // tally/data/truth.json: the 23 findings across all 285 invoices
const ROW = 1.3;    // seconds a line takes
const HOLD = 5;
const C = { ink: '#ecebe3', soft: '#a9b1a8', faint: '#7f8a80', red: '#f2836b', green: '#86cdae', feint: 'rgba(134, 205, 174, .14)', rule: 'rgba(134, 205, 174, .22)', margin: 'rgba(255, 145, 123, .55)' };
const money = (n) => `+£${n.toFixed(2)}`;

export default async function ledger(host, env) {
  const faces = [['Instrument Serif', 'instrument-serif.woff2', 'normal'], ['Instrument Serif', 'instrument-serif-italic.woff2', 'italic']];
  await Promise.all(faces.map(([family, file, style]) =>
    new FontFace(family, `url(${new URL(`../fonts/${file}`, import.meta.url)})`, { style }).load().then((f) => document.fonts.add(f)).catch(() => {})));
  const { ctx, fit } = canvas(host);
  let W = 0, H = 0, lay = null;

  /* The page's columns, by how much room there is. */
  function layout(box) {
    const narrow = box.band || box.w < 600;
    const rows = box.band ? ROWS.filter((r) => r[6] || r[1] === 'NF-2025').slice(0, 5) : ROWS;
    const lh = box.band ? 24 : 30;
    const margin = box.band ? 0 : 62;
    const x0 = box.x + margin;
    const cols = narrow
      ? { inv: x0 + 2, line: x0 + 64, billed: x0 + Math.min(box.w - margin - 74, 330), contract: null, note: x0 + Math.min(box.w - margin - 66, 340) }
      : { inv: x0 + 10, sup: x0 + 92, line: x0 + 196, billed: x0 + 452, contract: x0 + 548, note: x0 + 620 };
    const top = box.y + (box.band ? 8 : 20);
    return { box, narrow, rows, lh, margin, cols, top, size: box.band ? 10.5 : 12.5 };
  }

  const resize = (box) => { ({ w: W, h: H } = fit()); lay = layout(box); };

  function ring(cx, cy, rx, ry, p, wobble = 0) {
    if (p <= 0) return;
    ctx.beginPath();
    const a0 = -2.6, sweep = Math.PI * 2.18 * p;
    for (let a = 0; a <= sweep; a += 0.08) {
      const r = 1 + 0.04 * Math.sin(a * 3 + wobble);
      ctx.lineTo(cx + Math.cos(a0 + a) * rx * r, cy + Math.sin(a0 + a) * ry * r - a * 0.6);
    }
    ctx.stroke();
  }

  function draw(t, moving) {
    const { box, rows, lh, margin, cols, top, size, narrow } = lay;
    const total = 0.6 + rows.length * ROW + 2.2 + HOLD;
    const local = moving ? t % total : t;
    const fade = moving ? clamp((local - (total - 0.8)) / 0.8) : 0;
    ctx.clearRect(0, 0, W, H);

    /* The ruling: feint lines, the red double margin, the money columns. */
    const bottom = box.y + box.h;
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.feint;
    ctx.beginPath();
    const from = Math.max(0, box.x - 40), up = top - lh * 0.6;
    for (let y = top + lh; y < bottom + lh; y += lh) { ctx.moveTo(from, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
    ctx.stroke();
    if (margin) {
      ctx.strokeStyle = C.margin;
      ctx.beginPath();
      for (const dx of [-5, 0]) { ctx.moveTo(box.x + margin + dx + 0.5, up); ctx.lineTo(box.x + margin + dx + 0.5, H); }
      ctx.stroke();
    }
    ctx.strokeStyle = C.rule;
    ctx.beginPath();
    for (const x of [cols.billed - (narrow ? 70 : 78), cols.contract ? cols.contract - 82 : null, cols.note - 6].filter(Boolean)) { ctx.moveTo(x + 0.5, up); ctx.lineTo(x + 0.5, H); }
    ctx.stroke();

    ctx.globalAlpha = 1 - fade;
    ctx.textBaseline = 'alphabetic';
    const mono = (w = 500, s = size - 1) => `${w} ${s}px "JetBrains Mono", monospace`;
    const sans = (w = 400, s = size + 0.5) => `${w} ${s}px "Archivo", sans-serif`;
    const text = (str, x, y, font, colour, align = 'left') => { ctx.font = font; ctx.fillStyle = colour; ctx.textAlign = align; ctx.fillText(str, x, y); };

    /* The heading. */
    const hy = top + lh - 9;
    const head = mono(500, box.band ? 8.5 : 9.5);
    if (margin) text('DATE', box.x + 4, hy, head, C.faint);
    text('INVOICE', cols.inv, hy, head, C.faint);
    if (cols.sup) text('SUPPLIER', cols.sup, hy, head, C.faint);
    text('LINE', cols.line, hy, head, C.faint);
    text('BILLED', cols.billed, hy, head, C.faint, 'right');
    if (cols.contract) text('CONTRACT', cols.contract, hy, head, C.faint, 'right');

    /* The lines, one at a time: written, set against the contract, then ticked or ringed. */
    rows.forEach((r, i) => {
      const start = 0.6 + i * ROW, p = (local - start) / 0.55;
      if (p <= 0) return;
      const y = top + lh * (i + 2) - 9;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y - lh, box.x + (box.w + 200) * clamp(p), lh + 8); ctx.clip();
      if (margin) text(r[0], box.x + 4, y, mono(400, size - 2), C.soft);
      text(r[1], cols.inv, y, mono(500, size - 1.5), C.ink);
      if (cols.sup) text(r[2], cols.sup, y, sans(400), C.soft);
      text(narrow ? r[3].replace('Salmon fillet', 'Salmon').replace(' order', '') : r[3], cols.line, y, sans(400), C.ink);
      text(r[4], cols.billed, y, mono(500, size - 1), C.ink, 'right');
      if (cols.contract) text(r[5], cols.contract, y, mono(400, size - 1), C.soft, 'right');
      ctx.restore();
      const v = (local - start - 0.7) / 0.45;
      if (v <= 0) return;
      if (!r[6]) {
        ctx.globalAlpha = (1 - fade) * clamp(v * 2);
        text('✓', cols.note + 6, y, sans(600, size + 2), C.green);
        ctx.globalAlpha = 1 - fade;
        return;
      }
      ctx.font = mono(500, size - 1);
      const w = ctx.measureText(r[4]).width;
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ring(cols.billed - w / 2, y - size * 0.32, w / 2 + 9, lh * 0.46, ease(clamp(v)), i);
      ctx.globalAlpha = (1 - fade) * clamp((v - 0.6) * 2);
      text(money(r[6]), cols.note + 6, y, `italic 400 ${size + 3}px "Instrument Serif", serif`, C.red);
      ctx.globalAlpha = 1 - fade;
    });

    /* The whole audit's total, written under the lines and ringed. */
    const after = 0.6 + rows.length * ROW + 0.2;
    const q = (local - after) / 0.6;
    if (q > 0) {
      const y = top + lh * (rows.length + 2) + (box.band ? 30 : 46);
      ctx.globalAlpha = (1 - fade) * clamp(q);
      ctx.strokeStyle = 'rgba(236, 235, 227, .55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const dy of [0, 3]) { ctx.moveTo(narrow ? cols.line : cols.billed - 110, y - (box.band ? 30 : 40) + dy + 0.5); ctx.lineTo(cols.note + 60, y - (box.band ? 30 : 40) + dy + 0.5); }
      ctx.stroke();
      const big = box.band ? 30 : 44;
      ctx.font = `400 ${big}px "Instrument Serif", serif`;
      const w = ctx.measureText(TOTAL).width;
      const x = narrow ? cols.line : cols.billed - w + 18;
      text(TOTAL, x, y, ctx.font, C.ink);
      text('to dispute', x + w + 10, y, `italic 400 ${big * 0.5}px "Instrument Serif", serif`, C.soft);
      text(box.band ? 'ACROSS ALL 285 INVOICES' : 'ACROSS ALL 285 INVOICES, 23 CHARGES', x, y + (box.band ? 16 : 22), mono(500, box.band ? 8.5 : 9.5), C.faint);
      ctx.strokeStyle = C.red; ctx.lineWidth = 2;
      ring(x + w / 2, y - big * 0.3, w / 2 + 14, big * 0.56, ease(clamp((local - after - 0.5) / 0.8)), 2);
    }
    ctx.globalAlpha = 1;
    return true;
  }

  return { resize, draw, still: 0.6 + ROWS.length * ROW + 2 };
}
