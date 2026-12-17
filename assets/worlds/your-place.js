/* assets/worlds/your-place.js — a Your Place poster of Zürich, drawing itself.

   The poster hangs on the wall its door was papered with, the contour lines of
   the front page, under a picture light. Its streets are real ones, from the
   same free map tiles the app draws (assets/streets.mjs wrote them to
   assets/worlds/zurich.svg), coloured in the app's Noir & gold style, and they
   draw from the middle outwards, the way the app draws a poster as the map
   settles. Then the lake fills, and the name is set. It draws once. */

const STYLE = {  // Your Place's "Noir & gold" theme (your-place/src/map/themes.ts)
  paper: '#0b0c10', water: '#0f1923', major: '#f3cf9f', mid: '#e2b17d', minor: '#b98d63', ink: '#e7b98a', inkSoft: '#a8865f',
};
const PLACE = { name: 'Zürich', country: 'Switzerland', at: '47.3745° N · 8.5410° E' };

export default async function poster(host, env) {
  const font = new FontFace('Outfit', `url(${new URL('../fonts/outfit.woff2', import.meta.url)})`, { weight: '100 900' });
  const [svg] = await Promise.all([
    fetch(new URL('./zurich.svg', import.meta.url)).then((r) => r.text()),
    font.load().then((f) => document.fonts.add(f)).catch(() => {}),
  ]);
  const map = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  const [vw, vh] = map.getAttribute('viewBox').split(' ').slice(2).map(Number);

  const wall = document.createElement('div');
  wall.className = 'wall';
  const frame = document.createElement('div');
  frame.className = 'poster';
  const ns = 'http://www.w3.org/2000/svg';
  const art = document.createElementNS(ns, 'svg');
  art.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  art.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  const u = vw / 600;   // one poster unit, a six-hundredth of its width
  art.innerHTML = `
    <defs>
      <linearGradient id="yp-fall" x1="0" y1="0" x2="0" y2="1">
        <stop offset=".56" stop-color="${STYLE.paper}" stop-opacity="0"/>
        <stop offset=".8" stop-color="${STYLE.paper}" stop-opacity=".94"/>
        <stop offset="1" stop-color="${STYLE.paper}"/>
      </linearGradient>
      <radialGradient id="yp-shade" cx=".5" cy=".42" r=".75">
        <stop offset=".55" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".5"/>
      </radialGradient>
    </defs>
    <rect width="${vw}" height="${vh}" fill="${STYLE.paper}"/>
    <g class="map"></g>
    <rect width="${vw}" height="${vh}" fill="url(#yp-shade)"/>
    <rect width="${vw}" height="${vh}" fill="url(#yp-fall)"/>
    <g class="words" text-anchor="middle" font-family="Outfit, sans-serif">
      <text class="name" x="${vw / 2}" y="${vh * 0.875}" font-size="${62 * u}" font-weight="500" letter-spacing="${0.3 * 62 * u}" fill="${STYLE.ink}">${PLACE.name.toLocaleUpperCase('de-CH')}</text>
      <rect class="rule" x="${vw / 2 - 22 * u}" y="${vh * 0.875 + 22 * u}" width="${44 * u}" height="${1.4 * u}" fill="${STYLE.inkSoft}"/>
      <text class="country" x="${vw / 2}" y="${vh * 0.875 + 52 * u}" font-size="${15 * u}" font-weight="400" letter-spacing="${0.24 * 15 * u}" fill="${STYLE.inkSoft}">${PLACE.country.toLocaleUpperCase()}</text>
      <text class="at" x="${vw / 2}" y="${vh * 0.875 + 76 * u}" font-size="${10 * u}" font-weight="400" letter-spacing="${0.12 * 10 * u}" fill="${STYLE.inkSoft}">${PLACE.at}</text>
    </g>`;
  const g = art.querySelector('.map');
  for (const p of map.querySelectorAll('path')) {
    const path = document.createElementNS(ns, 'path');
    for (const a of ['class', 'd', 'pathLength']) if (p.hasAttribute(a)) path.setAttribute(a, p.getAttribute(a));
    if (p.dataset.band) path.style.setProperty('--b', p.dataset.band);
    g.append(path);
  }
  frame.append(art);
  const lamp = document.createElement('div');
  lamp.className = 'lamp';
  host.append(wall, frame, lamp);

  const resize = (box) => {
    const h = Math.min(box.h - 8, (box.w * 0.92) * (vh / vw));
    const w = h * (vw / vh);
    const x = box.x + (box.w - w) * (box.band ? 0.5 : 0.58), y = box.y + (box.h - h) / 2 + 4;
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    Object.assign(lamp.style, { left: `${x + w / 2}px`, top: `${y - 14}px`, width: `${w * 0.42}px` });
    wall.style.setProperty('--cx', `${x + w / 2}px`);
    wall.style.setProperty('--cy', `${y + h * 0.4}px`);
  };
  resize(env.box());

  let drawn = false;
  return {
    resize,
    still: 0,
    draw(t, moving) {
      if (!drawn) {
        drawn = true;
        frame.classList.toggle('still', !moving);
        requestAnimationFrame(() => frame.classList.add('drawn'));
      }
      return false;   // the browser draws the rest
    },
  };
}
