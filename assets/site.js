/* assets/site.js — the little the case studies and the lab need from a script:
   recordings that play only while they can be seen, and never for someone who
   has asked for less motion. */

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
