/* assets/site.js — the little the pages need from a script.

   The night is drawn without it (assets/scene.mjs writes it into the page), so
   all this does is look after motion: the wind can be turned off and stays
   off, everything keeps still while the first screen is out of sight, and the
   recordings play only while they can be seen. With less motion asked for,
   none of it starts. */

const still = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const wind = document.querySelector('.wind');
const KEY = 'ms:wind';

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private window: the choice lasts this visit */ } };

function setWind(on, keep) {
  if (!hero || !wind) return;
  hero.classList.toggle('still', !on);
  wind.dataset.on = String(on);
  wind.querySelector('span').textContent = on ? 'Pause the wind' : 'Let the wind blow';
  if (keep) write(on ? 'on' : 'off');
}

if (wind) {
  setWind(read() !== 'off', false);
  wind.addEventListener('click', () => setWind(wind.dataset.on !== 'true', true));
}

/* Nothing moves where nobody is looking. */
if (hero && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => hero.classList.toggle('asleep', !entry.isIntersecting)).observe(hero);
}

/* Recordings play while at least half of one is on screen, and never with less motion asked for. */
const videos = [...document.querySelectorAll('video')];
if (videos.length && 'IntersectionObserver' in window) {
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && !still.matches) target.play().catch(() => {});
      else target.pause();
    }
  }, { threshold: 0.5 });
  videos.forEach((v) => watch.observe(v));
  still.addEventListener?.('change', () => { if (still.matches) videos.forEach((v) => v.pause()); });
}
