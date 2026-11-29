/* assets/owl.js — the owl who works nights.

   One owl keeps the front page company through the night. It perches on the
   hour of whichever scene is on stage, standing on the last figure of the time
   the way a bird stands on a sign. When that hour scrolls out of sight it goes
   back to its roost (on the wire at the bottom of the screen, by the hour you
   are in, or on a branch in the corner of a phone) and when the next scene's
   hour comes up it flies there, on a curve, wings out.

   While it sits it blinks now and then and turns its head to watch the pointer.
   It has a few bits of its own: poke it and its head goes right round, the way
   an owl's can (about 270 degrees), with a hoot if the sound is on; it hunches
   up in the storm; in Ember's dark only its eyes are left; and at five in the
   morning it gets sleepy, because owls go to bed when everyone else gets up.

   It is decoration: hidden from assistive technology and the keyboard, and
   never in the way of a click on anything that is the page's own. With motion
   off it does not fly or move its head: it is simply wherever it should be.

   The maths that does not need a page is exported and tested on its own
   (tests/owl.test.mjs): where on a perch the owl stands, the curve it flies,
   how far its head turns, and which perch it wants. */

/** The drawing is 64 × 72 units; the owl's feet are at (32, 70). */
export const SIZE = { w: 64, h: 72, footX: 32, footY: 70 };

/** Where to stand on an hour: on the last figure, a little in from its right edge, on its top. */
export function standOn(rect) {
  return { x: rect.right - rect.width * 0.13, y: rect.top + rect.height * 0.14 };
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

/** How long a flight takes, in seconds: longer for further, never dawdling. */
export const flightTime = (a, b) => Math.min(1.6, 0.7 + Math.hypot(b.x - a.x, b.y - a.y) / 1400);

/** Ease in and out, so it pushes off and lands. */
export const glide = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** How far the head turns to look at a point, in degrees: within ±40 of straight ahead. */
export function headTurn(owl, point) {
  if (!point) return 0;
  const dx = point.x - owl.x;
  const dy = point.y - (owl.y - 46);
  const deg = (Math.atan2(dx, Math.max(40, Math.abs(dy))) * 180) / Math.PI;
  return Math.max(-40, Math.min(40, deg));
}

/** Where the owl wants to be: on the hour if it can be seen clear of the bars, otherwise its roost. */
export function wanted(hourRect, view) {
  if (!hourRect) return 'roost';
  const clear = hourRect.top > view.top + 64 && hourRect.bottom < view.bottom - 24 && hourRect.right > 40 && hourRect.right < view.width - 8;
  return clear ? 'hour' : 'roost';
}

/** The box around an element's own letters, not the block it sits in. */
function glyphs(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = range.getBoundingClientRect();
  return box.width ? box : el.getBoundingClientRect();
}

const SVG = `<svg viewBox="0 0 64 80" focusable="false">
  <g class="branch"><path d="M-6 71.5C10 70 40 71 70 69" /><path d="M48 70.2c4-3 8-4 12-4" /></g>
  <g class="body">
    <path class="wing left" d="M16 40C9 46 8 58 14 66C17 62 19 52 19 44Z" />
    <path class="wing right" d="M48 40C55 46 56 58 50 66C47 62 45 52 45 44Z" />
    <path class="trunk" d="M32 70C17 70 12 58 13 46C14 36 21 30 32 30C43 30 50 36 51 46C52 58 47 70 32 70Z" />
    <path class="lit" d="M38 31.5C45 34 50 40 50.5 48C51 58 46.5 67 38 69.5C43 63 45 55 44.5 47C44 40 41.5 35 38 31.5Z" />
    <path class="belly" d="M32 66C24 66 21 58 22 50C23 44 27 41 32 41C37 41 41 44 42 50C43 58 40 66 32 66Z" />
    <path class="marks" d="M27 50l2 2 2-2M33 50l2 2 2-2M30 56l2 2 2-2M24 56l2 2 2-2M36 56l2 2 2-2M27 62l2 2 2-2M33 62l2 2 2-2" />
    <path class="feet" d="M26 69.5l-2 2.5M28 69.5v3M30 69.5l1.5 2.5M34 69.5l-1.5 2.5M36 69.5v3M38 69.5l2 2.5" />
  </g>
  <g class="head">
    <path class="skull" d="M15 27C14 16 18 9 21 6L25.5 12C29.5 11 34.5 11 38.5 12L43 6C46 9 50 16 49 27C48 36 41 41 32 41C23 41 16 36 15 27Z" />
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
  </g>
</svg>`;

export function createOwl({ moving, rail, onBit = () => {} }) {
  const el = document.createElement('div');
  el.className = 'owl';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = SVG;
  document.body.append(el);
  const head = el.querySelector('.head');
  const pupils = el.querySelector('.pupils');

  let scale = 0.7;
  let pos = null;          // where its feet are, in screen pixels
  let flight = null;       // { from, start, dur, to: () => point }
  let perch = null;        // the element it stands on, or 'roost'
  let hourEl = null;       // the hour of the scene on stage
  let roostAt = () => ({ x: innerWidth - 40, y: innerHeight - 22 });
  let pointer = null;
  let gaze = null;         // something worth a look for a moment, like a shooting star
  let turned = 0;
  let nextBlink = performance.now() + 2500;
  let nextBit = performance.now() + 18000;
  let errand = null;

  const place = (p) => {
    el.style.transform = `translate3d(${(p.x - SIZE.footX * scale).toFixed(1)}px, ${(p.y - SIZE.footY * scale).toFixed(1)}px, 0) scale(${scale})`;
  };
  const target = () => {
    if (errand && performance.now() < errand.until) return { el: errand.hour, at: standOn(glyphs(errand.hour)) };
    const view = { top: 0, bottom: innerHeight - (rail?.classList.contains('wired') ? 104 : 0), width: innerWidth };
    const r = hourEl ? glyphs(hourEl) : null;
    return wanted(r, view) === 'hour' ? { el: hourEl, at: standOn(r) } : { el: 'roost', at: roostAt() };
  };

  function settle(now = performance.now()) {
    const t = target();
    el.classList.toggle('roosting', t.el === 'roost');
    if (!pos) { pos = t.at; perch = t.el; place(pos); return; }
    if (t.el !== perch) {
      perch = t.el;
      if (moving() && Math.hypot(t.at.x - pos.x, t.at.y - pos.y) > 24) {
        flight = { from: { ...pos }, start: now, dur: flightTime(pos, t.at) * 1000 };
        el.classList.add('flying');
        return;
      }
    }
    if (flight) {
      const k = Math.min(1, (now - flight.start) / flight.dur);
      pos = flightPoint(flight.from, t.at, glide(k));
      if (k >= 1) {
        flight = null;
        el.classList.remove('flying');
        if (errand && t.el === errand.hour) { onBit('errand'); errand = null; }
      }
    } else {
      pos = t.at;
    }
    place(pos);
  }

  function step(now) {
    settle(now);
    if (!moving() || flight) return;
    /* Blinking, now and then, and twice sometimes. */
    if (now > nextBlink) {
      el.classList.add('blink');
      setTimeout(() => el.classList.remove('blink'), 150);
      nextBlink = now + 2600 + Math.random() * 4800;
    }
    /* Looking about, when nobody has moved the pointer for a while. */
    if (now > nextBit && !el.classList.contains('spin')) {
      el.classList.add('looks');
      setTimeout(() => el.classList.remove('looks'), 2400);
      nextBit = now + 16000 + Math.random() * 22000;
    }
    const look = gaze && now < gaze.until ? gaze.at : pointer;
    const want = headTurn(pos, look);
    turned += (want - turned) * 0.18;
    head.style.setProperty('--tilt', `${(turned * 0.3).toFixed(2)}deg`);
    head.style.setProperty('--look', `${((turned / 40) * 3).toFixed(2)}px`);
    pupils.style.transform = `translate(${((turned / 40) * 1.6).toFixed(2)}px, ${look && look.y > pos.y ? 0.8 : -0.4}px)`;
  }

  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

  /* Poked: the head goes right round and back, and the second poke in a row ruffles it. */
  let lastPoke = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const now = performance.now();
    if (now - lastPoke < 1600) {
      el.classList.remove('ruffle'); void el.offsetWidth; el.classList.add('ruffle');
      setTimeout(() => el.classList.remove('ruffle'), 700);
    } else if (moving()) {
      el.classList.remove('spin'); void el.offsetWidth; el.classList.add('spin');
      setTimeout(() => el.classList.remove('spin'), 1300);
    }
    lastPoke = now;
    onBit('owl');
  });

  function resize() {
    scale = matchMedia('(min-width: 901px)').matches ? 0.74 : 0.56;
    if (pos) settle();
  }
  resize();

  return {
    el,
    /** The scene on stage changed: perch on its hour, and wear its mood. */
    setScene(scene) {
      hourEl = scene?.querySelector('.hour time') ?? null;
      el.classList.toggle('hunch', scene?.id === 'small-hours');
      el.classList.toggle('sleepy', scene?.id === 'first-light');
    },
    /** Where the roost is: a function, because the wire moves with the window. */
    setRoost(fn) { roostAt = fn; },
    /** Send it to a scene's hour now, as the page scrolls there. */
    sendTo(scene) {
      const hour = scene?.querySelector('.hour time');
      if (!hour || !moving()) return;
      errand = { hour, until: performance.now() + 2600 };
    },
    /** In Ember's dark, only the eyes. */
    setDark(on) { el.classList.toggle('dark', on); },
    /** Something worth looking at, like a shooting star. */
    lookAt(p) { gaze = { at: p, until: performance.now() + 900 }; },
    follow: () => settle(),
    step,
    resize,
    near(x, y, r = 40) { return Boolean(pos) && Math.hypot(x - pos.x, y - (pos.y - 26 * scale)) < r; },
    info: () => ({ x: pos?.x ?? 0, y: pos?.y ?? 0, flying: Boolean(flight), perch: perch === 'roost' ? 'roost' : 'hour', scale }),
  };
}
