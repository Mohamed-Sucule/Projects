/* assets/watch.js — the night watch: a log of the things you find.

   The page has a few secrets, and none of them is needed to read it. The owl
   can be poked, and sent on an errand; the wire can be played; a shooting star
   can be caught; the moon can be turned; the lights can be put out; the
   night can be listened to; and it can be sat through to five. Each one found is written in a log, like the watch at Station K
   writes down a contact: the time on the clock and what it was, and under it
   how the thing works, because how it works is the part worth finding.

   Three found opens the workshop, where the page shows its working (xray.js).
   Five found, and there is a letter. The log is kept in this browser only. */

export const FINDS = [
  { id: 'owl', title: 'Poked the owl', hint: 'The owl works nights, and does not mind being poked. Or held.',
    how: 'The owl is one drawing with its head on a hinge and its ear tufts on pins. Poked, the head turns 270 degrees and back, as far as a real owl’s can; held, it half shuts its eyes, lays its tufts down and leans in. The rest of the time its head turns at most 40 degrees, to watch the pointer.' },
  { id: 'errand', title: 'Sent the owl on an errand', hint: 'The owl will go ahead of you, if you tell it where.',
    how: 'Pick an hour on the wire and the owl flies to that scene’s perch while the page scrolls: a few wingbeats, then a glide on a quadratic curve that rises higher the further it goes, aimed at a perch that is still moving, then wings up and feet out to land.' },
  { id: 'wire', title: 'Played the wire', hint: 'The wire is strung for more than birds.',
    how: 'The index is the wire, and every hour on it is a note of a pentatonic scale, so any run along it sounds right. Its curve is worked out in pixels so the drawn birds and the real links stand on the same line.' },
  { id: 'star', title: 'Caught a shooting star', hint: 'Deep in the night, something crosses quickly.',
    how: 'The stars are a seeded pattern, so the same ones come out in the same places every night. The shooting stars are not: when the next one crosses is left to chance.' },
  { id: 'moon', title: 'Turned the moon', hint: 'The moon has more than one face.',
    how: 'The moon is an empty circle with one shadow inside it. Its phases are that shadow moving across.' },
  { id: 'lights', title: 'Put the lights out', hint: 'Every room has a switch somewhere.',
    how: 'The dark is Ember’s: a canvas over the page with one hole cut in it where your light is, drawn at half resolution because darkness is soft.' },
  { id: 'sound', title: 'Listened to the night', hint: 'The night has a sound, if you ask for it.',
    how: 'Nothing is a recording. Wind and rain are a second of noise through moving filters, the crickets and the far-off owl are oscillators, and each lamp on the wire is a note of one pentatonic scale, so any run along it sounds right.' },
  { id: 'morning', title: 'Stayed up all night', hint: 'Stay until five.',
    how: 'The sky has seven keyframes, one for each hour on the wire and every one of them after dark, mixed in OKLab between them so that one blue never passes through grey on its way to the next.' },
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

export function startWatch({ clock, sound, openWorkshop, onWhole = () => {} }) {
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
    if (n === FINDS.length) onWhole(n);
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
