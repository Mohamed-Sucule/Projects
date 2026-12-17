/* assets/worlds/covers.js — the Covers floor at 19:42 on a Saturday.

   The plan of Bartlett & Vine, the restaurant the app opens on, with its tables
   in the app's four colours: booked, at the door, eating and turning. The clock
   runs a minute every second and a bit, and the evening goes on: parties come in
   from the street, wait at the door and are walked to their tables, tables that
   have paid turn and empty, and the minutes against each eating table count up.
   At eight o'clock the evening starts again from 19:42. The names are the app's
   own demo bookings. */

import { canvas, clamp, ease } from '../worlds.js';

export const MINUTE = 1.25;        // seconds a minute of service takes
export const START = 19 * 60 + 42; // 19:42
const LENGTH = 19;                 // minutes before it starts again
const C = {
  booked: '#8b949e', door: '#f2c14e', eating: '#3ecf8e', turning: '#5b9cf0',
  line: '#2b3833', table: '#18201d', chair: '#222b28', ink: '#e4f1e8', soft: '#9fb2a9',
};

/* The floor, in plan units: 640 across and 400 down. */
const PLAN = { w: 640, h: 400, door: [220, -6] };
const round2 = (id, x, name, sat) => ({ id, kind: 'round', x, y: 50, r: 15, seats: [[0, -25], [0, 25]], name, sat });
const four = (id, x, y, name, sat) => ({ id, kind: 'rect', x, y, w: 50, h: 30, seats: [[-13, -26], [13, -26], [-13, 26], [13, 26]], name, sat });
export const TABLES = [
  round2(1, 52, 'Ó Briain', 93), round2(2, 120, 'Sørensen', 48), round2(3, 232, 'Ferreira', '20:00'),
  round2(4, 300, 'Villanueva', 48), round2(5, 368, 'Bello', '20:15'), round2(6, 436, 'Haugen', 78),
  four(10, 82, 158, null), four(11, 162, 158, 'Achterberg', 63), four(12, 242, 158, 'Castellanos', '19:45'),
  four(13, 82, 258, 'Whitcombe', '20:15'), four(14, 162, 258, 'Delacroix', 78), four(15, 242, 258, 'Lindqvist', '20:00'),
  { id: 20, kind: 'rect', x: 150, y: 352, w: 156, h: 30, seats: [[-56, -26], [0, -26], [56, -26], [-56, 26], [0, 26], [56, 26], [-96, 0], [96, 0]], name: 'Okonkwo', sat: 108 },
  { id: 30, kind: 'round', x: 378, y: 340, r: 27, seats: [0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * Math.PI) / 3) * 42, Math.sin((k * Math.PI) / 3) * 42]), name: null },
  { id: 31, kind: 'rect', x: 514, y: 352, w: 120, h: 28, seats: [[-45, -25], [-15, -25], [15, -25], [45, -25], [-45, 25], [-15, 25], [15, 25], [45, 25], [-76, 0], [76, 0]], name: 'Zieliński', sat: '20:00' },
  { id: 40, kind: 'rect', x: 596, y: 128, w: 30, h: 54, seats: [[-27, -13], [-27, 13], [27, -13], [27, 13]], name: 'Marchetti', sat: 33 },
  { id: 41, kind: 'rect', x: 596, y: 206, w: 30, h: 50, seats: [[-27, -12], [-27, 12], [27, -12], [27, 12]], name: 'Rahman', sat: 93 },
];

/* The evening, minute by minute from 19:42: who arrives, who pays, who leaves. */
export const EVENING = [
  { at: 0.6, table: 12, arrive: 4 },
  { at: 2.5, table: 6, turn: true },
  { at: 4.5, table: 41, turn: true },
  { at: 5.6, table: 6, leave: 2, next: { name: 'Traoré', sat: '20:30' } },
  { at: 7.2, table: 41, leave: 4, next: { name: null } },
  { at: 8.0, table: 15, arrive: 4 },
  { at: 9.5, table: 1, turn: true },
  { at: 11.5, table: 3, arrive: 2 },
  { at: 12.4, table: 1, leave: 2, next: { name: 'Sandhu', sat: '20:30' } },
  { at: 14.0, table: 31, arrive: 10 },
];

/** What a table is doing at a minute of the evening, and who is at it. */
export const WALK = 1.4;   // minutes from the street to the table

export function stateAt(table, minute) {
  let s = { name: table.name, sat: table.sat, state: !table.name ? 'empty' : typeof table.sat === 'number' ? 'eating' : 'booked', since: 0 };
  for (const e of EVENING) {
    if (e.table !== table.id || minute < e.at) continue;
    if (e.arrive) s = { ...s, state: minute < e.at + WALK ? 'door' : 'eating', sat: 0, since: e.at + WALK };
    if (e.turn) s = { ...s, state: 'turning' };
    if (e.leave) s = { ...s, ...e.next, state: e.next.name ? 'booked' : 'empty' };
  }
  return s;
}

export default function floor(host, env) {
  const { ctx, fit } = canvas(host);
  const layer = document.createElement('canvas');
  const lctx = layer.getContext('2d');
  let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0;
  const px = (x, y) => [ox + x * k, oy + y * k];

  function paintRoom() {
    layer.width = Math.round(W * dpr); layer.height = Math.round(H * dpr);
    const g = lctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    /* The door's dot grid, carried on. */
    g.fillStyle = 'rgba(228, 241, 232, .09)';
    for (let y = 14; y < H; y += 28) for (let x = 14; x < W; x += 28) { g.beginPath(); g.arc(x, y, 1.2, 0, Math.PI * 2); g.fill(); }
    g.save();
    g.translate(ox, oy); g.scale(k, k);
    g.lineWidth = 1.5 / k;
    g.fillStyle = '#0a110f'; g.strokeStyle = C.line;
    rr(g, 0, 0, PLAN.w, PLAN.h, 6); g.fill(); g.stroke();
    /* The kitchen, the bar and its stools, the pass, and a partition. */
    g.fillStyle = '#0e1614';
    g.fillRect(504, 0, 136, 86); g.strokeRect(504, 0, 136, 86);
    rr(g, 330, 104, 130, 26, 3); g.fill(); g.stroke();
    rr(g, 330, 238, 130, 22, 3); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(556, 96); g.lineTo(556, 290); g.lineWidth = 4 / k; g.strokeStyle = '#26312d'; g.stroke();
    g.lineWidth = 1.5 / k; g.strokeStyle = C.line;
    for (const [i, x] of [[1, 352], [2, 395], [3, 438]]) { g.fillStyle = C.chair; rr(g, x - 9, 146, 18, 16, 3); g.fill(); label(g, `B${i}`, x, 154, 7.5, C.soft); }
    label(g, 'KITCHEN', 572, 44, 7.5, '#6f857b', 0.3);
    label(g, 'BAR', 395, 117, 7.5, '#6f857b', 0.3);
    label(g, 'PASS', 395, 249, 7.5, '#6f857b', 0.3);
    /* The street door. */
    g.fillStyle = '#b8892f'; rr(g, 190, -5, 60, 10, 2); g.fill();
    label(g, 'STREET', 220, 0.5, 6.5, '#1b1406', 0.35);
    /* Chairs. */
    g.fillStyle = C.chair;
    for (const t of TABLES) for (const [dx, dy] of t.seats) { rr(g, t.x + dx - 6, t.y + dy - 5, 12, 10, 2.5); g.fill(); }
    g.restore();
  }

  /* Words on the plan are never smaller than they can be read at. */
  function label(g, text, x, y, size, colour, track = 0.02, least = 7.4) {
    size = Math.max(size, least / k);
    g.font = `500 ${size}px "JetBrains Mono", monospace`;
    g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = `${track * size}px`;
    g.fillText(text, x, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  const resize = (box) => {
    ({ w: W, h: H, dpr } = fit());
    const top = box.band ? 18 : 64, bottom = box.band ? 6 : 34;  // room for the clock above and the legend below
    k = Math.min(box.w / PLAN.w, (box.h - top - bottom) / PLAN.h);
    ox = box.x + (box.w - PLAN.w * k) / 2 + (box.band ? 0 : (box.w - PLAN.w * k) * 0.2);
    oy = box.y + top + (box.h - top - bottom - PLAN.h * k) / 2;
    paintRoom();
  };

  /* Where a party is on its way in: from the street, along the aisle, to the table. */
  function walk(table, p) {
    const aisle = table.y < 110 ? 98 : table.y < 210 ? 208 : 300;
    const pts = [PLAN.door, [220, 98], [220, aisle], [table.x, aisle], [table.x, table.y]];
    const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
    let d = ease(p) * lens.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i]) { const f = d / lens[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }
      d -= lens[i];
    }
    return pts[pts.length - 1];
  }

  function party(n, x, y, colour) {
    ctx.fillStyle = colour;
    const cols = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const cx = (i % cols - (cols - 1) / 2) * 7, cy = (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * 7;
      const [a, b] = px(x + cx, y + cy);
      ctx.beginPath(); ctx.arc(a, b, 2.6 * Math.max(k, 0.7), 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw(t, moving) {
    const box = env.box();
    const total = LENGTH * MINUTE;
    const local = moving ? t % total : t;
    const minute = local / MINUTE;
    const fade = clamp((local - (total - 0.6)) / 0.6);   // the last moment before eight, faded back to 19:42
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.drawImage(layer, 0, 0, W, H);
    ctx.globalAlpha = 1 - fade;

    const now = START + Math.floor(minute);
    let latest = null;
    for (const t2 of TABLES) {
      const s = stateAt(t2, minute);
      const look = { empty: [C.table, C.line], booked: [C.table, '#46524d'], door: [C.table, C.door], eating: ['rgba(62, 207, 142, .17)', C.eating], turning: ['rgba(91, 156, 240, .17)', C.turning] }[s.state];
      ctx.save();
      ctx.translate(ox, oy); ctx.scale(k, k);
      ctx.fillStyle = look[0]; ctx.strokeStyle = look[1]; ctx.lineWidth = 1.6 / k;
      if (t2.kind === 'round') { ctx.beginPath(); ctx.arc(t2.x, t2.y, t2.r, 0, Math.PI * 2); }
      else rr(ctx, t2.x - t2.w / 2, t2.y - t2.h / 2, t2.w, t2.h, 3);
      ctx.fill(); ctx.stroke();
      const tall = t2.kind === 'rect' && t2.h > t2.w;
      const big = t2.kind === 'round' ? t2.r > 20 : false;
      if (!s.name || box.band) label(ctx, String(t2.id), t2.x, t2.y, big ? 10 : 9, s.name ? C.ink : '#6f857b', 0.02, 8);
      else {
        const sub = s.state === 'eating' ? `${(typeof s.sat === 'number' ? s.sat : 0) + Math.max(0, Math.floor(minute - (s.since || 0)))}m` : s.state === 'booked' ? String(s.sat) : s.state === 'turning' ? 'paying' : 'here';
        const name = s.name.length > 9 && (t2.kind === 'round' || tall) ? s.name.slice(0, 8) + '.' : s.name;
        const gap = Math.max(5, 4.6 / k);
        label(ctx, name, t2.x, t2.y - gap, 7.6, C.ink, 0.02, 8.4);
        label(ctx, sub, t2.x, t2.y + gap, 6.6, s.state === 'eating' ? '#9fe0c2' : C.soft, 0.02, 7.4);
      }
      ctx.restore();
    }

    /* Parties on their way in and out. */
    for (const e of EVENING) {
      const table = TABLES.find((x) => x.id === e.table);
      if (e.arrive && minute >= e.at && minute < e.at + WALK) {
        const p = (minute - e.at) / WALK, [x, y] = walk(table, clamp((p - 0.25) / 0.75));
        party(e.arrive, x, y, C.door);
        latest = latest && latest.at > e.at ? latest : { at: e.at, text: `${table.name ?? 'Walk-in'}, ${e.arrive} at the door` };
      }
      if (e.leave && minute >= e.at - 1 && minute < e.at) {
        const [x, y] = walk(table, 1 - (minute - (e.at - 1)));
        party(e.leave, x, y, C.turning);
      }
      if (e.turn && minute >= e.at) latest = latest && latest.at > e.at ? latest : { at: e.at, text: `Table ${table.id} asked for the bill` };
      if (e.arrive && minute >= e.at + WALK) latest = latest && latest.at > e.at + WALK ? latest : { at: e.at + WALK, text: `${table.name} sat on ${table.id}` };
    }

    /* The clock, the day and the key, as the app's top bar has them. */
    ctx.globalAlpha = 1;
    const hh = String(Math.floor(now / 60)).padStart(2, '0'), mm = String(now % 60).padStart(2, '0');
    const left = ox, top = oy - (box.band ? 10 : 22);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    if (!box.band) {
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillStyle = C.soft;
      ctx.fillText('SATURDAY 14 MARCH', left, top - 30);
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillStyle = C.eating;
      ctx.fillText(`${hh}:${mm}`, left, top);
      const key = [['Booked', C.booked], ['At the door', C.door], ['Eating', C.eating], ['Turning', C.turning]];
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      let x = ox + PLAN.w * k;
      ctx.textAlign = 'right';
      for (const [name, colour] of key.reverse()) {
        ctx.fillStyle = C.soft; ctx.fillText(name, x, top - 2);
        x -= ctx.measureText(name).width + 9;
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, top - 5.5, 3.2, 0, Math.PI * 2); ctx.fill();
        x -= 16;
      }
      if (latest) {
        ctx.textAlign = 'right'; ctx.font = '500 10.5px "JetBrains Mono", monospace';
        const say = `${hh}:${mm}  ${latest.text}`;
        ctx.fillStyle = C.soft; ctx.fillText(say, ox + PLAN.w * k, oy + PLAN.h * k + 24);
        const w = ctx.measureText(say).width;
        ctx.fillStyle = C.eating; ctx.beginPath(); ctx.arc(ox + PLAN.w * k - w - 9, oy + PLAN.h * k + 20.5, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillStyle = C.eating;
      ctx.fillText(`${hh}:${mm}`, left, top);
      ctx.font = '500 9.5px "JetBrains Mono", monospace'; ctx.fillStyle = C.soft;
      ctx.fillText('SAT 14 MARCH', left + 54, top - 1);
    }
    return true;
  }

  return { resize, draw, still: 8.6 * MINUTE };
}
