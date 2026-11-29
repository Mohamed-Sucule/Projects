/* assets/whimsy.js — the constellations between projects.

   Between one project and the next, where the sky is empty, the stars join
   into the next one's emblem and are named like a star chart: the Hexagon
   before Flurdle, the Pin before Your Place, the Flame before Ember, the Owl
   before the last hour. They are drawn by the scroll bar, not a clock: the
   stars come out as the gap comes up and the lines between them join as it
   reaches the middle of the screen. They only appear where there is room for
   them, which is mostly not on a phone.

   They are decoration, hidden from assistive technology. The arithmetic is
   exported here so the tests can check it; night.js does the drawing. */

/** Where a sun's top edge would sit, in vh, for how much sun there is (1 high,
    0 set). The night has none, but the clouds still ask where it would be. */
export const sunTop = (sun) => 18 + (1 - sun) * 82;

/* ── the constellations ───────────────────────────────────────────────── */

const ring = (cx, cy, r, n, start = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos(start + (i / n) * Math.PI * 2), cy + r * Math.sin(start + (i / n) * Math.PI * 2)]);
const closed = (pts) => [...pts, pts[0]];

/** Each scene's emblem, in a unit square: lines drawn star to star, and lone stars. */
export const SHAPES = {
  ember: { name: 'the Flame', lines: [[[.5, 0], [.66, .24], [.8, .5], [.74, .8], [.5, 1], [.26, .8], [.2, .5], [.36, .3], [.5, 0]], [[.5, .48], [.62, .76], [.5, .9], [.38, .76], [.5, .48]]] },
  'your-place': { name: 'the Pin', lines: [ring(.5, .32, .26, 7).slice(1, 7), [[.28, .45], [.5, 1], [.72, .45]]] },
  flurdle: { name: 'the Hexagon', lines: [closed(ring(.5, .5, .46, 6, -Math.PI / 6))], dots: [[.5, .5]] },
  'small-hours': { name: 'the Cup', lines: [[[.24, .38], [.3, .88], [.64, .88], [.7, .38]], [[.7, .46], [.86, .52], [.68, .68]]], dots: [[.4, .22], [.5, .1], [.58, .24]] },
  covers: { name: 'the Table', lines: [[[.3, .36], [.7, .36], [.7, .64], [.3, .64], [.3, .36]]], dots: [[.5, .16], [.5, .84], [.12, .5], [.88, .5]] },
  'first-light': { name: 'the Owl', lines: [closed(ring(.32, .4, .13, 6)), closed(ring(.68, .4, .13, 6)), [[.22, .28], [.16, .04], [.38, .2]], [[.78, .28], [.84, .04], [.62, .2]], [[.2, .5], [.28, .84], [.5, .98], [.72, .84], [.8, .5]]], dots: [[.5, .56]] },
};

/** Every star in a shape once, whether it ends a line or stands alone. */
export function stars(shape) {
  const seen = new Map();
  for (const p of [...shape.lines.flat(), ...(shape.dots ?? [])]) seen.set(p.map((v) => v.toFixed(3)).join(), p);
  return [...seen.values()];
}

/** Where a constellation goes in the gap between two scenes' content (`above`
    is where the first ends and `below` where the next begins, on screen), or
    null when there is no room. `shown` is how much the gap is the one being
    looked at, 1 in the middle of the screen; the stars come out first and the
    lines join after them. */
export const ROOM = 200;
export function chartPlace(above, below, vh, vw) {
  const gap = below - above;
  if (gap < ROOM) return null;
  const mid = (above + below) / 2;
  const shown = Math.max(0, Math.min(1, 1 - Math.abs(mid - vh / 2) / (vh * 0.55)));
  if (shown === 0) return null;
  const size = Math.min(240, gap * 0.62, vw * 0.5);
  return {
    x: vw / 2, y: mid - 22, size, shown,
    stars: Math.min(1, shown * 2),
    lines: Math.max(0, Math.min(1, (shown - 0.35) / 0.45)),
    label: Math.max(0, Math.min(1, (shown - 0.5) * 2.5)),
  };
}

/** Builds the chart layer for the scenes and returns what night.js calls: measure
    when the page changes height, draw when it scrolls. */
export function startConstellations(scenes, { onDrawn } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const host = document.createElement('div');
  host.className = 'sky-chart';
  host.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS(NS, 'svg');
  host.append(svg);
  document.body.append(host);

  const charts = [];
  for (let i = 1; i < scenes.length; i++) {
    const shape = SHAPES[scenes[i].id];
    if (!shape) continue;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'c');
    for (const line of shape.lines) {
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('points', line.map(([x, y]) => `${(x * 100).toFixed(1)},${(y * 100).toFixed(1)}`).join(' '));
      pl.setAttribute('pathLength', '1');
      g.append(pl);
    }
    stars(shape).forEach(([x, y], k) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', (x * 100).toFixed(1));
      c.setAttribute('cy', (y * 100).toFixed(1));
      c.setAttribute('r', k % 3 === 0 ? '2.6' : '1.8');
      g.append(c);
    });
    svg.append(g);
    const label = document.createElement('p');
    label.className = 'name';
    label.innerHTML = `<b>${shape.name}</b><span>${scenes[i].dataset.hour} · ${scenes[i].dataset.name}</span>`;
    host.append(label);
    charts.push({ i, g, label, lines: [...g.querySelectorAll('polyline')], on: false, drawn: false, at: null, stars: stars(shape).length });
  }

  /* Where each scene's content begins and ends on the page, kept so scrolling
     only does arithmetic. */
  let spans = [];
  const measure = () => {
    spans = scenes.map((s) => {
      /* The notes in the margin count as content, so a constellation never sits on one. */
      const parts = [...(s.querySelector(':scope > .wrap') ?? s).children, ...s.querySelectorAll('.scribble')]
        .map((k) => k.getBoundingClientRect()).filter((r) => r.height > 0);
      if (!parts.length) { const r = s.getBoundingClientRect(); parts.push(r); }
      return { top: Math.min(...parts.map((r) => r.top)) + scrollY, bottom: Math.max(...parts.map((r) => r.bottom)) + scrollY };
    });
  };

  const draw = () => {
    if (!spans.length) return;
    const vh = innerHeight, vw = innerWidth, y = scrollY;
    for (const c of charts) {
      const at = chartPlace(spans[c.i - 1].bottom - y, spans[c.i].top - y, vh, vw);
      c.at = at && { ...at, above: spans[c.i - 1].bottom - y, below: spans[c.i].top - y };
      if (!at) {
        if (c.on) { c.on = false; c.g.style.display = c.label.style.display = 'none'; }
        continue;
      }
      /* Once a constellation has been drawn in full, it is told, once. */
      if (at.lines >= 1 && !c.drawn) { c.drawn = true; onDrawn?.(scenes[c.i].id, c.stars, charts.every((k) => k.drawn)); }
      if (!c.on) { c.on = true; c.g.style.display = c.label.style.display = ''; }
      c.g.setAttribute('transform', `translate(${(at.x - at.size / 2).toFixed(1)} ${(at.y - at.size / 2).toFixed(1)}) scale(${(at.size / 100).toFixed(4)})`);
      c.g.style.opacity = at.stars.toFixed(3);
      c.g.style.strokeWidth = (100 / at.size).toFixed(3); // a hairline at any size
      for (const l of c.lines) l.style.strokeDashoffset = (1 - at.lines).toFixed(3);
      c.label.style.transform = `translate(${at.x.toFixed(1)}px, ${(at.y + at.size / 2 + 8).toFixed(1)}px) translateX(-50%)`;
      c.label.style.opacity = at.label.toFixed(3);
    }
  };

  for (const c of charts) c.g.style.display = c.label.style.display = 'none';
  /** Where each constellation on the screen is, and the gap it is in (for the workshop). */
  const placed = () => charts.filter((c) => c.on && c.at).map((c) => c.at);
  return { measure, draw, placed, count: charts.length };
}
