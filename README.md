# Mohamed Sucule, design engineer

I design product interfaces and build them to production. Five years building web applications at Capgemini
(Software Engineer, SC cleared) and SynchrTrade, in React and TypeScript. Birmingham, UK.

This repository is my portfolio: five case studies, a lab of smaller experiments, and the write-ups behind them.

Most of its code is written by Claude, in Claude Code, from my briefs, and nothing is published until the tests,
axe and Lighthouse pass and I have said yes. [How I build with AI](writing/how-i-build-with-ai/) says what I hand over,
what I keep, and what the checks caught.

**[Portfolio](https://mohamed-sucule.github.io/Projects/)** ·
**[CV (PDF)](https://mohamed-sucule.github.io/Projects/cv/Mohamed-Sucule-CV.pdf)** ·
**[LinkedIn](https://www.linkedin.com/in/mohamed-sucule-bb8747439)** ·
**[mohamedsucule@gmail.com](mailto:mohamedsucule@gmail.com)**

## Case studies

| | What it is | Case study | Live |
|---|---|---|---|
| **Flurdle** | A daily puzzle site I designed, built, launched and run: nearly 3,000 visitors and about 70 a day by Cloudflare’s count, sign-in by email link and a £4 membership through Stripe. Cloudflare Workers, Supabase, Stripe, Resend. Its code lives in its own repository. | [Read](https://mohamed-sucule.github.io/Projects/work/flurdle/) | [flurdle.com](https://flurdle.com/) |
| **Your Place** | Any place on Earth as a print-ready map poster, drawn in the browser from vector tiles. The first poster went from 41.7 s to 0.39 s. React, TypeScript, Web Workers. | [Read](https://mohamed-sucule.github.io/Projects/work/your-place/) | [Make one](your-place/) |
| **Covers** | A restaurant floor plan and booking system that opens mid-service, where every refusal says why and offers a way forward. With **Front Desk**, a receptionist that books against the same plan: a tested parser first, a small on-device model second. | [Read](https://mohamed-sucule.github.io/Projects/work/covers/) | [Covers](apps/covers/) · [Front Desk](apps/frontdesk/) |
| **Ember** | An action game in the dark where your light is your life, with tests that play the whole game and fail if any blow gives less than 0.3 s of warning. Canvas 2D, Web Audio, no asset files. | [Read](https://mohamed-sucule.github.io/Projects/work/ember/) | [Play](play/ember/) |
| **Tally** | An AI accounts-payable analyst. Claude reads a business's supplier contracts into terms, each quote checked against the source; plain code checks every invoice against them and finds all 23 planted billing errors to the penny; a person approves every dispute letter. Python, FastAPI, SQLite, the Claude API. | [Read](https://mohamed-sucule.github.io/Projects/work/tally/) | [A static copy](apps/tally/) · [The app](tally/) |

## Lab

Smaller pieces, each one idea taken as far as it will go: [OKLCH Studio](projects/oklch-studio/) (palettes
checked against WCAG 2.1 and APCA), [Cells](cells/) (a spreadsheet engine, recalculation from 681 ms to 133),
[Your Sky](your-sky/) (the stars over any place on any night), [The Lamplighter](apps/lamplighter/) and
[Nightshift](apps/nightshift/) (stories told by scrolling), [The Room](apps/room/) (a locked-room mystery),
[Mercury](apps/mercury/), [Islandsmith](play/island/) and [Beat Lab](play/beats/).

Write-ups: [How I build with AI](writing/how-i-build-with-ai/) · [Designing Fireline](writing/designing-fireline/) ·
[From 41.7 seconds to 0.39](writing/fast-map-posters/) · [Designing Ember](writing/designing-ember/) ·
[Recalculating a spreadsheet](writing/recalculating-a-spreadsheet/) · [Turning the sky](writing/turning-the-sky/).

## The site itself

**One night, from 21:00 to five.** The front page is a night that passes as you scroll, dark all the way
through: nightfall, the five case studies (Flurdle first), the lab in a storm in the small hours, and who I
am before first light. [`assets/night.js`](assets/night.js) turns the scroll position into a time and mixes
the sky's eight keyframes in OKLab; [`assets/clouds.js`](assets/clouds.js) paints real clouds on the graphics
card, silvered by the moon; the index is a wire of lamps, one per hour.

**It starts in Birmingham.** Along the bottom of the first screen is the city at nine:
[`assets/skyline/skyline.mjs`](assets/skyline/skyline.mjs) draws the Council House clock at nine, the
Rotunda, the Library's rings, the Cube, St Martin's, Selfridges and the BT Tower from code, into one small SVG.
Five windows are still lit, one for each project in the order the night tells them, and each is a link that
opens a preview: a flat in the Rotunda for Flurdle, the Library's gold drum for Your Place, the restaurant on
top of the Cube for Covers, a candle in St Martin's tower for Ember, and an office on Colmore Row for Tally.

**An owl works nights.** [`assets/owl.js`](assets/owl.js) is one owl that lives in the scenery: each scene has a
perch (the top of the BT Tower, a phone, the corner of a print) that it stands on and scrolls away with. It flies in when the
page opens, and wherever you stop it flies to the perch you can see: a few slow wingbeats, a long glide, and
wings up to land. While you read, it now and then drops off its perch for a turn over the page, and swoops
back up onto it. It peers down at the map
on Your Place's print, is only eyes in Ember's dark, hunches as the rain runs off it in the storm, and sleeps
on the clock at five. It swoops at the firefly and misses. Poke it and its head goes right round; hold it and
it leans in. Once a visit, at midnight, it crosses a full moon in silhouette, and if you find everything in the
night watch it brings you a note.

**The night can be played**, and none of it is needed to read the page: the projects take over the sky as you
reach them (Ember's dark, Your Place's streets in gold, a lighthouse beam over the lab), a shooting star can be
caught, the moon turns, a cord puts the lights out, and the night watch logs each thing found with how it
works. Three found opens the workshop (X), where the page is marked up
in red pencil while it runs. There is sound, made as it plays and off until asked for. All of it stops with the
Motion button, and none of it starts for someone who has asked for less motion.

**The reading pages** (the case studies, the lab and the write-ups) share
[`assets/site.css`](assets/site.css): the same night's blues and Archivo with JetBrains Mono, on a
twelve-column grid. The case studies share one template: what it is, the decisions and what each was chosen
over, the result, and the way to the live thing.

**Each case study opens in its project's world.** It opens on the colour its door filled the screen with,
and beside the name the project is at work, drawn live by [`assets/worlds/`](assets/worlds/): Fireline's fire
spreading turn by turn up to a cut line, a Your Place poster of real Zürich drawing itself in the app's Noir &
gold, the Covers floor running from 19:42 on a Saturday, Ember's dark lit by the pointer, and Tally's ledger
ringing real over-charges from its demo books. The lab opens on a bench with one specimen of each experiment.
They start after the page has loaded, run only while seen, stand still for less motion, and every page stays
at 100 in Lighthouse.

**Each case study shows two parts of the work up close.** Taken from the real thing by
[`assets/media/closeups.mjs`](assets/media/closeups.mjs), larger than the recording shows them, with numbered
pins and a note for each: Fireline's map while a fire burns and once it is out, the foot of a Your Place print
file and the panel that makes it, a Covers double booking and a Front Desk call, Ember mid-fight and its first
boss about to strike, and Tally's verdict and one charge opened. Where a pin points at something on a page, the
script finds it there and writes down where it is, and the tests hold each page to that. Ember has nothing on
its canvas to find, so the script waits for the moment it wants, holds the game still there, and asks the
renderer where each thing is.

**Checked on every change.** Nothing reaches the site without passing:

- [`tests/front.test.mjs`](tests/front.test.mjs): the night runs in order with Flurdle first; every hour agrees
  across the scenes, the wire, the clock and the sky; the sky is dark at every hour with one storm and no sun;
  Flurdle's numbers match its case study; and the line under the name stays a title, with the employers left
  to the CV.
- [`tests/owl.test.mjs`](tests/owl.test.mjs), [`tests/clouds.test.mjs`](tests/clouds.test.mjs),
  [`tests/takeover.test.mjs`](tests/takeover.test.mjs), [`tests/margin.test.mjs`](tests/margin.test.mjs) and
  [`tests/play.test.mjs`](tests/play.test.mjs): the owl's perches and flights, the clouds' hours and pixel
  budget, the takeovers, the notes in the margin, the sound, the log and the doors, and that each is decoration
  that keeps still with motion off.
- [`tests/skyline.test.mjs`](tests/skyline.test.mjs): the city on disk is the city as drawn, each lit window
  is a link laid exactly over its window, in the night's order and saying its hour, and the owl stands on the
  BT Tower.
- [`tests/worlds.test.mjs`](tests/worlds.test.mjs): each case study opens on its door's colour with words
  readable on it, the worlds keep still for less motion, Fireline's fire spreads by the game's rules, and every
  line of Tally's ledger, and its total, is in Tally's own books.
- [`tests/close.test.mjs`](tests/close.test.mjs): every case study has two close-ups, each pin has its note,
  in order, where the picture was taken to put it, and each picture is described, offered at two sizes, and
  light.
- [`tests/site.test.mjs`](tests/site.test.mjs): every case study is whole and leads to the next, nothing is
  published that the site does not show, and every text colour on the reading pages is at least 4.5:1.
- [`tests/a11y/scan.mjs`](tests/a11y/scan.mjs): every page in Chromium, in light and dark mode, with no serious
  or critical axe finding; [`tests/pages.test.mjs`](tests/pages.test.mjs): every page's baseline.
- Each React app's own lint, types, unit tests (Vitest) and end-to-end tests (Playwright).

Over 300 tests run in CI before anything here is published, on top of each React app's own suites.

**The CV is built from a web page** ([`cv/`](cv/)), so the PDF, the Word file and the page never disagree, and
its text is real text that screening software can read. The picture a shared link shows is the page's own:
the front page's is a photograph of its first screen ([`assets/build-card.mjs`](assets/build-card.mjs)), and
every other page has a card with a picture of the work, in that project's colours
([`assets/cards/build.mjs`](assets/cards/build.mjs)).

**A link can say who it is for.** `?for=ai`, `?for=frontend`, `?for=design` or `?for=games` after the front
page's address changes one line, the short way round under the introduction, to the work that reader should
see first ([`assets/for.js`](assets/for.js)). Anything else is ignored, nothing is stored, and
[`tests/for.test.mjs`](tests/for.test.mjs) holds every one of those links to work that exists.

## How it's built

Everything but the React apps is plain HTML, CSS and JavaScript, with no framework and no build step for
visitors. Cells, Your Place and Your Sky are React and TypeScript with a Vite build, each with its own CI; the
deploy builds them into their folders. Your Place and Your Sky share [`packages/poster-kit`](packages/poster-kit/)
for undo, sizes, typefaces and the accessible place search.

Every project splits into a pure module (the rules or the algorithm, with no DOM, testable from a terminal) and
the interface. The module has to be correct; the interface has to be understood.

```
index.html                the front page: one night, from 21:00 to five
assets/night.css          its look
assets/night.js           the sky, the clock and the wire, all following the scroll bar
assets/clouds.js          the clouds, painted on the graphics card and edged by the moon
assets/owl.js             the owl who works nights
assets/skyline/           Birmingham at nine: the drawing, its five lit windows and their previews
assets/takeover.js        Ember's dark, the streets in gold, the lighthouse beam
assets/watch.js           the night watch: the log of what you find, and how each thing works
assets/xray.js            the workshop: the page marked up in red pencil while it runs (fetched when opened)
assets/sound.js           the night's sound, made as it plays (fetched when turned on)
assets/doors.js · lights.js · firefly.js   the doors into the projects, the cord, the firefly
work/<case>/              the five case studies
assets/worlds.js · worlds/   the world each case study opens in, and the lab's bench
assets/close/             the close-ups on the case studies, and where their pins go
assets/then/              the front page as it was, unpacked from the history and photographed again
writing/                  the write-ups, How I build with AI first
lab/                      the lab
assets/site.css           the reading pages' look
shared/atlas.js           the catalogue: the case studies and the lab, in order
shared/navigator.js       ⌘K on every page: BM25 search over the catalogue
cells/ · your-place/ · your-sky/     React + TypeScript apps
shop/                     Your Place's print shop, a concept: its server runs in the browser
apps/covers/              the rules (schedule.js), re-planning (optimise.js), the floor
apps/frontdesk/           the parser, its held-out evaluation, and the interface
tally/                    Tally: FastAPI, SQLite and Claude, with its evals (apps/tally/ is its static copy)
play/ember/               the engine, the renderer and the score, DOM-free where it counts
cv/                       the CV page, and build.mjs, which prints it to PDF and Word
tests/run.mjs             the site's test suite: no framework, no install
```

```bash
npx http-server        # the pages use ES modules, so they need a server
node tests/run.mjs     # run the tests
```

### Also in this repository

[The print shop](shop/) is a concept: order a Your Place poster as a real print, from the price to the
parcel. It is designed and built end to end, but not hosted. The shop's server, a Cloudflare Worker, runs in
the browser with Stripe and Prodigi played by stand-ins, so the whole journey works and nothing is charged,
printed or posted. Its server keeps the promises a real shop needs (prices only from the server, signed
webhooks, orders that go to print exactly once, an order page that never shows an address) and is tested
against each.

[Tally](tally/) is a full AI application with a Python backend: it reads supplier contracts and the accounts,
answers questions with Claude using tools and checked citations, and audits every invoice against the contract.
It calls a paid API, so the site has a static copy of it instead ([`apps/tally/`](apps/tally/), made by
[`tally/scripts/export_static.py`](tally/scripts/export_static.py)): the audit, the documents and the letters as
they are with no key set, and no questions. The whole app runs locally or in Docker with one command.

Earlier experiments that are no longer on the site were removed from it on 29 November 2026. They are in the
history, last whole at commit `632e6bf`.

## How I work

**With an AI pair, and the decisions are mine.** I build with Claude as a pair programmer. I decide what to
make, how it should feel and what counts as right; the tests are how the code is held to that, and looking at
every screen is how the rest gets caught.

**Looking at it beats testing it.** Every screen here was rendered and inspected after each change, which is how
these got caught:

- The Lamplighter drew a lighthouse on a laptop and a **chimney** on a phone, nineteen times as tall as it was
  wide, because the tower's width came from the viewport's width and its height from the viewport's height.
- Covers' floor plan drew eight chairs round two joined tables that the scheduler would happily sell to nine
  people. A test now asserts that the drawing and the rules agree.
- A page was 516 pixels wide on a 390-pixel phone, because a `1fr` grid column's smallest size is its longest
  unbreakable line. `minmax(0, 1fr)` and it behaves.

**But tests catch what looking can't.** The suite asserts properties rather than pixels: every Cells cell agrees
with a plain evaluator after any sequence of edits, Front Desk's 400 random callers never double-book a table,
and Ember's tests play the whole game and fail if any blow lands with less than 0.3 s of warning.

**The words are half of it.** `Table 1 seats 2. This is a party of 6. → 30 is free at 20:30` teaches a booking
system faster than a manual would. Deciding what a thing says, and what it refuses to say, is part of building
it.
