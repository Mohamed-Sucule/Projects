/* assets/lights.js — the switch on the cord under the top bar.

   Pull it and the lights go out over the whole page, the way they do over
   Ember's recording when you reach it: the dark is a canvas with one soft hole
   in it, and the hole is wherever your light is: the pointer, the last place a
   finger touched, or whatever has the keyboard's focus. The top bar stays lit,
   so the switch can always be found again, and Escape puts the lights back on.
   With motion off the light does not flicker or trail; it is simply where you
   point. */

import { flicker } from './takeover.js';

export function startLights({ moving, onChange }) {
  const button = document.querySelector('.lights');
  if (!button) return null;
  const root = document.documentElement;
  const dark = document.createElement('canvas');
  dark.className = 'lightsout';
  dark.setAttribute('aria-hidden', 'true');
  document.body.append(dark);
  const ctx = dark.getContext('2d');
  const RES = 0.5;
  let W = 0, H = 0;
  const size = () => { W = innerWidth; H = innerHeight; dark.width = Math.ceil(W * RES); dark.height = Math.ceil(H * RES); };
  size();
  addEventListener('resize', () => { size(); if (out) wake(); });

  let out = false, frame = 0, running = false;
  let tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; if (out) wake(); }, { passive: true });
  addEventListener('pointerdown', (e) => { tx = e.clientX; ty = e.clientY; if (out) wake(); }, { passive: true });
  addEventListener('focusin', (e) => {
    if (!out || e.target === button) return;
    const r = e.target.getBoundingClientRect();
    tx = r.left + r.width / 2; ty = r.top + r.height / 2; wake();
  });
  addEventListener('scroll', () => { if (out) wake(); }, { passive: true });

  const t0 = performance.now();
  function draw(now) {
    const on = moving();
    const t = (now - t0) / 1000;
    const ease = on ? 0.22 : 1;
    x += (tx - x) * ease; y += (ty - y) * ease;
    const f = on ? flicker(t) : 1;
    const r = Math.max(150, Math.min(W, H) * 0.26) * f;
    ctx.clearRect(0, 0, dark.width, dark.height);
    const g = ctx.createRadialGradient(x * RES, y * RES, 0, x * RES, y * RES, r * RES);
    g.addColorStop(0, 'rgba(255, 196, 120, 0.1)');
    g.addColorStop(0.45, 'rgba(40, 24, 18, 0.25)');
    g.addColorStop(0.8, 'rgba(6, 4, 8, 0.9)');
    g.addColorStop(1, 'rgba(3, 2, 5, 0.97)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, dark.width, dark.height);
    const settling = Math.abs(tx - x) + Math.abs(ty - y) > 0.5;
    if (out && (on || settling) && !document.hidden) frame = requestAnimationFrame(draw); else running = false;
  }
  function wake() { if (!running) { running = true; frame = requestAnimationFrame(draw); } }

  function set(next) {
    out = next;
    button.setAttribute('aria-pressed', String(out));
    button.setAttribute('aria-label', out ? 'Lights on' : 'Lights out');
    root.classList.toggle('lights-out', out);
    button.classList.remove('tug'); void button.offsetWidth; button.classList.add('tug');
    if (out) wake(); else { cancelAnimationFrame(frame); running = false; }
    onChange?.(out);
  }
  button.addEventListener('click', () => set(!out));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && out) set(false); });
  return { get out() { return out; }, set, wake };
}
