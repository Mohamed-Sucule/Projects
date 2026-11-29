/* assets/xray.js — the workshop: the page with its working shown.

   Once three things are found in the night watch, the workshop opens (X, or
   the button in the log), and the live page is marked up the way a designer
   marks up a handoff: in red pencil, over the real thing, while it runs.

   · the starlings, each joined to the seven it is watching, and the falcon's
     reach when one makes a pass;
   · the sky's twelve keyframes down the right edge, and where in them you are;
   · the scroll bar down the left edge, with every scene's hour on it;
   · the grid under the scene you are looking at: its columns, how far the
     recording runs past the margin, and the type it is set in;
   · each constellation's square and the gap it was given;
   · what a frame costs, and how many pixels the clouds are drawn at.

   It draws only while it is open, and only what is on the screen. Fetched the
   first time it is opened. */

const RED = '#ff5a48';

export function startXray(page) {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'xray';
  canvas.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('div');
  bar.className = 'xray-bar';
  bar.innerHTML = '<p><b>The workshop</b> <span>how this page works, drawn over it while it runs</span></p><button type="button">Leave the workshop <kbd>Esc</kbd></button>';
  document.body.append(canvas, bar);
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  };

  let on = false, frame = 0, last = performance.now(), fps = 60;
  const ink = () => (root.classList.contains('daylight') ? '#b3261a' : '#ffb2a6');
  /* Along the bottom the sky can be bright when the top is dark: go by the wire's ink there. */
  const lowInk = () => (getComputedStyle(root).getPropertyValue('--wire-ink').trim() === '#1c1527' ? '#a3200f' : '#ffb2a6');

  function hand(text, x, y, { size = 21, colour = ink(), align = 'left', tilt = -0.04 } = {}) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.font = `500 ${size}px Caveat, 'Bradley Hand', cursive`; ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(text, 0, 0); ctx.restore();
  }
  function mono(text, x, y, { colour = ink(), align = 'left', size = 10.5 } = {}) {
    ctx.font = `400 ${size}px 'Plex Mono', ui-monospace, monospace`; ctx.fillStyle = colour; ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }
  function dims(x1, y1, x2, y2, label) {
    /* A dimension line: ticks at both ends and the measure in the middle. */
    ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * 5, ny = Math.cos(a) * 5;
    ctx.moveTo(x1 - nx, y1 - ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.moveTo(x2 - nx, y2 - ny); ctx.lineTo(x2 + nx, y2 + ny);
    ctx.stroke();
    mono(label, (x1 + x2) / 2 + 8, (y1 + y2) / 2 + 4);
  }

  function draw(now) {
    const dt = now - last; last = now;
    if (dt > 0) fps += (1000 / dt - fps) * 0.08;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;

    /* The starlings: who watches whom. */
    const flock = page.flock();
    if (flock) {
      const L = flock.links();
      ctx.strokeStyle = 'rgba(255, 90, 72, 0.34)'; ctx.lineWidth = 0.6; ctx.beginPath();
      let cx = 0, cy = 0, n = 0, left = Infinity, right = -Infinity;
      for (let i = 0; i < flock.count; i++) {
        if (!L.flying(i) || !L.n[i]) continue;
        const p = L.at(i); cx += p.x; cy += p.y; n++; left = Math.min(left, p.x); right = Math.max(right, p.x);
        for (let k = 0; k < L.n[i]; k++) { const q = L.at(L.j[i * L.per + k]); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
      }
      ctx.stroke();
      if (n > 12) {
        cx /= n; cy /= n;
        /* Beside the flock, on whichever side has the room, level with its middle. */
        const west = left > 420, x0 = west ? left - 24 : right + 24;
        ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(x0, cy - 6); ctx.quadraticCurveTo((x0 + cx) / 2, cy - 30, west ? left + 10 : right - 10, cy - 4); ctx.stroke();
        hand(`${n} starlings, each watching its 7 nearest. no leader.`, west ? x0 - 6 : x0 + 6, cy + 2, { align: west ? 'right' : 'left' });
      }
      const f = flock.falcon;
      if (f) {
        ctx.setLineDash([5, 5]); ctx.strokeStyle = RED; ctx.beginPath(); ctx.arc(f.x, f.y, f.r ?? 150, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        hand('a falcon. they fold away from it.', f.x + (f.r ?? 150) + 8, f.y, { size: 19 });
      }
    }

    /* The scroll bar, as time: every scene's hour at its place on the page. */
    const anchors = page.anchors(), max = Math.max(1, document.documentElement.scrollHeight - H);
    const top = 92, bottom = H - 140, rx = 26;
    ctx.strokeStyle = RED; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rx, top); ctx.lineTo(rx, bottom); ctx.stroke();
    page.scenes.forEach((s, k) => {
      const y = top + (anchors[k] / max) * (bottom - top);
      ctx.beginPath(); ctx.moveTo(rx - 4, y); ctx.lineTo(rx + 6, y); ctx.stroke();
      mono(`${s.dataset.hour}  +${s.dataset.at}`, rx + 10, y + 3.5, { size: 9.5 });
    });
    const here = top + (scrollY / max) * (bottom - top);
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(rx - 9, here - 5); ctx.lineTo(rx - 2, here); ctx.lineTo(rx - 9, here + 5); ctx.fill();
    const low = lowInk();
    hand('scroll = time', rx - 6, bottom + 26, { size: 19, tilt: -0.06, colour: low });

    /* The sky: its twelve keyframes, and where between them you are. */
    const keys = page.keys, sx = W - 30, kh = (bottom - top) / keys.length;
    keys.forEach((k, i) => {
      const g = ctx.createLinearGradient(0, top + i * kh, 0, top + (i + 1) * kh);
      g.addColorStop(0, k.top); g.addColorStop(0.55, k.mid); g.addColorStop(1, k.low);
      ctx.fillStyle = g; ctx.fillRect(sx, top + i * kh, 14, kh - 2);
    });
    ctx.strokeStyle = RED; ctx.strokeRect(sx - 0.5, top - 0.5, 15, bottom - top + 1);
    let seg = 0; const minute = page.night();
    while (seg < keys.length - 2 && minute >= keys[seg + 1].at) seg++;
    const share = (minute - keys[seg].at) / Math.max(1, keys[seg + 1].at - keys[seg].at);
    const sy = top + (seg + 0.5 + Math.max(0, Math.min(1, share))) * kh;
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(sx - 4, sy); ctx.lineTo(sx - 11, sy - 5); ctx.lineTo(sx - 11, sy + 5); ctx.fill();
    hand('12 skies, mixed in OKLab', sx + 14, bottom + 26, { size: 19, align: 'right', tilt: 0.03, colour: low });

    /* The scene in front of you: its grid, its bleed, its type. */
    const scene = page.scenes.find((s) => { const r = s.getBoundingClientRect(); return r.top < H * 0.5 && r.bottom > H * 0.5; });
    const wrap = scene?.querySelector(':scope > .wrap');
    if (wrap) {
      const r = wrap.getBoundingClientRect();
      /* Only a grid has columns to show; a block reports the columns it would have had. */
      const grid = getComputedStyle(wrap).display.includes('grid');
      const cols = grid ? getComputedStyle(wrap).gridTemplateColumns.split(' ').map(parseFloat).filter((v) => v > 0) : [];
      const gap = parseFloat(getComputedStyle(wrap).columnGap) || 0;
      if (cols.length > 1) {
        let x = r.left;
        const total = cols.reduce((a, b) => a + b, 0);
        cols.forEach((w) => {
          ctx.fillStyle = 'rgba(255, 90, 72, 0.05)'; ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255, 90, 72, 0.6)';
          ctx.fillRect(x, Math.max(70, r.top), w, Math.min(H, r.bottom) - Math.max(70, r.top));
          ctx.strokeRect(x + 0.5, Math.max(70, r.top) + 0.5, w - 1, Math.min(H, r.bottom) - Math.max(70, r.top) - 1);
          mono(`${Math.round((w / total) * 12)}/12 · ${Math.round(w)}px`, x + 6, Math.max(84, r.top + 14));
          x += w + gap;
        });
        ctx.setLineDash([]);
      }
      const shot = scene.querySelector('.frame .screen')?.getBoundingClientRect();
      if (shot && shot.height && (shot.left < 0 || shot.right > W - 1)) {
        const yb = Math.min(H - 150, shot.bottom - 18);
        if (shot.left < r.left) dims(Math.max(0, shot.left), yb, r.left, yb, `bleeds ${Math.round(r.left - Math.max(0, shot.left))}px`);
        if (shot.right > r.right) dims(r.right, yb, Math.min(W, shot.right), yb, `bleeds ${Math.round(Math.min(W, shot.right) - r.right)}px`);
      }
      for (const el of scene.querySelectorAll('h1, h2, .hour time')) {
        const b = el.getBoundingClientRect();
        if (b.bottom < 80 || b.top > H - 120 || !b.width) continue;
        const cs = getComputedStyle(el);
        const family = cs.fontFamily.split(',')[0].replace(/['"]/g, '');
        const lh = cs.lineHeight === 'normal' ? 'normal' : (parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)).toFixed(2);
        ctx.strokeStyle = RED; ctx.setLineDash([2, 3]); ctx.strokeRect(b.left + 0.5, b.top + 0.5, b.width, b.height); ctx.setLineDash([]);
        const outlined = parseFloat(cs.webkitTextStrokeWidth) > 0;
        mono(`${family} ${Math.round(parseFloat(cs.fontSize))}px / ${lh}${outlined ? ' · outlined' : ''}`, b.left, b.top - 6);
      }
    }

    /* The constellations: the square each is drawn in, and the gap it was given. */
    for (const c of page.charts()) {
      ctx.strokeStyle = RED; ctx.setLineDash([4, 4]);
      ctx.strokeRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size); ctx.setLineDash([]);
      dims(c.x + c.size / 2 + 26, c.above, c.x + c.size / 2 + 26, c.below, `gap ${Math.round(c.below - c.above)}px (needs 200)`);
      hand('a unit square, drawn by the scroll bar', c.x - c.size / 2 - 10, c.y - c.size / 2 - 8, { size: 18, align: 'right' });
    }

    /* What a frame costs. */
    mono(`${Math.round(fps)} fps · the sky takes ${page.cost().toFixed(2)} ms a frame`, rx - 6, bottom + 48, { colour: low });
    const sky = page.clouds?.();
    if (sky?.on) mono(`the clouds: a shader, ${sky.width}×${sky.height} px, ${sky.octaves} octaves${sky.calm ? ', holding still to spare the page' : ''}`, rx - 6, bottom + 64, { colour: low });

    if (on && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function set(next) {
    if (next === on) return;
    on = next;
    root.classList.toggle('workshop', on);
    page.flock()?.trace(on);
    if (on) { size(); last = performance.now(); frame = requestAnimationFrame(draw); bar.querySelector('button').focus({ preventScroll: true }); }
    else { cancelAnimationFrame(frame); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }
  addEventListener('resize', () => { if (on) size(); });
  document.addEventListener('visibilitychange', () => { if (on && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); } });
  bar.querySelector('button').addEventListener('click', () => set(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && on) set(false); });
  return { set, get on() { return on; } };
}
