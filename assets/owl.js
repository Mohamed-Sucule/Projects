/* assets/owl.js — the owl who works nights.

   One owl keeps the front page company through the night, as part of it rather than stuck on
   the glass in front of it. Each scene has a perch in its scenery (PERCHES): the top of the BT
   Tower at nightfall, the top of Flurdle's third phone, the corner of the Zürich print, the top edge of
   the Covers recording, Ember's phones, the top edge of Tally's recording, a print in the lab,
   the paper at five. The owl stands on it and scrolls away with it, like anything else on the
   page.

   It flies in when the page opens, and wherever the reader stops it makes for the perch they can
   see: the scene on stage's, or, while that one is out of sight, the one beside it that is in
   sight. Each flight is a few strong wingbeats, a long glide on the air, and a landing where it
   pulls up, wings high and feet out. While the reader stays put it now and then stretches its
   wings: it drops off its perch, sweeps out over the page and round, and swings back up to land.
   Owls fly without a sound, and so does this one.

   It has moments of its own:
   - it watches the pointer, and with a mouse the firefly that follows it, which now and then it
     swoops at, and misses;
   - at Your Place it peers down at the map on the print;
   - in Ember's dark only its eyes are left, and every so often they blink and are gone;
   - in the storm it hunches, the rain runs off it, and the lightning shows it as a silhouette;
   - at five it tucks its head in and sleeps;
   - once a visit, at midnight, it crosses the moon in silhouette, wings at full span;
   - find everything in the night watch and it brings you a note.
   Poke it and its head goes right round, the way an owl's can (about 270 degrees), with a hoot if
   the sound is on. Hold it and it half-closes its eyes and leans into you.

   It is decoration: hidden from assistive technology and the keyboard, and never in the way of a
   click on anything that is the page's own. With motion off it does not fly or move: it is simply
   on the perch of the scene on stage. The note it brings is the exception, because it says
   something: that is a real dialog, labelled, focused and closed from the keyboard.

   The maths that does not need a page is exported and tested on its own (tests/owl.test.mjs):
   where on a perch it stands, the curve it flies, its wingbeat, how far it banks, how far its head
   turns, and the line it takes across the moon. */

/** The drawing is 64 × 80 units; the owl's feet are at (32, 70). */
export const SIZE = { w: 64, h: 72, footX: 32, footY: 70 };

/** Each scene's perch: an element in it, and how far along that element's top edge to stand. */
export const PERCHES = {
  /* On the top of the BT Tower, on the city along the bottom of the first screen, clear of its
     aerial. Where the city comes after the words instead of beside them it can be out of sight,
     so there it stands on the D of the name, where there is sky above it for a bird this size;
     and on a phone, where the name sits close under the clock, on the clock. */
  nightfall: {
    on: '.skyline .bt', x: 0.3,
    narrow: { at: '(max-width: 1199px)', on: 'h1', line: true, x: 0.93, y: 0.175, narrow: { on: '.hour time', glyphs: true } },
  },
  flurdle: { on: '.phones .screen:nth-of-type(3)', x: 0.7 },
  /* The print is turned 3 degrees, so its top edge falls to the right. */
  'your-place': { on: '.duo .print', x: 0.6, slope: 3 },
  covers: { on: '.frame .screen', x: 0.1 },
  /* Ember's dark comes on with its recording in the middle of the screen, so the owl waits for it on
     the phones underneath, where the dark reaches it. */
  ember: { on: '.strip .screen:nth-child(2)', x: 0.5 },
  /* Tally's recording runs off the left of the page, so the owl stands at the end of it nearest the words. */
  tally: { on: '.frame .screen', x: 0.86 },
  'small-hours': { on: '.polaroids li:first-child a', x: 0.36 },
  /* At five it sleeps on the clock. */
  'first-light': { on: '.hour time', glyphs: true },
};
const ON_THE_HOUR = { on: '.hour time', glyphs: true };

/** Where to stand on an hour: on the last figure, a little in from its right edge, on its top. */
export function standOn(rect) {
  return { x: rect.right - rect.width * 0.13, y: rect.top + rect.height * 0.14 };
}

/** Where to stand on a perch, given the box of the element it is on (or of its first line of words). */
export function perchPoint(rect, perch) {
  if (perch.line) return { x: rect.left + rect.width * perch.x, y: rect.top + rect.height * perch.y };
  if (perch.glyphs) return standOn(rect);
  const along = rect.width * perch.x;
  return { x: rect.left + along, y: rect.top + 1 + (perch.slope ? along * Math.tan((perch.slope * Math.PI) / 180) : 0) };
}

/** Whether an owl h pixels tall on a perch can be seen whole, clear of the bar along the top
    and the wire along the bottom. */
export function inView(p, view, h = 0) {
  return p.y - h > view.top + 64 && p.y < view.bottom - 16 && p.x > 24 && p.x < view.width - 24;
}

/** A flight from a to b: a quadratic curve that bows away from the straight
    line, upwards for a flight across the page and to the side for a drop down
    it, and more for a longer flight. */
export function flightPoint(a, b, t) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  let nx = dy / len, ny = -dx / len;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  const bow = Math.min(140, 30 + len * 0.22);
  const c = { x: (a.x + b.x) / 2 + nx * bow, y: (a.y + b.y) / 2 + ny * bow };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** How long a flight takes, in seconds: an owl is in no hurry. */
export const flightTime = (a, b) => Math.min(3.6, 2 + Math.hypot(b.x - a.x, b.y - a.y) / 900);

/** Ease in and out along a sine, so it pushes off, carries, and settles. */
export const glide = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

/** Wingbeats a second: a big owl's, slow and deep, not a small bird's whirr. */
export const BEAT_HZ = 2.2;

/** One wingbeat, from wings up (phase 0) round to wings up again. The downstroke is the slow,
    full one, 60% of the beat, with the hand of the wing trailing above; the upstroke is quicker,
    with the hand folded in and trailing below. The body rises as the wings come down.
    arm: the inner wing's angle above level; hand: the outer wing's angle against the inner;
    reach: how far the outer wing is spread; lift: how far the body rises, in drawing units. */
function stroke(phase) {
  const w = phase < 0.6 ? (phase / 0.6) * 0.5 : 0.5 + ((phase - 0.6) / 0.4) * 0.5;
  const a = 2 * Math.PI * w;
  return { arm: 6 + 36 * Math.cos(a), hand: 22 * Math.sin(a), reach: 1 - 0.34 * Math.max(0, -Math.sin(a)), lift: 2.4 * Math.sin(a) };
}
const blend = (p, q, e) => ({ arm: p.arm + (q.arm - p.arm) * e, hand: p.hand + (q.hand - p.hand) * e, reach: p.reach + (q.reach - p.reach) * e, lift: p.lift + (q.lift - p.lift) * e });
const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
/** Gliding: wings held out and a little up, riding the air. */
const held = (s) => ({ arm: 9 + 1.5 * Math.sin(s * 2.2), hand: -5, reach: 1, lift: 0 });
const SET = { arm: 30, hand: 0, reach: 0.8, lift: 0 };
const FLARED = { arm: 58, hand: 26, reach: 0.9, lift: -1.5 };

/** How long the landing takes, out of a flight of `total` seconds. */
export const landing = (total) => Math.min(0.7, total * 0.24);

/** The wings t seconds into a flight of `total` seconds: `beats` wingbeats to get going, then a
    glide, then (if it lands) the wings swept up and forward to stop. */
export function wingPose(t, total, beats = 2, lands = true) {
  const flap = beats / BEAT_HZ;
  const gliding = (s) => blend(beats ? stroke(0) : SET, held(s), smooth(s / 0.4));
  if (t < flap) return stroke((t * BEAT_HZ) % 1);
  const from = lands ? total - landing(total) : Infinity;
  if (t < from) return gliding(t - flap);
  return blend(gliding(Math.max(0, from - flap)), FLARED, smooth((t - from) / landing(total)));
}

/** How far it leans into a turn, in degrees, from how fast it is going sideways (pixels a second). */
export const bank = (vx) => Math.max(-12, Math.min(12, vx * 0.012));

/** Which perch to make for, from the perches in order of preference (the scene on stage's, then
    the scenes beside it): the first that can be seen; if none can, the stage's still. */
export function choosePerch(spots, seen) {
  return spots.find((s) => s && seen(s)) ?? spots[0] ?? null;
}

/** A turn out over the page and back, k of the way round (0 to 1), from a perch at `home`: it
    drops off the perch, sweeps out low to one side (`side`: 1 right, -1 left), comes round, and
    swoops back up onto the perch from below, as an owl lands. It goes about `w` out and `h` down
    at its furthest, and never above the perch, so a perch in sight keeps the whole turn in sight. */
export function loopPoint(home, k, side, w, h) {
  const u = 1 - k, a = 3 * u * u * k, b = 3 * u * k * k;
  return { x: home.x + side * w * (0.264 * a + 2.113 * b), y: home.y + h * (2.075 * a + 0.33 * b) };
}

/** How far the head turns to look at a point, in degrees: within ±40 of straight ahead. */
export function headTurn(owl, point) {
  if (!point) return 0;
  const dx = point.x - owl.x;
  const dy = point.y - (owl.y - 46);
  const deg = (Math.atan2(dx, Math.max(40, Math.abs(dy))) * 180) / Math.PI;
  return Math.max(-40, Math.min(40, deg));
}

/** Midnight: the line across the moon, from below its left to above its right, through its
    middle halfway, for a moon at (x, y) of radius r. */
export function moonPath(moon, t) {
  const a = { x: moon.x - 4 * moon.r, y: moon.y + 1.2 * moon.r };
  const b = { x: moon.x + 4 * moon.r, y: moon.y - 1 * moon.r };
  const c = { x: 2 * moon.x - (a.x + b.x) / 2, y: 2 * moon.y - (a.y + b.y) / 2 };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}
/** Its wingspan against the moon, in pixels: a little wider than the moon. */
export const moonSpan = (r) => 2.3 * r;
/** The wings run from x = -46 to x = 110 in the drawing. */
const SPAN_UNITS = 156;
const MOON_SECONDS = 4.8;

/** The box around the first line of an element's words. */
function firstLine(el) {
  const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (!node) return el.getBoundingClientRect();
  const range = document.createRange();
  range.setStart(node, node.textContent.length - node.textContent.trimStart().length);
  range.setEnd(node, node.textContent.trimEnd().length);
  const box = range.getBoundingClientRect();
  return box.width ? box : el.getBoundingClientRect();
}

/** The box around an element's own letters, not the block it sits in. */
function glyphs(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = range.getBoundingClientRect();
  return box.width ? box : el.getBoundingClientRect();
}

/* The open wing, in two parts that bend at the wrist: the arm, from the shoulder, with its
   scalloped secondaries; and the hand, with the long primaries spread like fingers. The right
   wing is the left one turned over. */
const ARM = 'M19 40C11 35 3 34 -5 35.5L-5 50Q-1 52.6 3 50.6Q7 53.4 11 51.2Q15 54 19 52.5Z';
const ARM_BARS = 'M-1 43C5 42 11 43 16 45.5M0 47.5C5 47 10 47.6 15 49';
const HAND = 'M-5 35.5C-17 32.5 -31 32.6 -46 37.6L-40.5 40.4L-45 43.2L-38.4 44L-41.2 47.6L-33.6 47.6L-35.4 51.2L-27.6 50.2L-27.4 53.4L-19.4 51.4C-13.6 51.6 -9 50.8 -5 50Z';
const HAND_BARS = 'M-38 41.4C-30 40 -20 40.4 -9 42.4M-31 46C-24 45.2 -16 45.4 -9 46.6';
const turned = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(64 - Number(x)).toFixed(2)} ${y}`);
const wing = (side, f) => `<g class="pinion ${side}"><path class="arm" d="${f(ARM)}" /><path class="bars" d="${f(ARM_BARS)}" /><g class="hand"><path d="${f(HAND)}" /><path class="bars" d="${f(HAND_BARS)}" /></g></g>`;
const SVG = `<svg viewBox="0 0 64 80" focusable="false">
  <g class="frame"><g class="lean">
  ${wing('left', (d) => d)}
  ${wing('right', turned)}
  <g class="body">
    <path class="wing left" d="M16 40C9 46 8 58 14 66C17 62 19 52 19 44Z" />
    <path class="wing right" d="M48 40C55 46 56 58 50 66C47 62 45 52 45 44Z" />
    <path class="trunk" d="M32 70C17 70 12 58 13 46C14 36 21 30 32 30C43 30 50 36 51 46C52 58 47 70 32 70Z" />
    <path class="lit" d="M38 31.5C45 34 50 40 50.5 48C51 58 46.5 67 38 69.5C43 63 45 55 44.5 47C44 40 41.5 35 38 31.5Z" />
    <path class="belly" d="M32 66C24 66 21 58 22 50C23 44 27 41 32 41C37 41 41 44 42 50C43 58 40 66 32 66Z" />
    <path class="marks" d="M27 50l2 2 2-2M33 50l2 2 2-2M30 56l2 2 2-2M24 56l2 2 2-2M36 56l2 2 2-2M27 62l2 2 2-2M33 62l2 2 2-2" />
    <path class="feet" d="M26 69.5l-2 2.5M28 69.5v3M30 69.5l1.5 2.5M34 69.5l-1.5 2.5M36 69.5v3M38 69.5l2 2.5" />
    <g class="drips"><circle cx="13.5" cy="58" r="1.1" /><circle cx="50.5" cy="56" r="1.1" /><circle cx="24" cy="69" r="1" /><circle cx="41" cy="69.5" r="1" /></g>
  </g>
  <g class="head">
    <path class="tuft left" d="M17.5 17L19 3L27.5 12.5Z" />
    <path class="tuft right" d="M46.5 17L45 3L36.5 12.5Z" />
    <path class="skull" d="M15 27C14 18 19 11.5 25 11C29 10.6 35 10.6 39 11C45 11.5 50 18 49 27C48 36 41 41 32 41C23 41 16 36 15 27Z" />
    <g class="face">
    <path class="disc" d="M32 35C30 38 26 39 23 39C17 39 14 34 14.5 28.5C15 23 19 19.5 24 19.5C28 19.5 31 22 32 25C33 22 36 19.5 40 19.5C45 19.5 49 23 49.5 28.5C50 34 47 39 41 39C38 39 34 38 32 35Z" />
    <path class="brow" d="M18.5 22.5C21 20.5 25 20 28.5 22M45.5 22.5C43 20.5 39 20 35.5 22" />
    <g class="eyes">
      <circle class="iris" cx="24" cy="28.5" r="6" /><circle class="iris" cx="40" cy="28.5" r="6" />
      <g class="pupils"><circle cx="24" cy="28.5" r="3" /><circle cx="40" cy="28.5" r="3" /></g>
      <circle class="glint" cx="25.6" cy="26.6" r="1.1" /><circle class="glint" cx="41.6" cy="26.6" r="1.1" />
      <g class="lids"><circle cx="24" cy="28.5" r="6.6" /><circle cx="40" cy="28.5" r="6.6" /></g>
    </g>
    <path class="beak" d="M30 32.5L32 37.5L34 32.5C33 31.6 31 31.6 30 32.5Z" />
    </g>
    <text class="z" x="50" y="8">z</text>
  </g>
  </g></g>
</svg>`;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function createOwl({ moving, rail, sky = null, moon = () => null, prey = null, onBit = () => {} }) {
  const el = document.createElement('div');
  el.className = 'owl';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = SVG;
  document.body.append(el);
  const frame = el.querySelector('.frame');
  const head = el.querySelector('.head');
  const pupils = el.querySelector('.pupils');
  const [pinL, pinR] = el.querySelectorAll('.pinion');
  const [handL, handR] = el.querySelectorAll('.pinion .hand');

  let scale = 1.45;
  let banked = 0;
  let pos = null;              // where its feet are, in screen pixels
  let perch = null;            // { key, at() }: the perch it is on, or the point in the air it is making for
  let scene = null;            // the scene on stage
  let flight = null;
  let errand = null;           // { scene, until }: sent ahead by the wire
  let away = false;            // off crossing the moon
  let crossing = null;         // the crossing itself: { start, moon }
  let scrolledAt = 0;          // the last time the page moved
  let landedAt = 0;
  let pointer = null;
  let gaze = null;             // something worth a look for a moment, like a shooting star
  let turned = 0;
  let last = performance.now();
  const t0 = performance.now();
  let nextBlink = t0 + 2500, nextBit = t0 + 18000, nextPeer = t0 + 4000, nextGone = t0 + 5000, nextHunt = t0 + 14000;
  let nextStretch = t0 + 11000 + Math.random() * 4000;
  const stages = [...document.querySelectorAll('.scene[data-at]')];
  let moonDone = false;
  try { moonDone = sessionStorage.getItem('night:owl-moon') === 'crossed'; } catch { /* once a page, then */ }

  const view = () => ({ top: 0, bottom: innerHeight - (rail?.classList.contains('wired') ? 104 : 0), width: innerWidth });
  const place = () => {
    el.style.transform = `translate3d(${(pos.x - SIZE.footX * scale).toFixed(1)}px, ${(pos.y - SIZE.footY * scale).toFixed(1)}px, 0) scale(${scale})`;
  };
  const later = (fn, ms) => setTimeout(fn, ms);
  const flash = (name, ms) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); later(() => el.classList.remove(name), ms); };

  /* The perch of a scene, read from the page each time, since the page moves. */
  const cache = new Map();
  function spotOf(sc) {
    if (!sc) return null;
    if (!cache.has(sc)) {
      let p = PERCHES[sc.id];
      while (p?.narrow && matchMedia(p.narrow.at ?? '(max-width: 900px)').matches) p = p.narrow;
      const on = p && sc.querySelector(p.on);
      cache.set(sc, on ? { perch: p, on } : { perch: ON_THE_HOUR, on: sc.querySelector('.hour time') });
    }
    const { perch: p, on } = cache.get(sc);
    if (!on) return null;
    return { key: sc.id, at: () => perchPoint(p.line ? firstLine(on) : p.glyphs ? glyphs(on) : on.getBoundingClientRect(), p) };
  }
  /* Whether it could stand on a perch and be seen whole, its ear tufts clear of the top bar. */
  const seeable = (spot) => inView(spot.at(), view(), SIZE.h * scale);
  /* The perch it makes for: the one it was sent to; else the scene on stage's, or, while that one is
     out of sight, a perch in sight in a scene beside it, since that is where the reader is looking. */
  function wanted() {
    if (errand && performance.now() < errand.until) return spotOf(errand.scene);
    const i = stages.indexOf(scene);
    if (i < 0) return spotOf(scene);
    return choosePerch([stages[i], stages[i + 1], stages[i - 1]].map(spotOf), seeable);
  }

  /* Off the screen, a flight starts from just past its edge, not from wherever the old perch has gone:
     above or below the perch it is making for, so it comes down (or up) into sight, not round in an
     arc out of it. */
  function edge(p, to) {
    const v = view();
    if (p.y > -40 && p.y < innerHeight + 40) return { x: Math.max(-40, Math.min(v.width + 40, p.x)), y: p.y };
    return { x: to.x + Math.max(-320, Math.min(320, p.x - to.x)), y: p.y < 0 ? -90 : innerHeight + 90 };
  }

  function takeOff(now, to, key, how = {}) {
    const from = edge(pos, to());
    const total = how.seconds ?? flightTime(from, to());
    flight = { from, to, key, start: now, total, beats: how.beats ?? (total > 3 ? 3 : 2), swoop: Boolean(how.swoop), path: how.path, pass: how.pass, then: how.then };
    perch = { key: null, at: () => pos };
    el.classList.add('flying');
    el.classList.remove('flare', 'peer', 'stroked');
  }

  /* The turn it can take from a perch at p and stay in sight: out on the roomier side, and no lower
     than the bottom of the screen. None if there is no room for one. */
  function loopFor(p) {
    const v = view(), reach = 82 * scale;   // half its open wingspan, and a little over
    const right = v.width - 12 - reach - p.x, left = p.x - 12 - reach;
    const w = Math.min(300, Math.max(right, left));
    const h = Math.min(190, v.bottom - 24 - p.y);
    if (w < 90 || h < 70) return null;
    return { side: right >= left ? 1 : -1, w, h, seconds: 2.8 + (w + h) / 600 };
  }

  /** The open wings set to a pose, in an owl or its silhouette. */
  function spread(wings, w) {
    wings.pinL.style.transform = `rotate(${w.arm.toFixed(1)}deg)`;
    wings.pinR.style.transform = `rotate(${(-w.arm).toFixed(1)}deg)`;
    wings.handL.style.transform = `rotate(${w.hand.toFixed(1)}deg) scaleX(${w.reach.toFixed(3)})`;
    wings.handR.style.transform = `rotate(${(-w.hand).toFixed(1)}deg) scaleX(${w.reach.toFixed(3)})`;
  }
  const mine = { pinL, pinR, handL, handR };

  function fly(now, dt) {
    const t = Math.min(flight.total, (now - flight.start) / 1000);
    const k = t / flight.total;
    const was = pos;
    pos = flight.path ? flight.path(glide(k)) : flightPoint(flight.from, flight.to(), glide(k));
    const vx = dt > 0 ? (pos.x - was.x) / dt : 0;
    const w = wingPose(t, flight.total, flight.beats);
    spread(mine, w);
    /* It leans into a turn gently, not at once. */
    banked += (bank(vx) - banked) * Math.min(1, dt * 3);
    frame.style.transform = `translateY(${(-w.lift).toFixed(2)}px) rotate(${banked.toFixed(1)}deg)`;
    el.classList.toggle('flare', t > flight.total - landing(flight.total));
    if (flight.pass && k >= flight.pass.at && !flight.pass.done) { flight.pass.done = true; flight.pass.run(); }
    place();
    if (k < 1) return;
    const done = flight;
    flight = null;
    banked = 0;
    perch = { key: done.key, at: done.to };
    el.classList.remove('flying', 'flare');
    frame.style.transform = '';
    if (done.swoop) { done.then?.(); return; }
    landedAt = now;
    flash('landed', 600);
    if (errand && done.key === errand.scene.id) { onBit('errand'); errand = null; }
    done.then?.();
  }

  /* ── midnight: across the moon ────────────────────────────────────── */

  let silhouette = null;
  function crossMoon(now, m) {
    moonDone = true;
    try { sessionStorage.setItem('night:owl-moon', 'crossed'); } catch { /* still only once on this page */ }
    const at = { x: m.left + m.width / 2, y: m.top + m.height / 2, r: m.width / 2 };
    const out = { x: at.x - 40, y: -90 };
    /* The moon fills while it climbs to it. */
    sky?.querySelector('.moon')?.classList.add('crossed');
    takeOff(now, () => out, 'away', { then: () => {
      away = true;
      el.classList.add('away');
      crossing = { start: performance.now(), moon: at };
      if (!silhouette) {
        silhouette = document.createElement('div');
        silhouette.className = 'owl owl-moon';
        silhouette.setAttribute('aria-hidden', 'true');
        silhouette.innerHTML = SVG;
        const disc = sky?.querySelector('.moon');
        if (disc) disc.after(silhouette); else (sky ?? document.body).append(silhouette);
      }
      silhouette.classList.add('flying', 'on');
      onBit('crossed');
    } });
  }
  function across(now) {
    const k = Math.min(1, (now - crossing.start) / (MOON_SECONDS * 1000));
    const m = crossing.moon;
    const p = moonPath(m, k);
    const s = moonSpan(m.r) / SPAN_UNITS;
    /* Two slow strokes coming in, then wings held out across the face of the moon and away. */
    const [pl, pr] = silhouette.querySelectorAll('.pinion');
    const [hl, hr] = silhouette.querySelectorAll('.pinion .hand');
    spread({ pinL: pl, pinR: pr, handL: hl, handR: hr }, wingPose(k * MOON_SECONDS, MOON_SECONDS, 2, false));
    silhouette.style.transform = `translate3d(${(p.x - 32 * s).toFixed(1)}px, ${(p.y - 46 * s).toFixed(1)}px, 0) scale(${s.toFixed(3)}) rotate(${(-9 + 6 * k).toFixed(1)}deg)`;
    silhouette.style.opacity = String(Math.min(1, k * 8, (1 - k) * 8));
    if (k < 1) return;
    crossing = null;
    silhouette.classList.remove('on');
    sky?.querySelector('.moon')?.classList.remove('crossed');
    /* Back from over the moon: it comes down to its perch from the top of the screen. */
    away = false;
    el.classList.remove('away');
    const back = { x: m.x + 50, y: -90 };
    pos = back;
    perch = { key: 'away', at: () => back };
  }

  /* ── the note, for finding everything ─────────────────────────────── */

  function dropNote(found) {
    let done = false;
    try { done = localStorage.getItem('night:owl-note') === 'given'; } catch { /* given once this visit */ }
    if (done || document.querySelector('.owl-note')) return;
    try { localStorage.setItem('night:owl-note', 'given'); } catch { /* not kept */ }
    const note = document.createElement('div');
    note.className = 'owl-note';
    note.setAttribute('role', 'dialog');
    note.setAttribute('aria-labelledby', 'owl-note-to');
    note.tabIndex = -1;
    note.innerHTML = `<p class="to" id="owl-note-to">To whoever found all ${NUMBERS[found] ?? found},</p>
      <p>that’s every secret the night keeps. I’m off to bed soon, but Mohamed is still up, and would like to hear from you.</p>
      <p class="from">the owl</p>
      <div class="ctas"><a class="go" href="#contact">Say hello</a><button type="button" class="ghost shut">Close</button></div>`;
    document.body.append(note);
    const close = () => { note.remove(); removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    note.querySelector('.shut').addEventListener('click', close);
    note.querySelector('a').addEventListener('click', close);
    addEventListener('keydown', esc);
    if (moving() && pos && note.animate) {
      const dx = pos.x - innerWidth / 2, dy = pos.y - innerHeight / 2;
      note.animate([
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.16) rotate(-24deg)`, opacity: 0.9 },
        { transform: `translate(calc(-50% + ${dx * 0.55 + 30}px), calc(-50% + ${dy * 0.5}px)) scale(.2) rotate(18deg)`, offset: 0.35 },
        { transform: `translate(calc(-50% + ${dx * 0.2 - 24}px), calc(-50% + ${dy * 0.15}px)) scale(.24) rotate(-12deg)`, offset: 0.62 },
        { transform: 'translate(-50%, -50%) scale(.3, .06) rotate(0deg)', offset: 0.8 },
        { transform: 'translate(-50%, -50%) scale(1) rotate(-1.5deg)', opacity: 1 },
      ], { duration: 1900, easing: 'cubic-bezier(.3, .1, .3, 1)' });
    }
    note.focus({ preventScroll: true });
  }

  /* ── every frame ──────────────────────────────────────────────────── */

  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!pos) settle();
    if (!pos || !perch) return;
    if (crossing) { across(now); return; }
    if (flight) { fly(now, dt); return; }
    if (away) return;

    const want = wanted();
    if (want && want.key !== perch?.key) {
      const sent = errand && now < errand.until;
      if (sent || (now - scrolledAt > 380 && seeable(want))) { takeOff(now, want.at, want.key); return; }
    }
    pos = perch.at();
    place();
    const seen = inView(pos, view(), 40 * scale);
    if (!moving() || !seen) return;

    const id = scene?.id;
    const asleep = el.classList.contains('asleep');
    const dark = document.documentElement.classList.contains('ember-dark');
    const ff = prey?.where?.() ?? null;

    /* Once a visit, at midnight, with the moon out: over the moon. */
    if (!moonDone && id === 'covers' && perch.key === 'covers' && now - scrolledAt > 900 && now - landedAt > 1400) {
      const m = moon();
      if (m && m.top > 70 && m.bottom < innerHeight * 0.6) { crossMoon(now, m); return; }
    }
    /* The firefly, close but not too close: a swoop, and a miss. */
    if (ff && !asleep && !dark && now > nextHunt) {
      nextHunt = now + 22000 + Math.random() * 26000;
      const d = Math.hypot(ff.x - pos.x, ff.y - (pos.y - 30 * scale));
      if (d > 80 && d < 340) {
        const home = perch.at, key = perch.key, aim = { x: ff.x, y: ff.y + 18 };
        /* Silent: a glide down at it, talons forward, and a slow flight home. */
        takeOff(now, () => aim, null, { seconds: 1.5, beats: 0, swoop: true,
          pass: { at: 0.82, run: () => prey.dodge?.(ff.x - pos.x, ff.y - pos.y) },
          then: () => takeOff(performance.now(), home, key, { seconds: 2.4, beats: 2 }) });
        return;
      }
    }
    /* Now and then, while the reader stays put, it stretches its wings: off its perch, out over the
       page and round, and back up to land where it was. Not asleep, in the dark, or hunched in the rain. */
    if (!asleep && !dark && !el.classList.contains('hunch') && now > nextStretch && now - scrolledAt > 2500 && now - landedAt > 3000) {
      nextStretch = now + 28000 + Math.random() * 18000;
      const turn = loopFor(pos);
      if (turn) {
        const home = perch.at, key = perch.key;
        takeOff(now, home, key, { seconds: turn.seconds, beats: 2, path: (k) => loopPoint(home(), k, turn.side, turn.w, turn.h) });
        return;
      }
    }
    if (!asleep) {
      if (now > nextBlink) {
        flash('blink', 150);
        nextBlink = now + 2600 + Math.random() * 4800;
      }
      if (now > nextBit && !el.classList.contains('spin')) {
        flash('looks', 2400);
        nextBit = now + 16000 + Math.random() * 22000;
      }
      /* Your Place: a long look down at the map it is standing on. */
      if (id === 'your-place' && now > nextPeer) {
        flash('peer', 3200);
        gaze = { at: { x: pos.x - 60, y: pos.y + 260 }, until: now + 3200 };
        nextPeer = now + 9000 + Math.random() * 6000;
      }
      /* Ember's dark: two eyes, then none, then two again. */
      if (dark && now > nextGone) {
        flash('gone', 2600);
        nextGone = now + 7000 + Math.random() * 5000;
      }
    }
    const near = (p, r) => p && Math.hypot(p.x - pos.x, p.y - (pos.y - 40 * scale)) < r;
    el.classList.toggle('alert', !asleep && (near(pointer, 170) || near(ff, 170)));
    const look = asleep ? null : gaze && now < gaze.until ? gaze.at : near(ff, 420) ? ff : pointer;
    const want2 = headTurn(pos, look);
    turned += (want2 - turned) * 0.18;
    head.style.setProperty('--tilt', `${(turned * 0.3).toFixed(2)}deg`);
    head.style.setProperty('--look', `${((turned / 40) * 3).toFixed(2)}px`);
    pupils.style.transform = `translate(${((turned / 40) * 1.6).toFixed(2)}px, ${look && look.y > pos.y ? 0.9 : -0.4}px)`;
  }

  /* Without the animation loop (motion off, or the first frame): straight to where it should be. */
  function settle() {
    const want = wanted();
    if (!want) return;
    /* Arriving, with motion on and its perch in sight, it is not simply there: it waits just off the
       screen on the moon's side, low, and flies in once the page is still, swooping up to the perch. */
    if (!pos && moving() && seeable(want)) {
      const at = want.at(), start = { x: innerWidth + 60, y: Math.min(view().bottom - 40, at.y + 180) };
      pos = start;
      perch = { key: null, at: () => start };
      place();
      return;
    }
    if (!moving() || !pos) { perch = want; flight = null; away = false; el.classList.remove('flying', 'flare', 'away'); }
    if (flight || away) return;
    pos = perch.at();
    place();
  }

  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

  /* Poked: the head goes right round and back, and a second poke in a row ruffles it.
     Held: eyes half shut, tufts down, and a lean towards you. */
  let lastPoke = 0, held = null, stroked = false;
  function poke() {
    const now = performance.now();
    if (el.classList.contains('asleep')) {
      el.classList.remove('asleep'); el.classList.add('startled');
      later(() => { el.classList.remove('startled'); if (scene?.id === 'first-light') el.classList.add('asleep'); }, 3200);
    } else if (now - lastPoke < 1600) flash('ruffle', 700);
    else if (moving()) flash('spin', 1300);
    lastPoke = now;
    onBit('owl');
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    held = setTimeout(() => {
      held = null;
      stroked = true;
      el.style.setProperty('--lean', `${e.clientX < (pos?.x ?? 0) ? -7 : 7}deg`);
      el.classList.add('stroked');
      onBit('owl');
    }, 450);
  });
  const release = (e) => {
    if (held) { clearTimeout(held); held = null; if (e.type === 'pointerup') poke(); }
    if (stroked) { stroked = false; el.classList.remove('stroked'); }
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  function resize() {
    /* Big enough to be an owl, not a speck: larger on a taller screen. */
    scale = matchMedia('(min-width: 901px)').matches ? Math.max(1.2, Math.min(1.6, innerHeight / 620)) : 1.05;
    cache.clear();
    if (pos) settle();
  }
  resize();

  return {
    el,
    /** The scene on stage changed: wear its mood, and make for its perch when the reader stops. */
    setScene(next) {
      scene = next ?? null;
      el.classList.toggle('hunch', scene?.id === 'small-hours');
      el.classList.toggle('asleep', scene?.id === 'first-light' && !el.classList.contains('startled'));
    },
    /** Send it to a scene's perch now, as the page scrolls there. */
    sendTo(next) {
      if (!next || !moving()) return;
      errand = { scene: next, until: performance.now() + 3200 };
    },
    /** Lightning: for a moment, only its outline. */
    lightning() { if (moving()) flash('struck', 260); },
    /** The night watch is complete: it flies across with a note, and drops it. */
    deliver(found) {
      if (!moving() || !pos || away || crossing) { dropNote(found); return; }
      const now = performance.now();
      const to = { x: pos.x < innerWidth / 2 ? innerWidth + 90 : -90, y: innerHeight * 0.22 };
      takeOff(now, () => to, 'away', { seconds: 3.4, beats: 2, pass: { at: 0.5, run: () => dropNote(found) } });
    },
    /** Where the owl stands on a scene's perch, in screen pixels, for things that point at it. */
    spotFor(id) { return spotOf(document.getElementById(id))?.at() ?? null; },
    /** Something worth looking at, like a shooting star. */
    lookAt(p) { gaze = { at: p, until: performance.now() + 900 }; },
    /** The page moved: it stays on its perch, which moved with it. */
    follow() { scrolledAt = performance.now(); settle(); },
    step,
    resize,
    near(x, y, r = 40) { return Boolean(pos) && !away && Math.hypot(x - pos.x, y - (pos.y - 30 * scale)) < r * (scale / 0.74); },
    info: () => ({ x: pos?.x ?? 0, y: pos?.y ?? 0, flying: Boolean(flight), perch: perch?.key ?? '', away, scale }),
  };
}
