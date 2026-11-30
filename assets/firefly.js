/* assets/firefly.js — a firefly that keeps you company.

   Your own pointer stays as it is; a firefly follows it a little behind, and
   when it is over something that can be played with it says what, in pencil:
   pull the sun, shoo the starlings, turn the moon, catch the star, open a
   project, fly to an hour. Over Ember's dark it goes out, because there the
   pointer is already the flame; in daylight a firefly would not show, so it is
   a speck of ink.

   The owl watches it, and now and then swoops at it; it always gets away.

   Only for a mouse or a pen, and only with motion on: on a touch screen there
   is no pointer to keep company, and with motion off it would be one more thing
   moving. Hidden from assistive technology: everything it says is already said
   by the thing itself. */

/** What the firefly says over an element, if anything: the first rule whose selector the element is inside. */
export const SAYS = [
  ['.sun-grip', 'pull'],
  ['.lights', 'pull'],
  ['.rail a', 'fly there'],
  ['a.screen', 'open'],
  ['.polaroids a', 'open'],
];

export function sayFor(el) {
  for (const [sel, words] of SAYS) if (el?.closest?.(sel)) return words;
  return '';
}

export function startFirefly({ moving, sky }) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const root = document.documentElement;
  const fly = document.createElement('div');
  fly.className = 'firefly';
  fly.setAttribute('aria-hidden', 'true');
  fly.innerHTML = '<i></i><span></span>';
  document.body.append(fly);
  const words = fly.querySelector('span');

  let x = -100, y = -100, tx = x, ty = y, vx = 0, vy = 0, shown = false, running = false, said = '';
  const live = () => fine.matches && moving();

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !live()) { if (shown) hide(); return; }
    tx = e.clientX; ty = e.clientY;
    if (!shown) { x = tx; y = ty; shown = true; fly.classList.add('on'); }
    /* What is under the pointer: a thing on the page, or something in the sky behind it. */
    const say = sayFor(e.target) || sky(tx, ty, e.target) || '';
    if (say !== said) { said = say; words.textContent = say; fly.classList.toggle('says', Boolean(say)); }
    wake();
  }, { passive: true });
  const hide = () => { shown = false; fly.classList.remove('on', 'says'); said = ''; };
  document.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);

  /* A spring, a little loose: it arrives just after you do and settles. */
  let last = performance.now();
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = 140, d = 18;
    vx += ((tx - x) * k - vx * d) * dt; vy += ((ty - y) * k - vy * d) * dt;
    x += vx * dt; y += vy * dt;
    const bob = Math.sin(now / 420) * 2.2;
    fly.style.transform = `translate(${(x + 14).toFixed(1)}px, ${(y + 12 + bob).toFixed(1)}px)`;
    const busy = shown && (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > 0.3 || said);
    if (busy && !document.hidden && live()) requestAnimationFrame(step); else running = false;
  }
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }
  return {
    hide,
    set day(v) { root.classList.toggle('daylight', v); },
    /** Where it is, while it is out: the owl keeps an eye on it. */
    where: () => (shown && live() ? { x: x + 14, y: y + 12 } : null),
    /** Something swooped at it: it darts away, and comes back. */
    dodge(dx, dy) {
      const len = Math.hypot(dx, dy) || 1;
      vx += (dx / len) * 1100; vy += (dy / len) * 1100 - 300;
      wake();
    },
  };
}
