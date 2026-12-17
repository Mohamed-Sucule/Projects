/* assets/worlds/flurdle.js — Fireline, Flurdle's fire puzzle, playing itself.

   A map of hexes: dry grass that burns in one turn, forest in two, wet meadow
   in three, and water and rock that never burn. A fire starts in the west and
   spreads a turn at a time, each cell numbered with the turns until it gets
   there, as in the game, and the red line is its edge now. East of the river a
   line has been cut across the only ford, so the farm beyond it never burns:
   when the fire has done all it can, the ground it could not reach is outlined
   in green and counted. Then the map clears and another fire starts. */

import { canvas, seeded, clamp } from '../worlds.js';

export const TURN = 0.62;        // seconds a turn takes
const CALM = 0.9;                // before the first spark
const HOLD = 3.6;                // the saved ground, held
const FADE = 0.9;
export const COST = { grass: 1, forest: 2, meadow: 3 };
const LOOK = {
  grass: '#6c693c', forest: '#33593f', meadow: '#2a5350', water: '#1b3749', rock: '#47433f',
  cut: '#5a4330', farm: '#6c693c', burnt: '#1d1613', ash: '#3e322a',
};

/** Fire's arrival, in turns, at every cell it can reach: Dijkstra over the
 *  map, entering a cell costing its burn time. Unreachable cells get Infinity. */
export function arrivals(cells, start) {
  const at = cells.map(() => Infinity);
  at[start] = 0;
  const open = [[0, start]];
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [d, i] = open.splice(k, 1)[0];
    if (d > at[i]) continue;
    for (const j of cells[i].near) {
      const c = COST[cells[j].kind];
      if (!c) continue;
      if (d + c < at[j]) { at[j] = d + c; open.push([d + c, j]); }
    }
  }
  return at;
}

const HEX = [...Array(6)].map((_, i) => [Math.cos((Math.PI / 3) * i - Math.PI / 2), Math.sin((Math.PI / 3) * i - Math.PI / 2)]);
const hex = (ctx, x, y, r) => {
  ctx.beginPath();
  for (const [dx, dy] of HEX) ctx.lineTo(x + dx * r, y + dy * r);
  ctx.closePath();
};

export default function fireline(host, env) {
  const { ctx, fit } = canvas(host);
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d');
  let W = 0, H = 0, R = 20, cells = [], at = [], start = 0, saved = 0, lastTurn = 0, cut = [], round = 0, began = 0, dpr = 1;
  let index = new Map();

  /* One map: terrain from a few slow waves, a river down the east with one
     ford, the ford cut, a farm behind it and a fire set in the west. */
  function build(seed) {
    const box = env.box();
    const rnd = seeded(seed);
    R = clamp(Math.min(box.w / 19, box.h / 12), 15, 27);
    const w = Math.sqrt(3) * R, rowH = 1.5 * R;
    const cols = Math.ceil(W / w) + 2, rows = Math.ceil(H / rowH) + 2;
    const waves = [...Array(4)].map(() => [rnd() * 0.03 + 0.008, rnd() * 0.03 + 0.008, rnd() * 6.3]);
    const wet = [...Array(3)].map(() => [rnd() * 0.02 + 0.006, rnd() * 0.02 + 0.006, rnd() * 6.3]);
    const field = (x, y, f) => f.reduce((s, [a, b, p]) => s + Math.sin(x * a + y * b + p), 0) / f.length;
    const riverX = (y) => box.x + box.w * (0.66 + 0.05 * Math.sin(y * 0.011 + seed));
    const fordY = box.y + box.h * (0.42 + rnd() * 0.16);
    cells = [];
    index = new Map();
    for (let r = -1; r < rows; r++) for (let c = -1; c < cols; c++) {
      const x = c * w + (r & 1 ? w / 2 : 0), y = r * rowH;
      const inside = x > box.x - w * 0.2 && x < box.x + box.w + w * 0.2 && y > box.y - rowH * 0.2 && y < box.y + box.h + rowH * 0.2;
      let kind = field(x, y, waves) > 0.18 ? 'forest' : field(x, y, wet) > 0.42 ? 'meadow' : 'grass';
      if (Math.abs(x - riverX(y)) < w * 0.62) kind = Math.abs(y - fordY) < rowH * 1.1 ? 'cut' : 'water';
      index.set(`${c},${r}`, cells.length);
      cells.push({ c, r, x, y, kind, inside, near: [], seed: rnd() });
    }
    /* A rocky outcrop or two in the west. */
    for (let k = 0; k < 2; k++) {
      const ox = box.x + box.w * (0.15 + rnd() * 0.3), oy = box.y + box.h * (0.15 + rnd() * 0.7);
      for (const cell of cells) if (Math.hypot(cell.x - ox, cell.y - oy) < R * (1.4 + rnd() * 0.5) && cell.kind !== 'cut') cell.kind = 'rock';
    }
    for (const cell of cells) {
      const odd = cell.r & 1;
      const steps = odd ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
      for (const [dc, dr] of steps) {
        const j = index.get(`${cell.c + dc},${cell.r + dr}`);
        if (j !== undefined && cells[j].inside && cell.inside) cell.near.push(j);
      }
    }
    /* The farm: two cells across the ford, a house and a barn. */
    const pick = (x, y, ok) => cells.filter((c) => c.inside && ok(c)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    const house = pick(riverX(fordY) + w * 2.4, fordY - rowH, (c) => c.kind !== 'water' && c.kind !== 'cut');
    if (house) { house.kind = 'grass'; house.farm = 'house'; }
    const barn = pick(riverX(fordY) + w * 2.6, fordY + rowH * 1.6, (c) => c.kind !== 'water' && c.kind !== 'cut' && c !== house);
    if (barn) { barn.kind = 'grass'; barn.farm = 'barn'; }
    const fire = pick(box.x + box.w * 0.2, box.y + box.h * (0.3 + rnd() * 0.4), (c) => c.kind === 'grass' && !c.farm);
    start = cells.indexOf(fire);
    at = arrivals(cells, start);
    saved = cells.filter((c, i) => c.inside && COST[c.kind] && at[i] === Infinity).length;
    lastTurn = Math.max(...at.filter(Number.isFinite));
    cut = cells.filter((c) => c.kind === 'cut' && c.inside).sort((a, b) => a.y - b.y);
    paintMap();
  }

  /* The map as it is before the fire: drawn once, then copied each frame. */
  function paintMap() {
    layer.width = Math.round(W * dpr); layer.height = Math.round(H * dpr);
    const g = lctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const cell of cells) {
      g.globalAlpha = cell.inside ? 1 : 0.2;
      hex(g, cell.x, cell.y, R - 1.3);
      g.fillStyle = LOOK[cell.kind];
      g.fill();
      glyph(g, cell);
    }
    g.globalAlpha = 1;
    /* The line, cut through the ford: a seam of cleared ground. */
    if (cut.length > 1) {
      g.strokeStyle = '#f1e7d2'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath();
      cut.forEach((c, i) => (i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y)));
      g.stroke();
      g.lineWidth = 1.6;
      for (let i = 1; i < cut.length; i++) {
        const a = cut[i - 1], b = cut[i], len = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        for (let s = 6; s < len; s += 7) {
          const x = a.x + ((b.x - a.x) * s) / len, y = a.y + ((b.y - a.y) * s) / len;
          g.beginPath(); g.moveTo(x - nx * 4, y - ny * 4); g.lineTo(x + nx * 4, y + ny * 4); g.stroke();
        }
      }
    }
  }

  function glyph(g, cell) {
    const { x, y, seed, kind } = cell, s = R / 22;
    g.lineWidth = 1.3 * s; g.lineCap = 'round'; g.lineJoin = 'round';
    if (cell.farm) {
      g.fillStyle = '#f3ece0'; g.strokeStyle = '#f3ece0';
      g.beginPath();
      if (cell.farm === 'house') { g.moveTo(x - 7 * s, y + 6 * s); g.lineTo(x - 7 * s, y - 1 * s); g.lineTo(x, y - 7 * s); g.lineTo(x + 7 * s, y - 1 * s); g.lineTo(x + 7 * s, y + 6 * s); }
      else { g.moveTo(x - 8 * s, y + 6 * s); g.lineTo(x - 8 * s, y - 2 * s); g.lineTo(x - 4 * s, y - 7 * s); g.lineTo(x + 4 * s, y - 7 * s); g.lineTo(x + 8 * s, y - 2 * s); g.lineTo(x + 8 * s, y + 6 * s); }
      g.closePath(); g.fill();
      g.fillStyle = LOOK.grass; g.fillRect(x - 2 * s, y + 1 * s, 4 * s, 5 * s);
      g.font = `600 ${Math.round(8.5 * s)}px "JetBrains Mono", monospace`;
      g.fillStyle = '#5fd39a'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('×10', x + 6 * s, y - 9 * s);
      return;
    }
    const at = (k) => [x + (((seed * 9301 * (k + 1)) % 1) - 0.5) * R * 0.95, y + (((seed * 4933 * (k + 3)) % 1) - 0.5) * R * 0.8];
    if (kind === 'grass') {
      g.strokeStyle = 'rgba(222, 201, 112, .62)';
      for (let k = 0; k < 3; k++) { const [a, b] = at(k); g.beginPath(); g.moveTo(a - 2.5 * s, b - 3 * s); g.lineTo(a, b + 1.5 * s); g.lineTo(a + 2.5 * s, b - 3 * s); g.stroke(); }
    } else if (kind === 'forest') {
      g.fillStyle = 'rgba(146, 214, 166, .72)';
      for (let k = 0; k < 3; k++) { const [a, b] = at(k); g.beginPath(); g.moveTo(a, b - 6 * s); g.lineTo(a + 4 * s, b + 3 * s); g.lineTo(a - 4 * s, b + 3 * s); g.fill(); }
    } else if (kind === 'meadow') {
      g.strokeStyle = 'rgba(138, 214, 196, .6)';
      for (let k = 0; k < 2; k++) { const [a, b] = at(k); for (const d of [-2.5, 0, 2.5]) { g.beginPath(); g.moveTo(a + d * s, b + 3 * s); g.lineTo(a + d * 1.4 * s, b - 3 * s); g.stroke(); } }
    } else if (kind === 'water') {
      g.strokeStyle = 'rgba(126, 182, 217, .55)';
      for (const d of [-3, 3]) { g.beginPath(); for (let k = -6; k <= 6; k += 1) g.lineTo(x + k * s, y + d * s + Math.sin(k * 0.9) * 1.4 * s); g.stroke(); }
    } else if (kind === 'rock') {
      g.strokeStyle = 'rgba(190, 186, 180, .6)';
      g.beginPath(); g.moveTo(x - 8 * s, y + 4 * s); g.lineTo(x - 3 * s, y - 4 * s); g.lineTo(x, y); g.lineTo(x + 3 * s, y - 5 * s); g.lineTo(x + 8 * s, y + 4 * s); g.stroke();
    }
  }

  const resize = () => {
    ({ w: W, h: H, dpr } = fit());
    build(7 + round * 31);
  };

  const length = () => CALM + (lastTurn + 3) * TURN + HOLD + FADE;

  function draw(t, moving) {
    /* A new map each time round; after a long while away, straight to a fresh one. */
    if (moving && t - began > length()) {
      began = t - began > length() * 2 ? t : began + length();
      round += 1;
      build(7 + round * 31);
    }
    const cycle = length();
    const local = moving ? t - began : t;
    const T = (local - CALM) / TURN;          // turns since the spark, fractional
    const done = clamp((local - CALM - (lastTurn + 3) * TURN) / 0.8);
    const fade = clamp((local - (cycle - FADE)) / FADE);

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.drawImage(layer, 0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const numbers = `600 ${Math.round(R * 0.62)}px "JetBrains Mono", monospace`;

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i], a = at[i];
      if (!cell.inside || !Number.isFinite(a)) continue;
      const since = T - a;
      if (since >= 0) {
        const burning = since < 2;
        ctx.globalAlpha = 1 - fade;
        hex(ctx, cell.x, cell.y, R - 1.3);
        if (burning) {
          const f = 0.5 + 0.5 * Math.sin(t * 9 + cell.seed * 40) * Math.sin(t * 5.3 + cell.seed * 13);
          ctx.fillStyle = since < 1 ? `rgb(${226 + f * 29}, ${86 + f * 70}, ${30 + f * 22})` : `rgb(${150 + f * 40}, ${48 + f * 20}, 24)`;
          ctx.fill();
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - fade) * (since < 1 ? 0.5 : 0.25) * (0.7 + 0.3 * f);
          const glow = ctx.createRadialGradient(cell.x, cell.y, 0, cell.x, cell.y, R * 1.9);
          glow.addColorStop(0, 'rgba(255, 150, 60, .9)'); glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
          ctx.fillStyle = glow; ctx.fillRect(cell.x - R * 2, cell.y - R * 2, R * 4, R * 4);
          ctx.restore();
          flame(cell.x, cell.y + R * 0.15, R * (since < 1 ? 0.5 : 0.36), t + cell.seed * 7, 1 - fade);
        } else {
          ctx.fillStyle = LOOK.burnt; ctx.fill();
          ctx.fillStyle = LOOK.ash;
          for (let k = 0; k < 4; k++) ctx.fillRect(cell.x + (((cell.seed * (k + 2) * 97) % 1) - 0.5) * R, cell.y + (((cell.seed * (k + 5) * 61) % 1) - 0.5) * R * 0.8, 1.6, 1.6);
        }
      } else if (since > -3.2 && T > -0.5) {
        /* Turns until the fire gets here, as the game numbers its cells. */
        ctx.globalAlpha = (1 - fade) * clamp((since + 3.2) * 1.5) * 0.92;
        ctx.font = numbers;
        ctx.fillStyle = '#fff4e2';
        ctx.fillText(String(Math.ceil(-since)), cell.x, cell.y + 1);
      }
    }

    /* The fire's edge now, in red: every side between ground burning and ground still to burn. */
    ctx.globalAlpha = 1 - fade;
    ctx.strokeStyle = '#ff5b3d'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < cells.length; i++) {
      const since = T - at[i];
      if (!(since >= 0 && since < 2)) continue;
      for (const j of cells[i].near) if (COST[cells[j].kind] && !(T - at[j] >= 0)) side(cells[i], cells[j]);
    }
    ctx.stroke();

    /* The spark, before it catches. */
    if (T < 0.2) flame(cells[start].x, cells[start].y + R * 0.15, R * 0.42 * clamp(local / CALM + 0.3), t, 1);

    /* All it could do: the ground it never reached, outlined in green and counted. */
    if (done > 0) {
      ctx.globalAlpha = done * (1 - fade);
      ctx.strokeStyle = '#5fd39a'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i];
        if (!c.inside || !COST[c.kind] || at[i] !== Infinity) continue;
        neighbours(c).forEach((j, k) => { if (j === -1 || !COST[cells[j].kind] || at[j] !== Infinity || !cells[j].inside) side(c, null, k); });
      }
      ctx.stroke();
      const box = env.box(), farm = cells.find((c) => c.farm === 'house') ?? cells[start];
      const lx = clamp(farm.x + R * 1.6, box.x, box.x + box.w - 70), ly = clamp(farm.y - R * 2.2, box.y + 20, box.y + box.h - 20);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5fd39a';
      ctx.font = `700 ${Math.round(R * 1.35)}px "Archivo", sans-serif`;
      ctx.fillText(`+${saved}`, lx, ly);
      ctx.font = `600 ${Math.round(R * 0.46)}px "JetBrains Mono", monospace`;
      ctx.fillText('SAVED', lx + 2, ly + R * 1.05);
    }

    /* The turn, as the game counts it, beside the picture rather than in the band. */
    const box = env.box();
    if (box.band) return true;
    ctx.globalAlpha = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255, 178, 122, .86)';
    const turn = clamp(Math.floor(T) + 1, 0, lastTurn + 2);
    ctx.fillText(T < 0 ? 'FIRELINE · WIND W →' : `TURN ${String(turn).padStart(2, '0')} · WIND W →`, box.x + box.w, box.y - 14);
    return true;
  }

  /* The six neighbours of a cell by side, -1 where the map ends. */
  function neighbours(c) {
    const odd = c.r & 1;
    const steps = odd ? [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]] : [[0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
    return steps.map(([dc, dr]) => index.get(`${c.c + dc},${c.r + dr}`) ?? -1);
  }

  /* The side two neighbouring cells share. */
  function side(a, b, k) {
    let ang;
    if (b) ang = Math.atan2(b.y - a.y, b.x - a.x);
    else { const dirs = [-60, 0, 60, 120, 180, 240].map((d) => (d * Math.PI) / 180); ang = dirs[k] ?? 0; }
    const r = R - 0.6, v1 = ang - Math.PI / 6, v2 = ang + Math.PI / 6;
    ctx.moveTo(a.x + Math.cos(v1) * r, a.y + Math.sin(v1) * r);
    ctx.lineTo(a.x + Math.cos(v2) * r, a.y + Math.sin(v2) * r);
  }

  function flame(x, y, s, t, alpha) {
    const sway = Math.sin(t * 7) * 0.12;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.55);
    ctx.bezierCurveTo(s * 0.62, s * 0.5, s * 0.6, -s * 0.2, (0.05 + sway) * s, -s * 1.05);
    ctx.bezierCurveTo(-s * 0.15, -s * 0.5, -s * 0.62, -s * 0.15, -s * 0.5, s * 0.2);
    ctx.bezierCurveTo(-s * 0.45, s * 0.45, -s * 0.2, s * 0.55, 0, s * 0.55);
    ctx.fillStyle = '#ffb347'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, s * 0.2, s * 0.22, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff1c4'; ctx.fill();
    ctx.restore();
  }

  return { resize, draw, still: CALM + 4.6 * TURN };
}
