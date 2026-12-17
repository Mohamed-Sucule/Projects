/* assets/site.js — the little the case studies and the lab need from a script:
   recordings that play only while they can be seen, and never for someone who
   has asked for less motion; and a close-up that pans on a phone, reachable
   from the keyboard while it does. */

const still = matchMedia('(prefers-reduced-motion: reduce)');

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

/* A wide close-up pans sideways on a narrow screen. While it does, it takes the keyboard's focus,
   so it can be scrolled with the arrow keys; while it fits, it is not a stop on the way down. */
const pans = [...document.querySelectorAll('.pan')];
const fit = () => pans.forEach((pan) => {
  if (pan.scrollWidth > pan.clientWidth + 1) pan.tabIndex = 0;
  else pan.removeAttribute('tabindex');
});
if (pans.length) {
  fit();
  addEventListener('resize', fit);
  pans.forEach((pan) => pan.querySelector('img')?.addEventListener('load', fit));
}
