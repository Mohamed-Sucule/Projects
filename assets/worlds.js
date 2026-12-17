/* assets/worlds.js — every case study opens in its project's own world.

   On the front page a project's door fills the screen with its colour. The
   case study opens on that same colour, and beside its name the project is at
   work: Fireline's fire running up against a line, a Your Place poster of
   Zürich drawing itself, the Covers floor at 19:42 on a Saturday, Ember's dark
   lit by the pointer, and Tally's ledger ringing what suppliers over-charged.
   The lab opens on its bench, one specimen of each experiment.

   All of it is decoration: hidden from assistive technology, never in the way
   of a click, and faded out before it reaches the words. It starts once the
   page has loaded, runs only while it can be seen, and when less motion is
   asked for it is drawn once and stands still. Each world is its own module in
   assets/worlds/, fetched only by the page that shows it. */

export const WORLDS = ['flurdle', 'your-place', 'covers', 'ember', 'tally', 'lab'];

/* Below this width the world is a band across the top of the page, above the
   words, rather than a picture beside them. Kept in step with assets/site.css. */
export const BAND = '(max-width: 860px)';

/** Seeded random numbers (mulberry32): a world looks the same on every visit. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };

/** A canvas filling its host at the screen's own sharpness, up to twice over. */
export function canvas(host) {
  const c = document.createElement('canvas');
  host.append(c);
  const ctx = c.getContext('2d');
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = host.clientWidth, h = host.clientHeight;
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h, dpr };
  };
  return { c, ctx, fit };
}

/** Where the world may draw its main subject, in the host's own pixels.
 *  Beside the words: from just past the widest of them to the edge of the
 *  grid, and from under the top bar to just above the facts. As a band: the
 *  band, less the top bar. */
export function measure(top, host) {
  const band = matchMedia(BAND).matches;
  const T = top.getBoundingClientRect();
  const wrap = top.querySelector('.wrap').getBoundingClientRect();
  const meta = top.querySelector('.meta');
  const pad = parseFloat(getComputedStyle(top.querySelector('.wrap')).paddingRight) || 20;
  if (band) {
    const H = host.clientHeight;
    return { band, x: pad, y: 80, w: host.clientWidth - pad * 2, h: H - 80 - 20, W: host.clientWidth, H };
  }
  let right = 0;
  for (const el of top.querySelectorAll('.wrap > :not(.meta)')) {
    const range = document.createRange();
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) right = Math.max(right, r.right);
  }
  const from = Math.max(0, right - T.left - 40);      // where the host begins: under the end of the words
  const bottom = (meta ? meta.getBoundingClientRect().top : T.bottom) - T.top;
  const x = right - T.left + 48 - from, y = 104;
  return {
    band, from, x, y,
    w: Math.max(0, wrap.right - pad - T.left - from - x),
    h: Math.max(0, bottom - 28 - y),
    W: T.width - from, H: bottom,
  };
}

async function start(top) {
  const host = document.createElement('div');
  host.className = 'world';
  host.setAttribute('aria-hidden', 'true');
  top.prepend(host);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const place = () => {
    const box = measure(top, host);
    host.style.left = box.band ? '' : `${box.from}px`;
    host.style.height = box.band ? '' : `${box.H}px`;
    return measure(top, host);
  };
  let box = place();
  let world;
  try {
    const { default: make } = await import(`./worlds/${top.dataset.world}.js`);
    world = await make(host, { top, box: () => box, still: () => still.matches, wake: () => wake() });
  } catch {
    host.remove();   // no world, and nothing else depends on one
    return;
  }

  let raf = 0, seen = false;
  const t0 = performance.now();
  const frame = (now) => {
    raf = 0;
    const moving = !still.matches;
    const more = world.draw(moving ? (now - t0) / 1000 : world.still, moving);
    if (moving && seen && more !== false) raf = requestAnimationFrame(frame);
  };
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  const resize = () => { box = place(); world.resize?.(box); wake(); };
  resize();
  new ResizeObserver(resize).observe(top);
  document.fonts?.ready.then(resize);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(host);
  still.addEventListener?.('change', wake);
  requestAnimationFrame(() => host.classList.add('on'));
}

const top = typeof document !== 'undefined' && document.querySelector('.case-top[data-world]');
if (top && WORLDS.includes(top.dataset.world)) {
  const go = () => start(top);
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}
