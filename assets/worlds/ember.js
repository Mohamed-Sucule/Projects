/* assets/worlds/ember.js — Ember's dark, lit by the pointer.

   A stone floor and four pillars, in a dark only the flame lights. The flame
   follows the pointer (without one it wanders), the pillars throw their shadows
   away from it, and eyes wait at the edge of the light, gone as soon as it
   reaches them. The ember is the game's one number, health and light at once,
   so the light shrinks as it burns down and opens again when it flares back to
   a hundred: "at 100 you can see across a room; at 20 you can see your own
   feet." Two braziers burn by the far wall. */

import { canvas, seeded, clamp } from '../worlds.js';

const DARK = '#070504';
export const BURN = 16;   // seconds from 100 down to the lowest, before it flares again
/** The ember's value over time: down from 100 to 30, then a flare back to 100. */
export const ember = (t) => {
  const p = (t % BURN) / BURN;
  return p < 0.9 ? 100 - 70 * (p / 0.9) : 30 + 70 * ((p - 0.9) / 0.1) ** 0.5;
};

export default function dark(host, env) {
  const { ctx, fit } = canvas(host);
  const room = document.createElement('canvas'), rctx = room.getContext('2d');
  const shade = document.createElement('canvas'), sctx = shade.getContext('2d');
  let W = 0, H = 0, dpr = 1, pillars = [], fires = [], eyes = [], floor = { x: 0, y: 0, w: 0, h: 0 }, tile = 28;
  let L = { x: 0, y: 0 }, aim = null, lastMove = -99, lastT = 0;
  const sparks = [];

  function build(box) {
    const rnd = seeded(41);
    tile = clamp(Math.round(Math.min(box.w, box.h) / 15), 20, 32);
    const cols = Math.ceil((box.w + 80) / tile), rows = Math.ceil((box.h + 40) / tile);
    floor = { x: Math.round(box.x + box.w / 2 - (cols * tile) / 2), y: Math.round(box.y - 10), w: cols * tile, h: rows * tile };
    const at = (fx, fy) => ({ x: floor.x + Math.round(cols * fx) * tile, y: floor.y + Math.round(rows * fy) * tile });
    const s = tile * 1.6;
    pillars = [[0.22, 0.26], [0.7, 0.24], [0.3, 0.68], [0.76, 0.66]].map(([fx, fy]) => ({ ...at(fx, fy), s }));
    fires = [[0.06, 0.9], [0.94, 0.9]].map(([fx, fy]) => ({ x: floor.x + floor.w * fx, y: floor.y + floor.h * fy }));
    eyes = [[0.04, 0.3], [0.96, 0.42], [0.5, 0.04], [0.12, 0.62], [0.88, 0.12]].map(([fx, fy], i) => ({ x: floor.x + floor.w * fx, y: floor.y + floor.h * fy, phase: rnd() * 10, i }));
    L = { x: floor.x + floor.w * 0.46, y: floor.y + floor.h * 0.5 };

    room.width = Math.round(W * dpr); room.height = Math.round(H * dpr);
    const g = rctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    /* Flagstones, each a shade of its own, with dark joints. */
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = rnd();
      const l = 11 + v * 7;
      g.fillStyle = `hsl(${186 + v * 12}, ${13 + v * 8}%, ${l}%)`;
      g.fillRect(floor.x + c * tile + 1, floor.y + r * tile + 1, tile - 2, tile - 2);
      if (v > 0.86) {   // a crack
        g.strokeStyle = 'rgba(8, 10, 11, .7)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(floor.x + c * tile + 4, floor.y + r * tile + tile * rnd()); g.lineTo(floor.x + c * tile + tile * 0.5, floor.y + r * tile + tile * 0.5); g.lineTo(floor.x + c * tile + tile - 3, floor.y + r * tile + tile * rnd()); g.stroke();
      }
    }
    g.strokeStyle = '#080b0c'; g.lineWidth = 3;
    g.strokeRect(floor.x, floor.y, floor.w, floor.h);
  }

  const resize = (box) => { ({ w: W, h: H, dpr } = fit()); shade.width = Math.round(W * dpr); shade.height = Math.round(H * dpr); build(box); };

  /* The pointer carries the flame; it is clamped to the room. */
  env.top.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const r = host.getBoundingClientRect();
    aim = { x: clamp(e.clientX - r.left, floor.x + 10, floor.x + floor.w - 10), y: clamp(e.clientY - r.top, floor.y + 10, floor.y + floor.h - 10) };
    lastMove = performance.now() / 1000;
    env.wake();
  }, { passive: true });
  env.top.addEventListener('pointerleave', () => { aim = null; });

  function shadowOf(p, reach) {
    const corners = [[p.x - p.s / 2, p.y - p.s / 2], [p.x + p.s / 2, p.y - p.s / 2], [p.x + p.s / 2, p.y + p.s / 2], [p.x - p.s / 2, p.y + p.s / 2]];
    const base = Math.atan2(p.y - L.y, p.x - L.x);
    let lo = null, hi = null;
    for (const [x, y] of corners) {
      let a = Math.atan2(y - L.y, x - L.x) - base;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (!lo || a < lo.a) lo = { a, x, y };
      if (!hi || a > hi.a) hi = { a, x, y };
    }
    const far = (q) => { const d = Math.hypot(q.x - L.x, q.y - L.y) || 1; return [q.x + ((q.x - L.x) / d) * reach, q.y + ((q.y - L.y) / d) * reach]; };
    ctx.beginPath();
    ctx.moveTo(lo.x, lo.y); ctx.lineTo(...far(lo)); ctx.lineTo(...far(hi)); ctx.lineTo(hi.x, hi.y);
    ctx.closePath();
    ctx.fill();
  }

  function flame(x, y, s, t, a = 1) {
    const sway = Math.sin(t * 6.1) * 0.14 + Math.sin(t * 13.7) * 0.05;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.4);
    glow.addColorStop(0, 'rgba(255, 190, 110, .55)'); glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = glow; ctx.fillRect(-s * 2.4, -s * 2.4, s * 4.8, s * 4.8);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.6);
    ctx.bezierCurveTo(s * 0.7, s * 0.55, s * 0.6, -s * 0.25, (sway) * s, -s * 1.25);
    ctx.bezierCurveTo(-s * 0.2, -s * 0.55, -s * 0.7, -s * 0.2, -s * 0.55, s * 0.2);
    ctx.bezierCurveTo(-s * 0.48, s * 0.5, -s * 0.2, s * 0.6, 0, s * 0.6);
    ctx.fillStyle = '#ff9d3c'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sway * s * 0.3, s * 0.15, s * 0.26, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c9'; ctx.fill();
    ctx.restore();
  }

  function draw(t, moving) {
    const box = env.box();
    const dt = clamp(t - lastT, 0, 0.1); lastT = t;
    const now = performance.now() / 1000;
    /* Where the flame goes: to the pointer, or a slow wander when there is none. */
    let target = aim && now - lastMove < 4 ? aim : null;
    if (!target) {
      const wx = floor.x + floor.w * (0.5 + 0.3 * Math.sin(t * 0.23) + 0.08 * Math.sin(t * 0.71));
      const wy = floor.y + floor.h * (0.5 + 0.26 * Math.sin(t * 0.31 + 1.2));
      target = moving ? { x: wx, y: wy } : { x: floor.x + floor.w * 0.42, y: floor.y + floor.h * 0.48 };
    }
    const follow = moving ? 1 - Math.exp(-dt * 5) : 1;
    L = { x: L.x + (target.x - L.x) * follow, y: L.y + (target.y - L.y) * follow };

    const value = moving ? ember(t) : 100;
    const breath = moving ? 1 + 0.035 * Math.sin(t * 11.3) + 0.025 * Math.sin(t * 6.7) : 1;
    const reach = Math.min(box.w, box.h) * (0.16 + 0.62 * (value / 100)) * breath;

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(room, 0, 0, W, H);

    /* Shadows away from the flame, then the pillars themselves. */
    ctx.fillStyle = 'rgba(5, 4, 3, .94)';
    for (const p of pillars) if (Math.abs(L.x - p.x) > p.s / 2 || Math.abs(L.y - p.y) > p.s / 2) shadowOf(p, Math.max(W, H));
    for (const p of pillars) {
      ctx.fillStyle = '#2f2a26'; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      ctx.fillStyle = '#3d3732'; ctx.fillRect(p.x - p.s / 2 + 3, p.y - p.s / 2 + 3, p.s - 6, p.s - 6);
      ctx.strokeStyle = 'rgba(0, 0, 0, .5)'; ctx.lineWidth = 1; ctx.strokeRect(p.x - p.s / 2 + 0.5, p.y - p.s / 2 + 0.5, p.s - 1, p.s - 1);
    }

    /* The dark: everything, less what the flame and the braziers reach. */
    const s = sctx;
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.globalCompositeOperation = 'source-over';
    s.fillStyle = DARK; s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const g = s.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0, 0, 0, ${a})`); g.addColorStop(0.28, `rgba(0, 0, 0, ${a * 0.86})`); g.addColorStop(0.66, `rgba(0, 0, 0, ${a * 0.3})`); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      s.fillStyle = g; s.fillRect(x - r, y - r, r * 2, r * 2);
    };
    hole(L.x, L.y, reach, 1);
    for (const f of fires) hole(f.x, f.y, tile * 3.2 * (moving ? 1 + 0.06 * Math.sin(t * 9 + f.x) : 1), 0.8);
    ctx.drawImage(shade, 0, 0, W, H);

    /* Warmth on top. */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const warm = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, reach * 0.8);
    warm.addColorStop(0, 'rgba(255, 140, 50, .22)'); warm.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = warm; ctx.fillRect(0, 0, W, H);
    ctx.restore();

    /* Eyes at the edge of the light, gone when it reaches them. */
    for (const e of eyes) {
      const d = Math.hypot(e.x - L.x, e.y - L.y) / reach;
      const seen = clamp((d - 0.75) / 0.35);
      const blink = moving ? (Math.sin(t * 0.9 + e.phase) > 0.985 ? 0.15 : 1) : 1;
      if (seen <= 0) continue;
      ctx.fillStyle = `rgba(255, 214, 120, ${0.85 * seen})`;
      for (const dx of [-4.5, 4.5]) { ctx.beginPath(); ctx.ellipse(e.x + dx, e.y, 2.2, 2.2 * blink, 0, 0, Math.PI * 2); ctx.fill(); }
    }

    for (const f of fires) {
      ctx.fillStyle = '#2a211b'; ctx.beginPath(); ctx.ellipse(f.x, f.y + tile * 0.22, tile * 0.42, tile * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      flame(f.x, f.y, tile * 0.3, t + f.x);
    }

    /* Embers off the flame. */
    if (moving) {
      if (sparks.length < 26 && Math.random() < 0.5) sparks.push({ x: L.x + (Math.random() - 0.5) * 8, y: L.y - 6, vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 26, life: 0, span: 0.9 + Math.random() * 1.1 });
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt; p.x += p.vx * dt + Math.sin(p.life * 7 + i) * 0.3; p.y += p.vy * dt;
        if (p.life > p.span) { sparks.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255, ${170 + 60 * (1 - p.life / p.span)}, 90, ${1 - p.life / p.span})`;
        ctx.fillRect(p.x, p.y, 1.8, 1.8);
      }
    }
    flame(L.x, L.y, tile * 0.42 * (0.75 + 0.25 * (value / 100)), t);

    /* The game's own count: the ember, health and light at once. */
    if (!box.band) {
      const x = box.x + 4, y = box.y - 22, bar = 132;
      ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255, 207, 138, .85)'; ctx.fillText('EMBER', x, y);
      ctx.fillStyle = 'rgba(255, 255, 255, .08)'; ctx.fillRect(x + 50, y - 3, bar, 6);
      const fill = ctx.createLinearGradient(x + 50, 0, x + 50 + bar, 0);
      fill.addColorStop(0, '#b4421c'); fill.addColorStop(1, '#ffb347');
      ctx.fillStyle = fill; ctx.fillRect(x + 50, y - 3, bar * (value / 100), 6);
      ctx.fillStyle = '#ffcf8a'; ctx.fillText(String(Math.round(value)), x + 58 + bar, y);
    }
    return true;
  }

  return { resize, draw, still: 0 };
}
