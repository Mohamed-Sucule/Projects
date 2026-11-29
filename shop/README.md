# The Your Place shop

Order the poster on screen as a real print, and it's printed and posted to you. [Your Place](../your-place/) makes the poster in the browser. This folder is the small server that takes payment with **Stripe** and has the print made and posted by **Prodigi**. Prodigi is a print-on-demand lab that prints close to the buyer.

**The shop is closed.** Everything is built and tested, but no account is connected. While it is closed the app shows no shop at all, so the site works exactly as it did before. The steps below open it, in a sandbox first.

## How an order goes

```
Your Place (GitHub Pages)                 the shop (Cloudflare Worker + R2)            Stripe / Prodigi
──────────────────────────                ─────────────────────────────────            ────────────────
asks what's for sale ───────────────────▶ GET  /api/shop     sizes, prices, delivery
makes the print file (JPEG, ≥150 dpi)
sends it ───────────────────────────────▶ POST /api/prints   right shape? sharp enough?
                                                             kept in uploads/ for 2 days
"Order this print, £36.95" ─────────────▶ POST /api/checkout price worked out here ────▶ Checkout page
                                                                                        buyer pays
                                          POST /api/stripe   ◀── signed webhook ──────  paid
                                                             file kept in prints/
                                                             order placed ────────────▶ Prodigi prints
                                          GET  /api/files/…  ◀── signed, expiring link ─ fetches the file
                                          POST /api/prodigi  ◀── signed per order ─────── printing, posted
back from checkout, over the same poster
"Paid ✓ Printing ✓ Posted" ◀────────────── GET /api/orders/… (order number + private token, no address)
```

## What it promises, and where that's tested

[`tests/shop.test.mjs`](../tests/shop.test.mjs) runs the Worker against stand-ins for Stripe, Prodigi and R2. [`your-place/tests/e2e/shop.spec.ts`](../your-place/tests/e2e/shop.spec.ts) runs the real app against a stand-in shop, on a desktop and a phone.

- **Prices come only from the server** ([`catalogue.mjs`](catalogue.mjs)). The app shows them; it never sends one.
- **Nothing is paid for that can't be printed well.** The print file must be a JPEG of the right shape, at 150 dpi or more, before checkout opens.
- **Nothing is printed without Stripe's signature**, and a paid order is sent to Prodigi exactly once, however many times Stripe repeats itself. If Prodigi fails, the webhook fails, Stripe tries again, and the order is still placed only once.
- **Print files are not public.** Prodigi fetches each one by a signed link that expires after 30 days.
- **The order page says how an order is doing, never where it's going.** It needs the order number and a private token, and it never shows a name, address or email.
- **The shop is shut unless it's fully set up.** It needs `OPEN` set to `"true"` and every secret below; otherwise every route but `/api/shop` answers 503.

## What hasn't been checked against the real services

The machine this was built on couldn't reach Stripe, Prodigi or Cloudflare.

- **Prodigi.** The request shapes and the product codes (`GLOBAL-FAP-A4`, `GLOBAL-FAP-A3`, `GLOBAL-FAP-A2`, fine art paper) were written from memory of Prodigi's v4 API. Step 3 below checks them against Prodigi before anything is sold.
- **Stripe.** The Checkout and webhook code follow Stripe's documented API, but they have not been run against a real account. Step 7 is that run, in test mode.
- **Cloudflare.** The Worker has been built with the real deploy tool, and it has served uploads in Cloudflare's own runtime on a laptop. It has not been deployed.

## Opening the shop

You need about an hour, three accounts and a card. Nothing here costs money until a real order is placed. Cloudflare's free plan covers the Worker and the storage, but R2 may ask for a card even inside its free allowance.

### 1. Accounts

| Service | What for | What you need from it |
|---|---|---|
| [Cloudflare](https://dash.cloudflare.com) | runs the shop, keeps the print files | the account ID, and an API token made from the **Edit Cloudflare Workers** template |
| [Stripe](https://dashboard.stripe.com) | takes payment, sends the receipt | a test-mode and a live secret key |
| [Prodigi](https://dashboard.prodigi.com) | prints and posts | a sandbox and a live API key; a card on file for live orders (Prodigi bills you per order) |
| [Resend](https://resend.com) (optional) | the one email the shop sends itself: "it's been posted", with tracking | an API key and a sending address on a domain you own |

On Stripe, either use the account Flurdle already has, or add a second account under the same login (**Account menu → New account**). A second one is cleaner: the buyer's bank statement and receipt then say *Your Place*, not *Flurdle*.

### 2. Storage

```sh
cd shop
npx wrangler@4.158.0 login
npx wrangler@4.158.0 r2 bucket create yourplace-prints
# files people send but don't pay for are deleted after two days
npx wrangler@4.158.0 r2 bucket lifecycle add yourplace-prints uploads-two-days uploads/ --expire-days 2
# paid print files after 90 days: long enough to reprint one that arrives damaged
npx wrangler@4.158.0 r2 bucket lifecycle add yourplace-prints prints-ninety-days prints/ --expire-days 90
```

### 3. Check the products and the margins

```sh
PRODIGI_API_KEY=<sandbox key> node shop/check.mjs
```

[`check.mjs`](check.mjs) asks Prodigi for a quote, never an order, for every size to every country the shop posts to. For each size and delivery zone it prints what the shop charges, what Prodigi charges for the dearest country in that zone, and Stripe's fee. It fails if Prodigi doesn't know a product code, or if anything would sell at a loss.

If a product code is wrong, look it up in Prodigi's product catalogue in the dashboard. Change `sku` in [`catalogue.mjs`](catalogue.mjs) and run the check again. Prices are in pence in the same file.

### 4. Deploy

```sh
npx wrangler@4.158.0 deploy
```

It prints the Worker's address, `https://yourplace-shop.<your-subdomain>.workers.dev`. If that isn't what `SHOP_URL` says in [`wrangler.jsonc`](wrangler.jsonc), change `SHOP_URL` and deploy again: Prodigi fetches files and reports back at that address.

### 5. Secrets

Each is set once and never written into the repository:

```sh
npx wrangler@4.158.0 secret put STRIPE_SECRET_KEY       # sk_test_… for now
npx wrangler@4.158.0 secret put PRODIGI_API_KEY         # the sandbox key for now
npx wrangler@4.158.0 secret put FILE_SECRET             # paste the output of: openssl rand -hex 32
npx wrangler@4.158.0 secret put STRIPE_WEBHOOK_SECRET   # from step 6
# optional, for the "it's been posted" email
npx wrangler@4.158.0 secret put RESEND_API_KEY          # and set MAIL_FROM in wrangler.jsonc
```

### 6. Stripe

In test mode first, then again in live mode:

- **Webhook.** Developers → Webhooks → Add endpoint: `https://<the Worker's address>/api/stripe`. The events are `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `checkout.session.expired`. Its signing secret (`whsec_…`) is `STRIPE_WEBHOOK_SECRET`.
- **Receipts.** Settings → Customer emails → turn on **Successful payments**. Stripe's receipt is the order confirmation.
- **Public details.** Settings → Business → Public details: the business name, a support email, and the addresses of the terms and privacy pages from step 8. Checkout shows them.

### 7. Open it in the sandbox, and buy a print

1. In [`wrangler.jsonc`](wrangler.jsonc), set `"OPEN": "true"` and deploy.
2. On GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**. Name it `SHOP_URL` and give it the Worker's address. The next deploy of the site builds Your Place with the shop in it ([`pages.yml`](../.github/workflows/pages.yml)).
3. Make a poster, choose A4, A3 or A2, and order it. Pay with Stripe's test card `4242 4242 4242 4242`, any future date and any CVC.
4. Check four things:
   - you come back to the same poster, with *Paid ✓*;
   - the order is in Prodigi's sandbox dashboard;
   - Prodigi's preview of the print is the poster you made;
   - *Printing* ticks over once Prodigi says so.

If an order goes wrong, its record says why: `npx wrangler@4.158.0 r2 object get yourplace-prints/orders/<YP-…>.json --remote --pipe`. Live logs: `npx wrangler@4.158.0 tail`.

### 8. Go live

1. Have the drafts in [`legal/`](legal/) checked, fill in the gaps marked `[…]`, and publish them. One simple way is as pages in `your-place/public/`.
2. Switch the secrets to live: `STRIPE_SECRET_KEY` (`sk_live_…`), `STRIPE_WEBHOOK_SECRET` (the live endpoint's), and `PRODIGI_API_KEY` (live). Set `"PRODIGI_ENV": "live"` and deploy.
3. Run `PRODIGI_API_KEY=<live key> PRODIGI_ENV=live node shop/check.mjs`: live prices can differ from the sandbox's.
4. Order one print to yourself and check it when it arrives.

To close the shop again at any time, set `"OPEN": "false"` and deploy. The app stops showing it straight away, and orders already paid for carry on.

### Deploying from GitHub

[`shop.yml`](../.github/workflows/shop.yml) runs the shop's tests and builds the Worker whenever this folder changes. Once the repository has the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, it also deploys on every merge to `main`. Deploying never touches the secrets from step 5.

## Running an order by hand

- **Refunds** are made in Stripe (Payments → the payment → Refund). If Prodigi hasn't started printing, cancel the order in Prodigi's dashboard too.
- **A damaged or faulty print** is reprinted by placing the same order again in Prodigi's dashboard. The print file is in the bucket at `prints/<YP-…>.jpg` for 90 days, and Prodigi usually asks for a photo of the damage to refund its side.
- **An order marked `needs-attention`** was paid for but couldn't be sent to print. The last entry of its `history` says why. Stripe keeps retrying for three days, so fixing the cause (a wrong product code, Prodigi's account not funded) usually sends it on its own. Otherwise, place it in Prodigi's dashboard or refund it.

## What's in here

| File | |
|---|---|
| [`worker.mjs`](worker.mjs) | the routes, checkout, webhooks, sending orders to print |
| [`catalogue.mjs`](catalogue.mjs) | sizes, paper, prices, delivery zones, and the file checks |
| [`parts.mjs`](parts.mjs) | reading JPEG sizes, signing, Stripe's form encoding and signatures, Prodigi's order shape |
| [`check.mjs`](check.mjs) | the product and margin check against Prodigi's quotes |
| [`wrangler.jsonc`](wrangler.jsonc) | the Worker's settings (no secrets) |
| [`legal/`](legal/) | draft terms of sale and privacy notice, not yet reviewed |

Not built yet, on purpose: frames, discount codes, VAT. Below the UK VAT threshold no VAT is charged; if that changes, Stripe Tax can add it at checkout.
