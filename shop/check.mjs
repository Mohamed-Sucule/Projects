#!/usr/bin/env node
/* shop/check.mjs — before the shop opens, and whenever a price changes: does Prodigi know
   every SKU in the catalogue, what does each print cost to make and post to each delivery
   zone, and what is left after Stripe's fee?

     PRODIGI_API_KEY=… node shop/check.mjs            (sandbox)
     PRODIGI_API_KEY=… PRODIGI_ENV=live node shop/check.mjs

   It asks Prodigi for quotes only; it never places an order. It fails if a SKU is unknown or
   any print would sell at a loss. */

import { PRINTS, SHIPPING } from './catalogue.mjs';
import { PRODIGI } from './parts.mjs';

const key = process.env.PRODIGI_API_KEY;
if (!key) { console.error('Set PRODIGI_API_KEY (a sandbox key is fine).'); process.exit(2); }
const base = process.env.PRODIGI_ENV === 'live' ? PRODIGI.live : PRODIGI.sandbox;
/* Stripe's UK fees, roughly: 1.5% + 20p for UK cards, 3.25% + 20p for cards from outside the UK and EEA. */
const stripeFee = (pence, zone) => Math.round(pence * (zone === 'uk' ? 0.015 : zone === 'europe' ? 0.025 : 0.0325)) + 20;
const gbp = (p) => `£${(p / 100).toFixed(2)}`;

/* Prodigi prints near the buyer where it can, so the cost to make and post a print differs from
   one country to the next, even inside a zone. Ask for every country and judge each zone by its
   dearest. */
async function quote(sku, country) {
  const r = await fetch(`${base}quotes`, {
    method: 'POST',
    headers: { 'x-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ shippingMethod: 'Standard', destinationCountryCode: country, currencyCode: 'GBP', items: [{ sku, copies: 1, attributes: {}, assets: [{ printArea: 'default' }] }] }),
  });
  const j = await r.json().catch(() => ({}));
  const q = j.quotes?.[0];
  if (!r.ok || !q) throw new Error(j.outcome ?? `HTTP ${r.status}`);
  return Math.round(Number(q.costSummary.totalCost.amount) * 100);
}

let failed = false;
for (const [id, print] of Object.entries(PRINTS)) {
  for (const zone of SHIPPING) {
    let worst = null;
    for (const country of zone.countries) {
      try {
        const cost = await quote(print.sku, country);
        if (!worst || cost > worst.cost) worst = { country, cost };
      } catch (err) {
        console.log(`✗ ${id} (${print.sku}) to ${country}: ${err.message}`);
        failed = true;
      }
    }
    if (!worst) continue;
    const takings = print.price + zone.price;
    const fee = stripeFee(takings, zone.id);
    const left = takings - worst.cost - fee;
    if (left <= 0) failed = true;
    console.log(`${left > 0 ? '✓' : '✗'} ${print.label}, ${zone.label}: sells for ${gbp(takings)}; dearest to make and post is ${worst.country} at ${gbp(worst.cost)}; Stripe about ${gbp(fee)}; leaves at least ${gbp(left)}`);
  }
}
process.exit(failed ? 1 : 0);
