/* shared/atlas.js — everything in this repo, and the part of it the site shows.

   One catalogue, because pages that each know only about themselves leave a
   visitor nowhere to go next. The navigator reads it, the search ranks it, the
   front page and the case-study pages are checked against it, and the previous
   and next links between projects come out of its order.

   Two lists. EVERYTHING is every page in the repository (and the one project
   that lives at an address of its own, Flurdle), so a test can check
   that nothing on disk has been forgotten. SECTIONS is the lineup: the
   projects the site actually puts in front of people, in the order it puts
   them there. Anything in the first list and not the second still runs at its
   address, but nothing on the site links to it and the search does not offer
   it.

   `tags` are for retrieval, not for display. They deliberately include the
   words somebody would actually type, because the whole job of a search box is
   to meet people where their vocabulary is. */

export const KINDS = {
  ai:         { label: 'AI product',       accent: '255,106,82'  },
  ml:         { label: 'machine learning', accent: '125,211,252' },
  fiction:    { label: 'fiction',          accent: '255,209,102' },
  game:       { label: 'game',             accent: '255,77,141'  },
  physics:    { label: 'physics',          accent: '125,211,252' },
  instrument: { label: 'instrument',       accent: '163,230,53'  },
  app:        { label: 'app',              accent: '45,212,191'  },
  product:    { label: 'product',          accent: '90,169,255'  },
  tool:       { label: 'engineering tool', accent: '154,165,184' },
};

/* `depth` answers "how long have you got":
     skim  — you will understand it in ten seconds and can leave happy
     play  — worth a few minutes with your hands on it
     study — it rewards actually reading, and has a write-up */
export const EVERYTHING = [
  /* ── the flagships: built the way most teams build ────────────────────────
     React and TypeScript, with a toolchain and its own CI, unlike everything
     else here. */
  {
    id: 'cells', title: 'Cells', href: 'cells/index.html',
    kind: 'product', depth: 'play', minutes: 4,
    blurb: 'A spreadsheet written from scratch: 116 functions, formulas that recalculate only '
         + 'what changed, a grid of 1,048,576 rows, Excel\'s keyboard, and live editing across tabs.',
    hook: 'Change one price and watch 6,000 cells follow it.',
    tags: ['spreadsheet', 'spreadsheets', 'excel', 'google sheets', 'sheet', 'sheets', 'formula',
           'formulas', 'table', 'tables', 'grid', 'data grid', 'csv', 'budget', 'sums', 'vlookup',
           'sumifs', 'calculator', 'react', 'typescript', 'frontend', 'front end', 'virtualisation',
           'virtualization', 'accessibility', 'aria', 'keyboard', 'collaboration', 'new'],
  },
  {
    id: 'your-place', title: 'Your Place', href: 'your-place/index.html',
    kind: 'product', depth: 'play', minutes: 3,
    blurb: 'Any place on Earth as a poster. Type a town, a street or an address, pick a style, '
         + 'and download a file ready to print, drawn from OpenStreetMap.',
    hook: 'Make a poster of your home town in a minute.',
    tags: ['poster', 'posters', 'map', 'maps', 'map poster', 'city map', 'street map', 'print',
           'wall art', 'gift', 'home town', 'hometown', 'where we met', 'wallpaper', 'openstreetmap',
           'osm', 'react', 'typescript', 'frontend', 'front end', 'web worker', 'canvas', 'svg',
           'personalised', 'personalized', 'new'],
  },

  /* ── published on its own: a site with an address of its own ────────────── */
  {
    id: 'flurdle', title: 'Flurdle', href: 'https://flurdle.com/',
    kind: 'game', depth: 'play', minutes: 5,
    blurb: 'Four puzzles a day on a site of its own: a wildfire to hold, a riddle with unmarked glasses, '
         + 'an orchard to plant by logic alone and five glasses to pour by eye, scored against a solver.',
    hook: 'Hold today’s wildfire, then watch the best line there is.',
    tags: ['puzzle', 'puzzles', 'daily puzzle', 'daily', 'wordle', 'game', 'games', 'logic', 'logic puzzle',
           'brain teaser', 'wildfire', 'fire', 'fireline', 'riddle', 'orchard', 'pour', 'glasses', 'solver',
           'constraint solver', 'published', 'launched', 'live', 'membership', 'new'],
  },

  {
    id: 'your-sky', title: 'Your Sky', href: 'your-sky/index.html',
    kind: 'product', depth: 'play', minutes: 3,
    blurb: 'The night sky over any place, at any moment, as a poster: the stars, the Milky Way, '
         + 'the planets where they were and the Moon in its real phase, ready to print.',
    hook: 'See the stars over the night you were born.',
    tags: ['sky', 'stars', 'star map', 'star chart', 'night sky', 'constellations', 'astronomy',
           'moon', 'moon phase', 'planets', 'milky way', 'poster', 'posters', 'print', 'wall art',
           'gift', 'birthday', 'anniversary', 'wedding', 'the night we met', 'where we met',
           'personalised', 'personalized', 'react', 'typescript', 'frontend', 'front end', 'canvas',
           'svg', 'time zones', 'new'],
  },

  /* ── AI products: the things a client would ask for ────────────────────── */
  {
    id: 'frontdesk', title: 'Front Desk', href: 'apps/frontdesk/index.html',
    kind: 'ai', depth: 'play', minutes: 4,
    blurb: 'An AI phone receptionist for a busy restaurant. It checks the real table plan, '
         + 'offers the nearest free times and books straight into the host-stand system.',
    hook: 'Listen in on a Saturday night, or ring it yourself.',
    tags: ['ai', 'voice', 'voice ai', 'agent', 'ai agent', 'receptionist', 'phone', 'call', 'chatbot',
           'conversational', 'restaurant', 'booking', 'reservation', 'nlu', 'speech', 'whisper',
           'client work', 'product', 'business', 'automation', 'customer service', 'startup',
           'book a table', 'impressive', 'best'],
  },
  {
    id: 'tally', title: 'Tally', href: 'apps/tally/index.html',
    kind: 'ai', depth: 'study', minutes: 6,
    blurb: 'An AI accounts-payable analyst. It reads supplier contracts and the accounts, answers '
         + 'questions with checked citations, and audits every invoice against its contract.',
    hook: 'Open the £1,908.76 it found, and the hidden instruction it would not follow.',
    tags: ['ai', 'llm', 'claude', 'agent', 'ai agent', 'tool use', 'rag', 'retrieval', 'citations',
           'evals', 'evaluation', 'prompt injection', 'security', 'guardrails', 'human in the loop',
           'finance', 'accounts payable', 'invoices', 'invoice', 'audit', 'contracts', 'procurement',
           'suppliers', 'business', 'automation', 'back office', 'python', 'fastapi', 'sqlite',
           'client work', 'product', 'serious', 'new'],
  },




  /* ── machine learning ─────────────────────────────────────────────────── */

  /* ── the front door ───────────────────────────────────────────────────── */
  {
    id: 'lamplighter', title: 'The Lamplighter', href: 'apps/lamplighter/index.html',
    kind: 'fiction', depth: 'play', minutes: 5,
    blurb: 'One night, and a keeper about to be replaced by a machine. Scroll and the '
         + 'sun goes down, the gale gets up, and the light keeps turning.',
    hook: 'Not a photograph in it — the sea and the sky are drawn from scratch.',
    tags: ['creative', 'art', 'storytelling', 'scrollytelling', 'scroll', 'animation',
           'story', 'fiction', 'read', 'reading', 'lighthouse', 'sea', 'storm', 'atmospheric',
           'beautiful', 'scroll', 'scrollytelling', 'canvas', 'generative', 'art', 'pretty',
           'calm', 'quiet', 'alone', 'sad', 'night'],
  },
  {
    id: 'room', title: 'The Room', href: 'apps/room/index.html',
    kind: 'fiction', depth: 'play', minutes: 10,
    blurb: 'Edmund Harkness is dead at his desk and the door was locked from inside. '
         + 'Look at nineteen things, question four people, then name somebody.',
    hook: 'The notebook works out for itself which two statements cannot both be true.',
    tags: ['murder', 'mystery', 'detective', 'puzzle', 'whodunnit', 'locked room', 'clues',
           'story', 'fiction', 'investigate', 'deduction', 'logic', 'contradiction',
           'game', 'think', 'clever', 'agatha christie'],
  },
  {
    id: 'nightshift', title: 'Nightshift', href: 'apps/nightshift/index.html',
    kind: 'fiction', depth: 'play', minutes: 5,
    blurb: 'A coastal watch log from one night in 1987. It opens with the weather and '
         + 'the shipping, and it does not stay there.',
    hook: 'Read it to the end — it is reading you back.',
    tags: ['horror', 'scary', 'creepy', 'story', 'fiction', 'read', 'unsettling', 'ghost',
           'supernatural', 'log', '1987', 'alone', 'dark', 'atmospheric', 'weird', 'best'],
  },

  /* ── the big product ──────────────────────────────────────────────────── */
  {
    id: 'covers', title: 'Covers', href: 'apps/covers/index.html',
    kind: 'product', depth: 'study', minutes: 12,
    blurb: 'A restaurant floor and booking system you drop into at 19:42 on a Saturday, '
         + 'mid-service, with a double-booking to sort out.',
    hook: 'Drag a party onto a table and it tells you why they do not fit, and what to do.',
    tags: ['product', 'app', 'real software', 'restaurant', 'booking', 'reservations',
           'scheduling', 'tables', 'business', 'saas', 'commercial', 'client work',
           'the big one', 'longest', 'most work', 'serious', 'complex', 'drag and drop',
           'constraint solving', 'planner', 'optimisation'],
  },

  /* ── games ────────────────────────────────────────────────────────────── */
  {
    id: 'ember', title: 'Ember', href: 'play/ember/index.html',
    kind: 'game', depth: 'study', minutes: 15,
    blurb: 'An action game in the dark. Your flame is your life and your light: three acts, '
         + 'three bosses, nine ash-stones, and one question — who put out the Beacon?',
    hook: 'Every room, every shadow and every note of the score is made in your browser.',
    tags: ['creative', 'art', 'lighting', 'shadows', 'animation',
           'game', 'play', 'epic', 'action', 'adventure', 'rpg', 'roguelike', 'dungeon', 'boss',
           'bosses', 'fight', 'sword', 'dark', 'fantasy', 'story', 'mystery', 'soulslike', 'zelda',
           'lighting', 'shadows', 'soundtrack', 'longest game', 'biggest', 'impressive', 'best game'],
  },


  /* ── physics ──────────────────────────────────────────────────────────── */
  {
    id: 'mercury', title: 'Mercury', href: 'apps/mercury/index.html',
    kind: 'physics', depth: 'skim', minutes: 3,
    blurb: 'A sheet of liquid metal under a sunset sky. Drag it and the ripples bend the '
         + 'reflections as they spread.',
    hook: 'No 3D model, no texture — every pixel worked out from scratch.',
    tags: ['physics', 'beautiful', 'pretty', 'shader', 'webgl', 'gpu', 'liquid', 'metal',
           'ripples', 'reflection', 'raymarching', 'satisfying', 'relaxing', 'wow', 'art'],
  },

  /* ── instruments ──────────────────────────────────────────────────────── */
  {
    id: 'beats', title: 'Beat Lab', href: 'play/beats/index.html',
    kind: 'instrument', depth: 'play', minutes: 4,
    blurb: 'A drum machine with no sound files in it — every kick and snare is '
         + 'generated from scratch.',
    hook: 'Press play, tap the squares, make something.',
    tags: ['music', 'audio', 'sound', 'drum machine', 'beat', 'sequencer', 'rhythm',
           'synthesis', 'web audio', 'make something', 'creative', 'fun', 'noisy',
           'headphones', 'play'],
  },
  {
    id: 'island', title: 'Islandsmith', href: 'play/island/index.html',
    kind: 'instrument', depth: 'skim', minutes: 3,
    blurb: 'Press the button, get a brand new world: coastline, mountains, forests, rivers '
         + 'and a name.',
    hook: 'Every island comes from a single random number.',
    tags: ['generative', 'procedural', 'world', 'map', 'island', 'terrain', 'noise',
           'fantasy', 'names', 'pretty', 'art', 'relaxing', 'button', 'again', 'seed'],
  },

  /* ── engineering tools ────────────────────────────────────────────────── */
  {
    id: 'oklch-studio', title: 'OKLCH Studio', href: 'projects/oklch-studio/index.html',
    kind: 'tool', depth: 'play', minutes: 4,
    blurb: 'Building a colour palette that still passes when someone runs an accessibility '
         + 'check on it.',
    hook: 'Perceptual colour space, and contrast that is checked rather than hoped for.',
    tags: ['colour', 'color', 'palette', 'oklch', 'design system', 'accessibility', 'a11y',
           'contrast', 'wcag', 'design', 'ui', 'frontend', 'tokens', 'brand', 'useful'],
  },
];

/* The lineup, section by section, in the order the site shows it: the five
   case studies on the front page (Front Desk lives inside Covers' case study),
   then the lab. */
export const SECTIONS = [
  { id: 'work', title: 'Selected work', ids: ['flurdle', 'your-place', 'covers', 'frontdesk', 'ember', 'tally'] },
  { id: 'lab', title: 'Lab', ids: ['oklch-studio', 'cells', 'your-sky', 'lamplighter', 'room', 'nightshift', 'mercury', 'island', 'beats'] },
];

const everything = new Map(EVERYTHING.map((e) => [e.id, e]));

/** The projects the site shows, in lineup order, each knowing its section. */
export const ATLAS = SECTIONS.flatMap((s) => s.ids.map((id) => ({ ...everything.get(id), section: s.id })));

export const HOME = {
  id: 'home', title: 'Front page', href: 'index.html',
  kind: 'product', depth: 'skim', minutes: 1,
  blurb: 'The front page: selected work, then who I am and how to get in touch.',
  hook: 'Start here.',
  tags: ['home', 'front', 'index', 'everything', 'all', 'start', 'back', 'browse', 'list', 'cv', 'contact'],
};

export const byId = new Map(ATLAS.map((e) => [e.id, e]));

/**
 * Turn an entry's root-relative path into one this page can actually follow.
 *
 * `base` is the URL of the module doing the asking — `import.meta.url` — and
 * the repository root is one level above it, because this file lives in
 * shared/. Deriving it that way rather than from location.pathname is the only
 * version that is correct in all four places this site gets opened: the root of
 * a domain, a project subdirectory on GitHub Pages, a preview server rooted
 * anywhere, and a bare file:// path.
 */
export function resolveHref(href, base) {
  return new URL(href, new URL('../', base)).href;
}

/** Which entry, if any, is the page we are currently on. */
export function currentEntry(pathname = location.pathname) {
  const clean = pathname.replace(/index\.html?$/, '').replace(/\/$/, '');
  /* A project's case study at work/<id>/ is that project too. */
  return ATLAS.find((e) => clean.endsWith(e.href.replace(/\/index\.html$/, '')) || clean.endsWith(`/work/${e.id}`)) ?? null;
}
