# Mohamed Sucule, design engineer

I design product interfaces and build them to production. Five years building web applications at Capgemini
(Software Engineer, SC cleared) and SynchrTrade, in React and TypeScript. Birmingham, UK.

This repository is my portfolio: four case studies, a lab of smaller experiments, and the write-ups behind them.

**[Portfolio](https://mohamed-sucule.github.io/Projects/)** ·
**[CV (PDF)](https://mohamed-sucule.github.io/Projects/cv/Mohamed-Sucule-CV.pdf)** ·
**[LinkedIn](https://www.linkedin.com/in/mohamed-sucule-bb8747439)** ·
**[mohamedsucule@gmail.com](mailto:mohamedsucule@gmail.com)**

## Case studies

| | What it is | Case study | Live |
|---|---|---|---|
| **Flurdle** | A daily puzzle site I designed, built, launched and run: nearly 3,000 players, 70 back every day, sign-in by email link and a £4 membership through Stripe. Cloudflare Workers, Supabase, Stripe, Resend. Its code lives in its own repository. | [Read](https://mohamed-sucule.github.io/Projects/work/flurdle/) | [flurdle.com](https://flurdle.com/) |
| **Your Place** | Any place on Earth as a print-ready map poster, drawn in the browser from vector tiles. The first poster went from 41.7 s to 0.39 s. React, TypeScript, Web Workers. | [Read](https://mohamed-sucule.github.io/Projects/work/your-place/) | [Make one](your-place/) |
| **Covers** | A restaurant floor plan and booking system that opens mid-service, where every refusal says why and offers a way forward. With **Front Desk**, a receptionist that books against the same plan: a tested parser first, a small on-device model second. | [Read](https://mohamed-sucule.github.io/Projects/work/covers/) | [Covers](apps/covers/) · [Front Desk](apps/frontdesk/) |
| **Ember** | An action game in the dark where your light is your life, with tests that play the whole game and fail if any blow gives less than 0.3 s of warning. Canvas 2D, Web Audio, no asset files. | [Read](https://mohamed-sucule.github.io/Projects/work/ember/) | [Play](play/ember/) |

## Lab

Smaller pieces, each one idea taken as far as it will go: [OKLCH Studio](projects/oklch-studio/) (palettes
checked against WCAG 2.1 and APCA), [Cells](cells/) (a spreadsheet engine, recalculation from 681 ms to 133),
[Your Sky](your-sky/) (the stars over any place on any night), [The Lamplighter](apps/lamplighter/) and
[Nightshift](apps/nightshift/) (stories told by scrolling), [The Room](apps/room/) (a locked-room mystery),
[Mercury](apps/mercury/), [Islandsmith](play/island/) and [Beat Lab](play/beats/).

Write-ups: [Designing Fireline](writing/designing-fireline/) · [From 41.7 seconds to 0.39](writing/fast-map-posters/) ·
[Designing Ember](writing/designing-ember/) · [Recalculating a spreadsheet](writing/recalculating-a-spreadsheet/) ·
[Turning the sky](writing/turning-the-sky/).

## The site itself

**One night, held still.** The front page opens on a night drawn in flat colour: a moon with its rings, a lit
mountain range, pines, grass and clouds in the wind. [`assets/scene.mjs`](assets/scene.mjs) makes the shapes
from a fixed seed and writes them into the page as SVG, so the first screen arrives whole with no script to run.
Each tuft of grass and each cloud is its own layer, so the wind costs no repainting. The wind can be paused,
stops out of sight, and never starts for someone who has asked for less motion.

**One system.** [`assets/site.css`](assets/site.css) holds the whole look: a handful of night blues, the moon's
cream and one red; Archivo at two widths with JetBrains Mono for labels; a twelve-column grid. The case studies
share one template: what it is, the decisions and what each was chosen over, the result, and the way to the
live thing.

**Checked on every change.** Nothing reaches the site without passing:

- [`tests/site.test.mjs`](tests/site.test.mjs): the front page leads with Flurdle and gives the same numbers as
  its case study; every case study is whole and leads to the next; nothing is published that the site does not
  show; every text colour is at least 4.5:1 on every surface it sits on, the night included; the night can be
  stilled; there is no glass and no pill; and the line under the name stays a title, with the employers left to
  the CV.
- [`tests/a11y/scan.mjs`](tests/a11y/scan.mjs): every page in Chromium, in light and dark mode, with no serious
  or critical axe finding.
- [`tests/pages.test.mjs`](tests/pages.test.mjs): every page has a doctype, language, charset, viewport,
  description, social card, working internal links, unique ids and a way back.
- Each React app's own lint, types, unit tests (Vitest) and end-to-end tests (Playwright).

Over 300 tests run in CI before anything here is published, on top of each React app's own suites.

**The CV is built from a web page** ([`cv/`](cv/)), so the PDF, the Word file and the page never disagree, and
its text is real text that screening software can read.

## How it's built

Everything but the React apps is plain HTML, CSS and JavaScript, with no framework and no build step for
visitors. Cells, Your Place and Your Sky are React and TypeScript with a Vite build, each with its own CI; the
deploy builds them into their folders. Your Place and Your Sky share [`packages/poster-kit`](packages/poster-kit/)
for undo, sizes, typefaces and the accessible place search.

Every project splits into a pure module (the rules or the algorithm, with no DOM, testable from a terminal) and
the interface. The module has to be correct; the interface has to be understood.

```
index.html                the front page
work/<case>/              the four case studies
lab/                      the lab
assets/site.css           the look of all three
assets/scene.mjs          draws the night into index.html (node assets/scene.mjs)
assets/site.js            the wind, and recordings that play only while seen
shared/atlas.js           the catalogue: the case studies and the lab, in order
shared/navigator.js       ⌘K on every project page: BM25 search over the catalogue
cells/ · your-place/ · your-sky/     React + TypeScript apps
apps/covers/              the rules (schedule.js), re-planning (optimise.js), the floor
apps/frontdesk/           the parser, its held-out evaluation, and the interface
play/ember/               the engine, the renderer and the score, DOM-free where it counts
cv/                       the CV page, and build.mjs, which prints it to PDF and Word
tests/run.mjs             the site's test suite: no framework, no install
```

```bash
npx http-server        # the pages use ES modules, so they need a server
node tests/run.mjs     # run the tests
```

### Also in this repository

[Tally](tally/) is a full AI application with a Python backend: it reads supplier contracts and the accounts,
answers questions with Claude using tools and checked citations, and audits every invoice against the contract.
It calls a paid API, so it is not hosted publicly; it runs locally or in Docker with one command.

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
