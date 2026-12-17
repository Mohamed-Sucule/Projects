/* assets/skyline/skyline.mjs — Birmingham at nine at night, drawn from code.

   The first screen of the night is the city it was made in. Left to right: the
   Council House clock (showing nine), the Rotunda, the Library of Birmingham
   with its rings and gold drum, the Cube and its crown, St Martin's spire in
   front of Selfridges' discs, a slim office tower on Colmore Row, and the BT
   Tower, with the owl on top and a red light on its aerial.

   Five windows are lit for the five projects, in the order the night tells
   them, so reading the skyline left to right is reading the night: a flat in
   the Rotunda for Flurdle (a puzzle played at home), the Library's gold drum
   for Your Place (maps and places), the restaurant on top of the Cube for
   Covers, a candle in St Martin's tower for Ember, and an office still at work
   on Colmore Row for Tally.

   The drawing is one SVG file (build.mjs writes it); the five windows are real
   links laid over it in the page, at the places LIT gives, so they can glow,
   take focus and open a preview. Everything here is in the drawing's own units:
   a box VIEW.w wide and VIEW.h tall, with the ground along its bottom. */

export const VIEW = { w: 1120, h: 440 };
const G = VIEW.h;

/* Where each landmark stands. */
const BRUM = 110;
const ROTUNDA = { cx: 245, r: 36, top: 205 };
const LIBRARY = 330;
const CUBE = { x: 575, w: 70, top: 222 };
const CHURCH = { x: 716, w: 26 };
const COLMORE = { x: 930, w: 44, top: 166 };
const BT = 1056;

/** The five lit windows, in the night's order. x, y, w, h are the window's box in drawing units. */
export const LIT = [
  { id: 'flurdle', hour: '22:00', where: 'a flat in the Rotunda', x: ROTUNDA.cx + 5, y: 286, w: 11, h: 6.5 },
  { id: 'your-place', hour: '23:00', where: 'the Library’s gold drum', x: LIBRARY + 90, y: 212, w: 24, h: 9 },
  { id: 'covers', hour: '00:00', where: 'the restaurant on top of the Cube', x: CUBE.x + 6, y: CUBE.top - 12, w: CUBE.w - 12, h: 9 },
  { id: 'ember', hour: '01:00', where: 'a candle in St Martin’s tower', x: CHURCH.x + 8, y: 333, w: 10, h: 19 },
  { id: 'tally', hour: '02:00', where: 'an office on Colmore Row', x: COLMORE.x + 7, y: 196, w: 18, h: 7 },
];

/** Where the owl stands: the top of the BT Tower's crown. And the red light on its aerial. */
export const PERCH = { x: BT - 16, y: 74, w: 32 };
export const BEACON = { x: BT + 7, y: 38 };

/** A small, fast, seeded generator, so the city is the same city every time it is drawn. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (v) => Math.round(v * 10) / 10;
const rect = (x, y, w, h) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/* Three depths of silhouette against the 21:00 sky (#0d1430 at the top, #2e3561 at the horizon):
   the further away, the more of the sky's own blue it carries. The moon is up to the right, so
   every building's right-hand edge catches a little of it. */
const INK = { far: '#1b2150', mid: '#131838', near: '#0b0e24' };
const DECK = '#181d40';
const RIM = 'rgba(176, 190, 255, .17)';

export function drawSkyline() {
  const rand = seeded(2100);
  const layers = { haze: [], far: [], mid: [], near: [] };
  /* Windows are gathered by depth, colour and strength and drawn as one path each, so the file
     stays small; each depth's are drawn over its own buildings and under the nearer ones. */
  const panes = { far: new Map(), mid: new Map(), near: new Map() };
  const pane = (depth, key, d) => { const m = panes[depth]; if (!m.has(key)) m.set(key, []); m.get(key).push(d); };
  const LITS = LIT.map((l) => [l.x - 2.5, l.y - 2.5, l.x + l.w + 2.5, l.y + l.h + 2.5]);
  const clear = (x, y, w, h) => !LITS.some(([a, b, c, d]) => x < c && x + w > a && y < d && y + h > b);
  const add = (depth, d, fill) => layers[depth].push(`<path d="${d}" fill="${fill}"/>`);
  const rim = (depth, x, y, h) => add(depth, rect(x - 1.4, y, 1.4, h), RIM);

  /** A grid of windows over a box: mostly dark glass, some lit warm, a few lit cool by a screen.
      The far city's dark glass is left out: at that distance it cannot be seen. */
  function grid(x0, y0, x1, y1, { cw = 3, ch = 3.4, gx = 2.6, gy = 4.2, lit = 0.14, depth = 'mid' } = {}) {
    const strong = depth === 'far' ? 0.55 : 1;
    for (let y = y0; y + ch <= y1; y += ch + gy) {
      for (let x = x0; x + cw <= x1; x += cw + gx) {
        if (!clear(x, y, cw, ch)) continue;
        const r = rand();
        if (r < lit) pane(depth, `warm:${r1((0.45 + rand() * 0.45) * strong)}`, rect(x, y, cw, ch));
        else if (r < lit * 1.25) pane(depth, `cool:${r1((0.3 + rand() * 0.25) * strong)}`, rect(x, y, cw, ch));
        else if (depth !== 'far') pane(depth, `glass:${depth}`, rect(x, y, cw, ch));
      }
    }
  }

  /** A plain building: a block, a roof of some kind, its moonlit edge, and windows. */
  function block(depth, x, w, h, { top = null, grid: g = {} } = {}) {
    const y = G - h;
    add(depth, rect(x, y, w, h), INK[depth]);
    if (top === 'setback') add(depth, rect(x + w * 0.18, y - 9, w * 0.64, 9), INK[depth]);
    if (top === 'tank') add(depth, rect(x + w * 0.62, y - 7, 7, 7), INK[depth]);
    if (top === 'mast') add(depth, rect(x + w * 0.5 - 0.6, y - 22, 1.2, 22), INK[depth]);
    if (depth !== 'far') rim(depth, x + w, y, h);
    grid(x + 4, y + 6, x + w - 4, G - 4, { ...g, depth });
  }

  /* ── the glow of the city's own light, low behind everything ── */
  layers.haze.push(`<rect x="0" y="240" width="${VIEW.w}" height="${G - 240}" fill="url(#haze)"/>`);

  /* ── far: the rest of the city, and two cranes, because there are always cranes ── */
  let x = 0;
  while (x < VIEW.w) {
    const w = 26 + rand() * 46, h = 60 + rand() * 120;
    block('far', x, w, h, { top: rand() < 0.3 ? 'mast' : rand() < 0.5 ? 'setback' : null, grid: { lit: 0.08 } });
    x += w + rand() * 10;
  }
  const crane = (cx, top, jib, back) => {
    layers.far.push(
      `<path d="${rect(cx - 2, top, 4, G - top)}${rect(cx - back, top - 3, jib + back, 3)}M${cx - 2} ${top - 3}L${cx} ${top - 15}L${cx + 2} ${top - 3}Z${rect(cx - back, top, 9, 6)}" fill="${INK.far}"/>`,
      `<path d="M${cx} ${top - 15}L${cx + jib * 0.7} ${top - 3}M${cx} ${top - 15}L${cx - back} ${top - 3}" stroke="${INK.far}" stroke-width=".8" fill="none"/>`,
    );
    pane('far', 'red:0.9', rect(cx + jib - 2, top - 4.5, 2.2, 2.2));
  };
  crane(520, 150, 96, 30);
  crane(860, 182, 64, 22);

  /* ── mid: the landmarks ── */

  /* The Council House, and its clock, Big Brum, at nine. */
  block('mid', 24, 150, 58, { grid: { lit: 0.22, cw: 3.4, ch: 5, gy: 5 } });
  add('mid', `${rect(BRUM - 13, 300, 26, G - 300)}${rect(BRUM - 16, 296, 32, 6)}${rect(BRUM - 9, 280, 18, 16)}M${BRUM - 9} 280Q${BRUM} 262 ${BRUM + 9} 280Z${rect(BRUM - 0.6, 256, 1.2, 10)}`, INK.mid);
  rim('mid', BRUM + 13, 296, G - 296);
  layers.mid.push(
    `<circle cx="${BRUM}" cy="316" r="8.2" fill="#f4e2bb" fill-opacity=".86"/>`,
    `<circle cx="${BRUM}" cy="316" r="9.6" fill="none" stroke="#f4e2bb" stroke-opacity=".22" stroke-width="1.4"/>`,
    /* Nine o'clock: the hour hand on the nine, the minute hand on the twelve. */
    `<path d="M${BRUM} 316H${BRUM - 5.6}M${BRUM} 316V309.4" stroke="#2a2440" stroke-width="1.3" stroke-linecap="round"/>`,
  );
  grid(BRUM - 9, 336, BRUM + 9, G - 4, { lit: 0.2, cw: 3, ch: 6, gy: 7 });

  /* The Rotunda: a drum of flats, its windows crowding together towards its edges. */
  {
    const { cx, r, top } = ROTUNDA;
    add('mid', `${rect(cx - r, top, 2 * r, G - top)}${rect(cx - r - 4, top - 14, 2 * r + 8, 14)}`, 'url(#drum)');
    add('mid', `${rect(cx - r + 3, top - 18, 2 * r - 6, 4)}${rect(cx + 12, top - 30, 1.2, 12)}`, INK.mid);
    add('mid', rect(cx - r - 4, top - 14, 2 * r + 8, 1.4), RIM);
    for (let y = top - 10; y < G - 8; y += 9.2) {
      for (let a = -78; a <= 78; a += 8.6) {
        const s0 = Math.sin(((a - 3.3) * Math.PI) / 180), s1 = Math.sin(((a + 3.3) * Math.PI) / 180);
        const wx = cx + r * s0, ww = r * (s1 - s0);
        if (ww < 0.7 || !clear(wx, y, ww, 4.6)) continue;
        const q = rand();
        if (q < 0.16) pane('mid', `warm:${r1(0.5 + rand() * 0.4)}`, rect(wx, y, ww, 4.6));
        else if (q < 0.2) pane('mid', `cool:${r1(0.35 + rand() * 0.2)}`, rect(wx, y, ww, 4.6));
        else pane('mid', 'glass:mid', rect(wx, y, ww, 4.6));
      }
    }
  }

  /* The Library of Birmingham: three stacked boxes in rings of metal, gold below and silver
     above, its floors lit behind them, and the gold drum of the Shakespeare Memorial Room on top. */
  {
    const L = LIBRARY;
    add('mid', rect(L + 10, 392, 140, 48), '#0f1330');
    grid(L + 14, 398, L + 146, G - 4, { cw: 9, ch: 13, gx: 3, gy: 4, lit: 0.62 });
    for (const [bx, by, bw, bh, ring] of [[L - 5, 322, 170, 70, 'gold'], [L + 8, 262, 148, 60, 'silver'], [L + 22, 228, 110, 34, 'silver']]) {
      add('mid', rect(bx, by, bw, bh), INK.mid);
      /* A floor at a time, lit from inside, showing through the rings. */
      for (let fy = by + 5; fy < by + bh - 6; fy += 13) {
        let fx = bx + 3;
        while (fx < bx + bw - 10) {
          const fw = Math.min(14 + rand() * 40, bx + bw - 3 - fx);
          if (rand() < 0.62) add('mid', rect(fx, fy, fw, 8), `rgba(255, 207, 138, ${r1(0.08 + rand() * 0.16)})`);
          fx += fw + 2;
        }
      }
      add('mid', rect(bx, by, bw, bh), `url(#rings-${ring})`);
      rim('mid', bx + bw, by, bh);
      add('mid', rect(bx, by, bw, 1.2), 'rgba(176, 190, 255, .1)');
    }
    add('mid', `${rect(L + 86, 206, 32, 22)}M${L + 86} 206Q${L + 102} 194 ${L + 118} 206Z`, 'url(#gold)');
  }

  /* The Cube: a mosaic of panels, and its gold crown with the restaurant under it. */
  {
    const { x: bx, w: bw, top } = CUBE;
    add('mid', rect(bx, top, bw, G - top), INK.mid);
    const tones = ['#181d40', '#1e244c', '#151a38', '#232a55'];
    const tiles = tones.map(() => []);
    for (let y = top + 2; y < G - 6; y += 7) {
      let px = bx + 1;
      while (px < bx + bw - 3) {
        const pw = Math.min(5 + rand() * 12, bx + bw - 1 - px);
        tiles[Math.floor(rand() * tones.length)].push(rect(px, y, pw - 1, 6));
        if (rand() < 0.1) pane('mid', `warm:${r1(0.5 + rand() * 0.35)}`, rect(px + 1, y + 1.5, Math.min(pw - 3, 6), 3));
        px += pw;
      }
    }
    tones.forEach((t, i) => add('mid', tiles[i].join(''), t));
    add('mid', rect(bx - 2, top - 15, bw + 4, 15), '#0e1229');
    add('mid', `${rect(bx - 6, top - 19, bw + 12, 5)}${rect(bx - 6, top - 19, 3, 21)}${rect(bx + bw + 3, top - 19, 3, 21)}`, 'url(#gold)');
    rim('mid', bx + bw, top, G - top);
  }

  /* Selfridges: a soft body covered in discs, catching the moon. */
  {
    const d = 'M786 440C784 410 792 386 820 372C852 356 890 362 906 382C916 396 914 420 912 440Z';
    add('mid', d, INK.mid);
    add('mid', d, 'url(#discs)');
    add('mid', d, 'url(#moonlit)');
  }

  /* A slim office tower on Colmore Row: fins, a stepped crown, and one floor still at work. */
  {
    const { x: bx, w: bw, top } = COLMORE;
    add('mid', `${rect(bx, top, bw, G - top)}${rect(bx + 5, top - 12, bw - 10, 12)}${rect(bx + 11, top - 22, bw - 22, 10)}${rect(bx + bw / 2 - 0.6, top - 40, 1.2, 18)}`, INK.mid);
    grid(bx + 4, top + 6, bx + bw - 4, G - 6, { cw: 4, ch: 4, gx: 2, gy: 3.4, lit: 0.07 });
    const fins = [];
    for (let fx = bx + 3; fx < bx + bw - 2; fx += 6) fins.push(rect(fx, top, 0.8, G - top));
    add('mid', fins.join(''), 'rgba(150, 165, 230, .07)');
    rim('mid', bx + bw, top - 12, G - top + 12);
    rim('mid', bx + bw - 5, top - 12, 1.4);
  }

  /* The BT Tower: a concrete shaft, its stacked galleries of dishes, a crown for the owl to stand
     on and the aerial above it. */
  {
    block('mid', BT - 46, 94, 44, { grid: { lit: 0.25 } });
    add('mid', rect(BT - 15, PERCH.y + 20, 30, G - PERCH.y - 20), 'url(#shaft)');
    for (const [y, half, h] of [[96, 23, 10], [114, 28, 11], [133, 30, 12], [153, 26, 10]]) {
      add('mid', rect(BT - half, y, 2 * half, h), DECK);
      add('mid', rect(BT - half, y + h - 2, 2 * half, 2), '#0d1129');
      add('mid', rect(BT - half, y, 2 * half, 1.3), RIM);
      add('mid', `M${BT - half} ${y + 2}h-3v${h - 4}h3Z M${BT + half} ${y + 2}h3v${h - 4}h-3Z`, DECK);
      pane('mid', 'white:0.75', rect(BT + half - 4, y + h / 2 - 0.6, 1.4, 1.2));
      pane('mid', 'white:0.5', rect(BT - half + 3, y + h / 2 - 0.6, 1.4, 1.2));
    }
    add('mid', rect(PERCH.x, PERCH.y, PERCH.w, 22), DECK);
    add('mid', rect(PERCH.x, PERCH.y, PERCH.w, 1.4), RIM);
    rim('mid', PERCH.x + PERCH.w, PERCH.y, 22);
    add('mid', `${rect(BEACON.x - 1, BEACON.y, 2, PERCH.y - BEACON.y)}${rect(BEACON.x - 5, BEACON.y + 14, 10, 1.2)}${rect(BEACON.x - 4, BEACON.y + 24, 8, 1.2)}`, DECK);
  }

  /* ── near: St Martin's, and the low roofs in front ── */
  {
    const { x: tx, w: tw } = CHURCH, mid = tx + tw / 2;
    add('near', `M${tx - 40} ${G}V394L${tx - 26} 380H${tx + tw + 26}L${tx + tw + 40} 394V${G}Z${rect(tx, 318, tw, G - 318)}M${tx + 2} 318L${mid} 246L${tx + tw - 2} 318Z`, INK.near);
    add('near', `M${tx - 2} 318l2.4-9 2.4 9ZM${tx + tw - 2.8} 318l2.4-9 2.4 9Z`, INK.near);
    rim('near', tx + tw, 318, G - 318);
    add('near', `M${mid} 246L${tx + tw - 2} 318h-1.4L${mid} 252Z`, RIM);
    /* Lancet windows along the nave, faintly lit. */
    const lancets = [];
    for (let wx = tx - 30; wx < tx + tw + 30; wx += 11) if (wx + 5 < tx - 2 || wx > tx + tw + 2) lancets.push(`M${wx} 420V404Q${wx + 2.5} 398 ${wx + 5} 404V420Z`);
    add('near', lancets.join(''), 'rgba(255, 207, 138, .22)');
  }
  x = 0;
  while (x < VIEW.w) {
    const w = 30 + rand() * 50, h = 20 + rand() * 28;
    if (!(x + w > CHURCH.x - 44 && x < CHURCH.x + CHURCH.w + 44)) {
      let d = rect(x, G - h, w, h);
      if (rand() < 0.5) d += `M${r1(x)} ${r1(G - h)}L${r1(x + w / 2)} ${r1(G - h - 9)}L${r1(x + w)} ${r1(G - h)}Z`;
      if (rand() < 0.6) d += rect(x + w * 0.7, G - h - 13, 4, 13);
      add('near', d, INK.near);
      grid(x + 4, G - h + 6, x + w - 4, G - 4, { cw: 4, ch: 5, gx: 6, gy: 6, lit: 0.2, depth: 'near' });
    }
    x += w + 2 + rand() * 6;
  }

  const COLOURS = { warm: '#ffd08f', cool: '#a8bdff', red: '#ff5a4a', white: '#f2f0ff' };
  const GLASS = { mid: 'rgba(150, 165, 240, .06)', near: 'rgba(150, 165, 240, .05)' };
  const lights = (depth) => [...panes[depth]].sort(([a], [b]) => a.localeCompare(b)).map(([key, ds]) => {
    const [kind, v] = key.split(':');
    const fill = kind === 'glass' ? `fill="${GLASS[v]}"` : `fill="${COLOURS[kind]}" fill-opacity="${v}"`;
    return `<path d="${ds.join('')}" ${fill}/>`;
  }).join('\n');

  const defs = `<defs>
<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e4a7c" stop-opacity="0"/><stop offset="1" stop-color="#6a5078" stop-opacity=".45"/></linearGradient>
<linearGradient id="drum" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0e1330"/><stop offset=".38" stop-color="#151a3a"/><stop offset=".74" stop-color="#1e2552"/><stop offset=".92" stop-color="#151a3a"/><stop offset="1" stop-color="#0e1330"/></linearGradient>
<linearGradient id="shaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#10153a"/><stop offset=".62" stop-color="#1a2048"/><stop offset="1" stop-color="#252c5c"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b5330"/><stop offset=".65" stop-color="#b8924f"/><stop offset="1" stop-color="#7d6136"/></linearGradient>
<radialGradient id="moonlit" cx=".78" cy=".1" r=".9"><stop offset="0" stop-color="#b6c2ff" stop-opacity=".22"/><stop offset="1" stop-color="#b6c2ff" stop-opacity="0"/></radialGradient>
<pattern id="rings-gold" width="12" height="12" patternUnits="userSpaceOnUse"><g fill="none" stroke="#c9a45c" stroke-opacity=".5" stroke-width=".8"><circle cx="6" cy="6" r="5.4"/><circle r="5.4"/><circle cx="12" r="5.4"/><circle cy="12" r="5.4"/><circle cx="12" cy="12" r="5.4"/></g></pattern>
<pattern id="rings-silver" width="10" height="10" patternUnits="userSpaceOnUse"><g fill="none" stroke="#b5bcd6" stroke-opacity=".34" stroke-width=".7"><circle cx="5" cy="5" r="4.4"/><circle r="4.4"/><circle cx="10" r="4.4"/><circle cy="10" r="4.4"/><circle cx="10" cy="10" r="4.4"/></g></pattern>
<pattern id="discs" width="6.4" height="6.4" patternUnits="userSpaceOnUse"><circle cx="3.2" cy="3.2" r="2.3" fill="#323c78"/></pattern>
<linearGradient id="fade-x"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".15" stop-color="#fff"/></linearGradient>
<linearGradient id="fade-y" x2="0" y2="1"><stop offset=".87" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${VIEW.w}" height="${VIEW.h}"><rect width="${VIEW.w}" height="${VIEW.h}" fill="url(#fade-x)"/></mask>
<mask id="base" maskUnits="userSpaceOnUse" x="0" y="0" width="${VIEW.w}" height="${VIEW.h}"><rect width="${VIEW.w}" height="${VIEW.h}" fill="url(#fade-y)"/></mask>
</defs>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.w} ${VIEW.h}" width="${VIEW.w}" height="${VIEW.h}">
${defs}
<g mask="url(#fade)"><g mask="url(#base)">
${layers.haze.join('')}
${layers.far.join('\n')}
${lights('far')}
${layers.mid.join('\n')}
${lights('mid')}
${layers.near.join('\n')}
${lights('near')}
</g></g>
</svg>
`;
}
