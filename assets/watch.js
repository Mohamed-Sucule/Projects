/* assets/watch.js — the night watch: a log of the things you find.

   The page has a few secrets, and none of them is needed to read it. The sun
   can be pulled down; the starlings can be startled; the wire can be played;
   a shooting star can be caught; the moon can be turned; the lights can be put
   out; the constellations can all be named; and the night can be sat through
   to morning. Each one found is written in a log, like the watch at Station K
   writes down a contact: the time on the clock and what it was, and under it
   how the thing works, because how it works is the part worth finding.

   Three found opens the workshop, where the page shows its working (xray.js).
   Five found, and there is a letter. The log is kept in this browser only. */

export const FINDS = [
  { id: 'sun', title: 'Pulled the sun down', hint: 'At dusk, the sun can be talked down.',
    how: 'The sun’s height is the scroll bar in another shape. Dragging it runs the sky’s easing curve backwards to find where in the evening the sun would be there, and goes there.' },
  { id: 'flock', title: 'Startled the starlings', hint: 'The starlings do not like being poked.',
    how: 'Each starling watches only its seven nearest neighbours, as real ones are thought to. Nobody leads: a fright at one edge runs through the flock because each bird copies the few beside it.' },
  { id: 'wire', title: 'Played the wire', hint: 'The wire is strung for more than birds.',
    how: 'The index is the wire, and every hour on it is a note of a pentatonic scale, so any run along it sounds right. Its curve is worked out in pixels so the drawn birds and the real links stand on the same line.' },
  { id: 'star', title: 'Caught a shooting star', hint: 'Deep in the night, something crosses quickly.',
    how: 'The stars are a seeded pattern, so the same ones come out in the same places every night. The shooting stars are not: when the next one crosses is left to chance.' },
  { id: 'moon', title: 'Turned the moon', hint: 'The moon has more than one face.',
    how: 'The moon is an empty circle with one shadow inside it. Its phases are that shadow moving across.' },
  { id: 'lights', title: 'Put the lights out', hint: 'Every room has a switch somewhere.',
    how: 'The dark is Ember’s: a canvas over the page with one hole cut in it where your light is, drawn at half resolution because darkness is soft.' },
  { id: 'charts', title: 'Named every constellation', hint: 'Between the work, the stars draw pictures.',
    how: 'Each emblem lives in a unit square and is drawn by the scroll bar, not a clock: the stars come out first and the lines join as the gap reaches the middle of the screen.' },
  { id: 'morning', title: 'Stayed up all night', hint: 'Stay until morning.',
    how: 'The sky has twelve keyframes, one for each hour on the wire, mixed in OKLab between them so that dusk never passes through grey on its way to night.' },
];
export const WORKSHOP_AT = 3;
export const LETTER_AT = 5;

/** What has been found, read back from storage; anything unreadable is nothing found. */
export function parse(saved) {
  try {
    const data = JSON.parse(saved ?? '{}');
    const out = {};
    for (const f of FINDS) if (typeof data?.[f.id] === 'string' && /^\d\d:\d\d$/.test(data[f.id])) out[f.id] = data[f.id];
    return out;
  } catch { return {}; }
}

/** What the number found opens. */
export const opened = (count) => ({ workshop: count >= WORKSHOP_AT, letter: count >= LETTER_AT, whole: count >= FINDS.length });

const KEY = 'night:watch';

export function startWatch({ clock, sound, openWorkshop }) {
  let found = {};
  try { found = parse(localStorage.getItem(KEY)); } catch { /* private browsing: kept for this visit only */ }
  const count = () => Object.keys(found).length;

  const button = document.querySelector('.watch');
  const log = document.getElementById('log');
  const list = log.querySelector('ol');
  const status = document.getElementById('watch-status');
  const say = (text) => { status.textContent = ''; requestAnimationFrame(() => { status.textContent = text; }); };

  function render() {
    const n = count(), open = opened(n);
    for (const el of document.querySelectorAll('.watch .n, .watch-all .n')) el.textContent = `${n}/${FINDS.length}`;
    for (const b of [button, document.querySelector('.watch-all')]) b?.setAttribute('aria-label', `The night watch: ${n}/${FINDS.length} found`);
    log.querySelector('.tally').textContent = `${n} of ${FINDS.length}`;
    log.classList.toggle('whole', open.whole);
    list.replaceChildren(...FINDS.map((f) => {
      const li = document.createElement('li');
      li.className = found[f.id] ? 'got' : 'not';
      li.innerHTML = found[f.id]
        ? `<time>${found[f.id]}</time><div><b></b><p></p></div>`
        : `<time aria-label="not yet">--:--</time><div><i></i></div>`;
      if (found[f.id]) { li.querySelector('b').textContent = f.title; li.querySelector('p').textContent = f.how; }
      else li.querySelector('i').textContent = f.hint;
      return li;
    }));
    const shop = log.querySelector('.to-workshop');
    shop.disabled = !open.workshop;
    shop.textContent = open.workshop ? 'Open the workshop' : `Find ${WORKSHOP_AT - Math.min(n, WORKSHOP_AT)} more to open the workshop`;
    log.querySelector('.letter').hidden = !open.letter;
    log.querySelector('.sealed').hidden = open.letter;
    log.querySelector('.sealed span').textContent = String(LETTER_AT - Math.min(n, LETTER_AT));
  }

  /* A note pinned under the top bar for a moment, and the same said aloud. */
  const toast = document.querySelector('.logged');
  let toastTimer = 0;
  function find(id) {
    const f = FINDS.find((x) => x.id === id);
    if (!f || found[id]) return false;
    found[id] = clock();
    try { localStorage.setItem(KEY, JSON.stringify(found)); } catch { /* not kept, still counted */ }
    render();
    const n = count();
    sound()?.cue('found');
    toast.querySelector('b').textContent = f.title.toLowerCase();
    toast.querySelector('span').textContent = n === WORKSHOP_AT ? 'the workshop is open' : n === LETTER_AT ? 'there is a letter in the log' : `${n} of ${FINDS.length}`;
    toast.classList.remove('up'); void toast.offsetWidth; toast.classList.add('up');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('up'), 4200);
    say(`Logged: ${f.title}. ${n} of ${FINDS.length} found.${n === WORKSHOP_AT ? ' The workshop is open: press X, or open the log.' : ''}`);
    button?.classList.add('ping'); setTimeout(() => button?.classList.remove('ping'), 900);
    return true;
  }

  /* Opened from the phone's menu, the button that opened the log is hidden by the
     time it closes, so focus goes back to the menu's own button instead. */
  let opener = null;
  for (const b of document.querySelectorAll('.watch, .watch-all')) b.addEventListener('click', () => { opener = b; render(); log.showModal(); });
  log.addEventListener('close', () => { if (opener && !opener.offsetParent) document.querySelector('.index')?.focus(); });
  log.querySelector('.shut').addEventListener('click', () => log.close());
  log.addEventListener('click', (e) => { if (e.target === log) log.close(); });
  log.querySelector('.to-workshop').addEventListener('click', () => { log.close(); openWorkshop(); });
  render();
  return { find, count, has: (id) => Boolean(found[id]), get open() { return opened(count()); } };
}
