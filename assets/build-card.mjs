#!/usr/bin/env node
/* assets/build-card.mjs — draws assets/og-card.html to assets/og-card.png, 1200×630.

     node assets/build-card.mjs

   The card shows the front page's own night: the scene between the markers in
   index.html is put into the card where its marker is, so the two never drift. */

import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scene = home.slice(home.indexOf('<!-- scene -->'), home.indexOf('<!-- /scene -->'));
const card = fileURLToPath(new URL('./og-card.render.html', import.meta.url));
writeFileSync(card, readFileSync(new URL('./og-card.html', import.meta.url), 'utf8').replace('<!-- scene -->', scene));
const out = fileURLToPath(new URL('./og-card.png', import.meta.url));

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await tab.goto(pathToFileURL(card).href, { waitUntil: 'load' });
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: out });
await browser.close();
rmSync(card);
console.log(`wrote ${out}`);
