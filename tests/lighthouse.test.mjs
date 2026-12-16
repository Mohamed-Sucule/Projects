/* tests/lighthouse.test.mjs — the Lighthouse check (tests/lighthouse/check.mjs).

   Lighthouse itself runs in CI, in its own job, because it needs a browser.
   What is checked here is the check: that every page it is pointed at
   exists, that three of the four scores are held at 100 with no room, and
   that the job is wired into the workflow the deploy runs. */

import { readFileSync, existsSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { PAGES, FLOOR, short } from './lighthouse/check.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('every page Lighthouse is pointed at is a real page, the front page first', () => {
  assert.equal(PAGES[0], '', 'the front page is not checked first');
  for (const p of PAGES) assert.ok(existsSync(new URL(`../${p}index.html`, import.meta.url)), `/${p} is not a page`);
  for (const slug of ['flurdle', 'your-place', 'covers', 'ember', 'tally']) assert.ok(PAGES.includes(`work/${slug}/`), `the ${slug} case study is not checked`);
});

test('accessibility, best practices and SEO are held at 100; performance at 90', () => {
  assert.deep(FLOOR, { performance: 0.9, accessibility: 1, 'best-practices': 1, seo: 1 });
  assert.deep(short({ performance: 0.97, accessibility: 1, 'best-practices': 1, seo: 1 }), []);
  assert.deep(short({ performance: 0.89, accessibility: 0.98, 'best-practices': 1, seo: 1 }), [['performance', 0.89], ['accessibility', 0.98]]);
  assert.deep(short({ performance: 1, accessibility: 1, 'best-practices': 1 }), [['seo', undefined]], 'a missing score passed');
});

test('the Lighthouse job runs on every pull request and before every deploy', () => {
  const site = read('.github/workflows/site.yml');
  assert.ok(/lighthouse:[\s\S]*?run: node tests\/lighthouse\/check\.mjs/.test(site), 'site.yml does not run the check');
  assert.ok(/uses: \.\/\.github\/workflows\/site\.yml/.test(read('.github/workflows/pages.yml')), 'the deploy does not wait for the site checks');
});
