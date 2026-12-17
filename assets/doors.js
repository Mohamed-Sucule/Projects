/* assets/doors.js — going into a project.

   Each project on the night is a place of its own, so going into one should
   feel like a door, not a link. Its door opens from where you clicked in the
   project's own colour and pattern (Ember's ember, Your Place's contour lines,
   Flurdle's hexes, the lighthouse's beam, Nightshift's ruled paper, the Room's
   keyhole, OKLCH Studio's hue wheel, Covers' table plan, Front Desk's ring,
   Tally's ledger) with its name across it, and then the project loads behind it.

   It never gets in the way: a click with a modifier key, a middle click, or a
   link that opens elsewhere goes as it always would, and with motion off there
   is no door at all. Coming back with the browser's back button, the door is
   gone.

   The first door of a visit is the whole ceremony. Someone going through a
   second and a third has seen it, so after that a door is a blink: the
   project's colour, its name, and through, in under half the time. */

export const DOORS = {
  flurdle: { bg: '#1b120d', ink: '#ffb27a', motif: 'hexes', line: 'Four puzzles a day.' },
  'your-place': { bg: '#0e0d16', ink: '#f6c97f', motif: 'contours', line: 'Any place on Earth, as a poster.' },
  covers: { bg: '#0d1714', ink: '#e4f1e8', motif: 'plan', line: 'Saturday, 19:42. Thirty-one bookings.' },
  ember: { bg: '#070504', ink: '#ffcf8a', motif: 'ember', line: 'Your flame is your light and your life.' },
  tally: { bg: '#121512', ink: '#ecebe3', motif: 'ledger', line: '285 invoices, each checked against its contract.' },
};

/** How long a door holds before going through: the first of a visit in full, the rest quickly. */
export const DOOR_MS = { first: 820, again: 380 };
export const doorWait = (seen) => (seen ? DOOR_MS.again : DOOR_MS.first);
const SEEN = 'night.door';
const seenDoor = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; } };
const sawDoor = () => { try { sessionStorage.setItem(SEEN, '1'); } catch { /* a private window: every door is the first */ } };

/** Whether a click on a link should open the door, or go as it always would. */
export function opensDoor({ button = 0, metaKey, ctrlKey, shiftKey, altKey, defaultPrevented } = {}, link = {}) {
  if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey || defaultPrevented) return false;
  if (link.target && link.target !== '_self') return false;
  if (link.download) return false;
  return Boolean(link.href) && !String(link.getAttribute?.('href') ?? '').startsWith('#');
}

export function startDoors({ moving, sound }) {
  const door = document.createElement('div');
  door.className = 'door';
  door.setAttribute('aria-hidden', 'true');
  door.innerHTML = '<div class="motif"></div><div class="sign"><p class="when"></p><p class="name"></p><p class="line"></p></div>';
  document.body.append(door);

  for (const scene of document.querySelectorAll('.scene.work')) {
    const theme = DOORS[scene.id];
    if (!theme) continue;
    const name = scene.querySelector('h2')?.textContent.trim() ?? '';
    for (const a of scene.querySelectorAll('a.go, a.screen')) {
      a.addEventListener('click', (e) => {
        if (!moving() || !opensDoor(e, a)) return;
        e.preventDefault();
        const x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
        door.dataset.motif = theme.motif;
        door.style.setProperty('--door-bg', theme.bg);
        door.style.setProperty('--door-ink', theme.ink);
        door.style.setProperty('--door-x', `${x}px`);
        door.style.setProperty('--door-y', `${y}px`);
        door.querySelector('.when').textContent = `${scene.dataset.hour} · ${scene.dataset.name}`;
        door.querySelector('.name').textContent = name;
        door.querySelector('.line').textContent = theme.line;
        const again = seenDoor();
        door.classList.toggle('quick', again);
        door.classList.remove('open'); void door.offsetWidth; door.classList.add('open');
        sound()?.cue('door');
        sawDoor();
        /* Long enough to see the door open and read the name; then through it. */
        setTimeout(() => location.assign(a.href), doorWait(again));
      });
    }
  }
  /* Back from the project: the page comes out of the browser's cache with the door still open. */
  addEventListener('pageshow', (e) => { if (e.persisted) door.classList.remove('open'); });
}
