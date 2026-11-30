/* assets/owl.js — the owl who works nights.

   One owl keeps the front page company through the night, as part of it rather than stuck on
   the glass in front of it. Each scene has a perch in its scenery (PERCHES): the clock at
   nightfall, the top of Flurdle's third phone, the corner of the Zürich print, the top edge of
   the Covers and Ember recordings, a print in the lab, the paper at five. The owl stands on it
   and scrolls away with it, like anything else on the page.

   When the next scene comes up and the reader stops there, it flies over, once: a few strong
   wingbeats, a long glide on the air, and a landing where it pulls up, wings high and feet out.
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
  nightfall: { on: '.hour time', glyphs: true },
  flurdle: { on: '.phones .screen:nth-of-type(3)', x: 0.7 },
  /* The print is turned 3 degrees, so its top edge falls to the right. */
  'your-place': { on: '.duo .print', x: 0.6, slope: 3 },
  covers: { on: '.frame .screen', x: 0.1 },
  /* Ember's dark comes on with its recording in the middle of the screen, so the owl waits for it on
     the phones underneath, where the dark reaches it. */
  ember: { on: '.strip .screen:nth-child(2)', x: 0.5 },
  'small-hours': { on: '.polaroids li:first-child a', x: 0.76 },
  /* At five it sleeps on the clock. */
  'first-light': { on: '.hour time', glyphs: true },
};
const ON_THE_HOUR = { on: '.hour time', glyphs: true };

/** Where to stand on an hour: on the last figure, a little in from its right edge, on its top. */
export function standOn(rect) {
  return { x: rect.right - rect.width * 0.13, y: rect.top + rect.height * 0.14 };
}

/** Where to stand on a perch, given the box of the element it is on. */
export function perchPoint(rect, perch) {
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

/** How long a flight takes, in seconds: long enough to see the glide, never dawdling. */
export const flightTime = (a, b) => Math.min(2.2, 1 + Math.hypot(b.x - a.x, b.y - a.y) / 1100);

/** Ease in and out, so it pushes off and lands. */
export const glide = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** The parts of a flight: the wingbeats end here, and here it starts to pull up and land. */
export const BEATS = 0.36, FLARE = 0.8;

/** How high the wings are, in degrees above level, a share k of the way through a flight:
    a few full strokes to get up, then held out to glide, then raised high to land. */
export function wingAngle(k, strokes = 3) {
  if (k < BEATS) return 6 + 28 * Math.cos((2 * Math.PI * (strokes + 0.25) * k) / BEATS);
  if (k < FLARE) return 6 + 3 * Math.sin(((k - BEATS) / (FLARE - BEATS)) * Math.PI * 4);
  const f = (k - FLARE) / (1 - FLARE);
  return 6 + 52 * f * f * (3 - 2 * f);
}

/** How far it leans into a turn, in degrees, from how fast it is going sideways (pixels a second). */
export const bank = (vx) => Math.max(-16, Math.min(16, vx * 0.018));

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
/** The wings run from x = -43 to x = 107 in the drawing. */
const SPAN_UNITS = 150;
const MOON_SECONDS = 4.2;

/** The box around an element's own letters, not the block it sits in. */
function glyphs(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = range.getBoundingClientRect();
  return box.width ? box : el.getBoundingClientRect();
}

const PINION = 'M19 41C9 33 -9 30 -31 34C-37 35 -41 38 -43 41L-37 42.2L-40 45.4L-33.6 45.6L-35.6 49.2L-28.6 48.6L-29.6 52.4L-22.4 51.2C-12 52.6 4 53 19 53Z';
const BARS = 'M-21 39.5C-12 38.4 0 38.6 10 40.6M-25 44.6C-14 43.6 -2 43.8 9 45.6';
const SVG = `<svg viewBox="0 0 64 80" focusable="false">
  <g class="frame"><g class="lean">
  <g class="pinion left"><path d="${PINION}" /><path class="bars" d="${BARS}" /></g>
  <g class="pinion right"><g transform="matrix(-1 0 0 1 64 0)"><path d="${PINION}" /><path class="bars" d="${BARS}" /></g></g>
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

  let scale = 1.2;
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
      const p = PERCHES[sc.id];
      const on = p && sc.querySelector(p.on);
      cache.set(sc, on ? { perch: p, on } : { perch: ON_THE_HOUR, on: sc.querySelector('.hour time') });
    }
    const { perch: p, on } = cache.get(sc);
    if (!on) return null;
    return { key: sc.id, at: () => perchPoint(p.glyphs ? glyphs(on) : on.getBoundingClientRect(), p) };
  }
  const wanted = () => spotOf(errand && performance.now() < errand.until ? errand.scene : scene);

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
    const dur = (how.seconds ?? flightTime(from, to())) * 1000;
    flight = { from, to, key, start: now, dur, strokes: how.strokes ?? (dur > 1500 ? 3 : 2), swoop: Boolean(how.swoop), pass: how.pass, then: how.then };
    perch = { key: null, at: () => pos };
    el.classList.add('flying');
    el.classList.remove('flare', 'peer', 'stroked');
  }

  function fly(now, dt) {
    const k = Math.min(1, (now - flight.start) / flight.dur);
    const was = pos;
    pos = flightPoint(flight.from, flight.to(), flight.swoop ? k : glide(k));
    const vx = dt > 0 ? (pos.x - was.x) / dt : 0;
    const wing = flight.swoop ? wingAngle(Math.min(k * 0.6, 0.35), 1) : wingAngle(k, flight.strokes);
    pinL.style.transform = `rotate(${wing.toFixed(1)}deg)`;
    pinR.style.transform = `rotate(${(-wing).toFixed(1)}deg)`;
    frame.style.transform = `rotate(${bank(vx).toFixed(1)}deg)`;
    el.classList.toggle('flare', !flight.swoop && k > FLARE);
    if (flight.pass && k >= flight.pass.at && !flight.pass.done) { flight.pass.done = true; flight.pass.run(); }
    place();
    if (k < 1) return;
    const done = flight;
    flight = null;
    perch = { key: done.key, at: done.to };
    el.classList.remove('flying', 'flare');
    frame.style.transform = '';
    if (done.swoop) { done.then?.(); return; }
    landedAt = now;
    flash('landed', 500);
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
    /* Two strokes coming in, a glide across the face, two strokes going. */
    const wing = k < 0.3 ? 6 + 26 * Math.cos((2 * Math.PI * 2.25 * k) / 0.3) : k < 0.7 ? 5 + 2 * Math.sin(k * 20) : 6 + 26 * Math.cos((2 * Math.PI * 2.25 * (k - 0.7)) / 0.3);
    const [l, r] = silhouette.querySelectorAll('.pinion');
    l.style.transform = `rotate(${wing.toFixed(1)}deg)`;
    r.style.transform = `rotate(${(-wing).toFixed(1)}deg)`;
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
      if (sent || (now - scrolledAt > 380 && inView(want.at(), view(), 80 * scale))) { takeOff(now, want.at, want.key); return; }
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
        takeOff(now, () => aim, null, { seconds: 0.62, strokes: 1, swoop: true,
          pass: { at: 0.72, run: () => prey.dodge?.(ff.x - pos.x, ff.y - pos.y) },
          then: () => takeOff(performance.now(), home, key, { seconds: 0.9, strokes: 2 }) });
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
    /* Big on a big screen; on a short one, small enough to stand on the first hour clear of the bar. */
    scale = matchMedia('(min-width: 901px)').matches ? Math.max(0.9, Math.min(1.2, innerHeight / 760)) : 0.84;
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
      takeOff(now, () => to, 'away', { seconds: 2.4, strokes: 3, pass: { at: 0.48, run: () => dropNote(found) } });
    },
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
