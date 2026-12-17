/* assets/for.js — links that open on the work a reader came for.

     https://mohamed-sucule.github.io/Projects/?for=ai
     ?for=frontend   ?for=design   ?for=games

   A link sent with an application can say who it is for. The front page then
   reads the same as ever, except for the short way round under the
   introduction, which names the work that reader should see first. Anything
   else after ?for= is ignored, and nothing is stored or sent anywhere.

   Importing this file touches nothing; tailor() changes the page. */

/** Who a link can be for, what the short line says to them, and where it sends them first. */
export const READERS = {
  ai: {
    asks: 'Here for AI?',
    picks: [
      { href: '#tally', name: 'Tally', why: 'where the model reads and code decides' },
      { href: 'writing/how-i-build-with-ai/', name: 'how I build with AI' },
    ],
  },
  frontend: {
    asks: 'Here for frontend?',
    picks: [
      { href: '#your-place', name: 'Your Place', why: 'a map poster drawn in 0.39 s, down from 41.7' },
      { href: '#covers', name: 'Covers' },
    ],
  },
  design: {
    asks: 'Here for design?',
    picks: [
      { href: '#covers', name: 'Covers', why: 'where every refusal says why' },
      { href: '#flurdle', name: 'Flurdle' },
    ],
  },
  games: {
    asks: 'Here for games?',
    picks: [
      { href: '#ember', name: 'Ember', why: 'an action game where your light is your life' },
      { href: 'writing/designing-ember/', name: 'how it was made' },
    ],
  },
};

/** The reader a query string names, or null. */
export function reader(search) {
  const key = new URLSearchParams(search).get('for')?.trim().toLowerCase();
  return key && Object.hasOwn(READERS, key) ? key : null;
}

/** The short line for a reader, as text and links in order. */
export function parts(key) {
  const { asks, picks: [first, then] } = READERS[key];
  return [
    `${asks} Start with `,
    { href: first.href, text: first.name },
    first.why ? `, ${first.why}, then ` : ', then ',
    { href: then.href, text: then.name },
    '.',
  ];
}

/** Rewrite the front page's short way round for the reader the address names. */
export function tailor(doc = document, search = location.search) {
  const key = reader(search);
  const short = key && doc.querySelector('.hero .short');
  if (!short) return null;
  short.replaceChildren(...parts(key).map((p) => {
    if (typeof p === 'string') return doc.createTextNode(p);
    const a = doc.createElement('a');
    a.href = p.href;
    a.textContent = p.text;
    return a;
  }));
  short.dataset.for = key;
  return key;
}
