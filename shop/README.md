# The Your Place print shop, a concept

What if the poster on screen could be ordered as a real print, and arrive in the post? That's this shop. It's designed and built end to end, but it isn't hosted: it runs entirely in the browser, on GitHub Pages, like the rest of [Your Place](../your-place/). No accounts, no payments, no servers.

**[Try it →](https://mohamed-sucule.github.io/Projects/your-place/)** Make a poster in A4, A3 or A2, then use step 5, *Print it*.

## The journey

1. **Print it.** Choose where it's going and how many copies. The price comes from the shop, never from the page.
2. **Order.** The app makes the print file in the browser, as a JPEG at print resolution. It sends the file to the shop, which checks the file's shape and sharpness before anything can be paid for.
3. **Checkout.** This page shows what Stripe would be asked to show, built from the server's request, so the price is the server's. Example details are filled in, and no card details are asked for.
4. **Paid, printing, posted.** The buyer stays on the same poster. The order's progress updates by itself and ends with a tracking number. The address names the order, so a reload finds it again.

Every step says, with a **Concept** label, that nothing is charged, printed or posted.

## How it works

The shop's server is a real Cloudflare Worker ([`worker.mjs`](worker.mjs)). In the concept, Your Place runs that same code in the page, with Stripe and Prodigi (a print-on-demand lab) played by stand-ins ([`concept.ts`](../your-place/src/shop/concept.ts)). The stand-ins answer the way the real services do, so the server can't tell the difference:

```
Your Place                          the shop's server (worker.mjs)          stand-ins
──────────                          ──────────────────────────────          ─────────
asks what's for sale ─────────────▶ sizes, prices, delivery
sends the print file ─────────────▶ right shape? sharp enough?
"Order this print, £36.95" ───────▶ prices the order ──────────────────────▶ "Stripe": a checkout
checkout page ◀──────────────────────────────────────────────────────────── made from that request
"Pay" ─────────────────────────────────────────────────────────────────────▶ "Stripe": signed webhook
                                    checks the signature, sends to print ──▶ "Prodigi": takes the order
                                    serves the file by a signed link ◀────── fetches it
                                    takes the signed callback ◀──────────── "posted", with tracking
"Paid ✓ Printing ✓ Posted ✓" ◀────── the order page: no name, no address
```

It's built to the standards a real shop needs:

- **Prices come only from [`catalogue.mjs`](catalogue.mjs).** A price the page sends is ignored.
- **Nothing is paid for that can't be printed well.** The print file must be a JPEG of the right shape, at 150 dpi or more, before checkout opens.
- **Nothing is printed without Stripe's signature.** A paid order goes to print exactly once, however many times Stripe repeats itself, and even if the printer fails the first time.
- **Print files are never public.** The printer fetches each one by a signed link that expires.
- **The order page says how an order is doing, never where it's going.** It answers only to the order number with its private token.

In the concept, orders live in the browser tab's session storage and print files in memory. Nothing you type leaves the browser.

## Tests

- **[`tests/shop.test.mjs`](../tests/shop.test.mjs)**: 15 tests of the server alone, against stand-ins for Stripe, Prodigi and Cloudflare's storage. They cover each promise above, including Stripe repeating itself, the printer failing, forged signatures and expired links.
- **[`your-place/tests/unit/concept.test.ts`](../your-place/tests/unit/concept.test.ts)**: one order the whole way through the concept, from upload to posted, plus a reload, a blurry file and a forged checkout.
- **[`your-place/tests/e2e/shop.spec.ts`](../your-place/tests/e2e/shop.spec.ts)**: the journey in a real browser, on a desktop and a phone. It checks that the file shown at checkout is A3's shape and sharp enough, that checkout passes an accessibility check, and that an order goes from paid to posted and survives a reload.
- **[`shop.yml`](../.github/workflows/shop.yml)**: builds the Worker with Cloudflare's own tool on every change, to show it would deploy.

## Making it real

None of this is needed for the concept, but this is what would change:

1. **Accounts:** Cloudflare, Stripe and Prodigi.
2. **Check the products:** confirm the product codes in [`catalogue.mjs`](catalogue.mjs) against Prodigi's catalogue, and that the prices cover its costs. They were written from Prodigi's v4 API and haven't been checked against it.
3. **Deploy:** deploy the Worker with [`wrangler.jsonc`](wrangler.jsonc), and set its secrets with `wrangler secret put`.
4. **Webhook:** point a Stripe webhook at `/api/stripe`.
5. **Switch the app over:** have Your Place call the Worker over the network instead of in the page, and send buyers to Stripe's own checkout instead of this one.
6. **Legal:** publish terms of sale and a privacy notice. Personalised prints are exempt from the 14-day right to cancel, but not from the right to a replacement or refund when faulty.

## What's in here

| File | |
|---|---|
| [`worker.mjs`](worker.mjs) | the routes, checkout, webhooks, sending orders to print, the order page |
| [`catalogue.mjs`](catalogue.mjs) | sizes, paper, prices, delivery zones, and the file checks |
| [`parts.mjs`](parts.mjs) | reading JPEG sizes, signing, Stripe's form encoding and signatures, Prodigi's order shape |
| [`wrangler.jsonc`](wrangler.jsonc) | the Worker's settings, for Cloudflare (no secrets) |
| `*.d.mts` | types, for Your Place, which runs the server in the browser |
