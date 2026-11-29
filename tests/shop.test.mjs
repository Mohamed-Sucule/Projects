/* tests/shop.test.mjs — the Your Place shop (shop/worker.mjs), against stand-ins for Stripe,
   Prodigi and Cloudflare R2.

   Money and a printer are on the other end of this server, so every promise it makes is
   checked here: it stays shut until it is set up; a price only ever comes from the catalogue;
   a print file is the right shape and sharp enough before anyone pays for it; nothing is
   printed without Stripe's signature; a paid order goes to print exactly once, however often
   Stripe repeats itself and even when Prodigi fails the first time; the printer fetches the file
   by a link that is signed and runs out; and the order page shows how an order is doing,
   never who it is for or where it is going. */

import { readFileSync } from 'node:fs';
import { test, assert } from './harness.mjs';
import { handle } from '../shop/worker.mjs';
import { PRINTS, SHIPPING, fitsPrint, publicCatalogue } from '../shop/catalogue.mjs';
import { jpegSize, stripeHeader, form, readCallback, fileLink } from '../shop/parts.mjs';

/* ── stand-ins ────────────────────────────────────────────────────────── */

function fakeR2() {
  const store = new Map();
  const bytesOf = (v) => (typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : new Uint8Array(v));
  const obj = (o) => o && ({
    size: o.bytes.length,
    customMetadata: o.customMetadata,
    httpMetadata: o.httpMetadata,
    text: async () => new TextDecoder().decode(o.bytes),
    arrayBuffer: async () => o.bytes.slice().buffer,
    body: new Blob([o.bytes]).stream(),
  });
  return {
    store,
    async put(key, value, opts = {}) { store.set(key, { bytes: bytesOf(value), customMetadata: opts.customMetadata ?? {}, httpMetadata: opts.httpMetadata ?? {} }); },
    async get(key) { return obj(store.get(key)); },
    async head(key) { const o = store.get(key); return o ? { size: o.bytes.length, customMetadata: o.customMetadata } : null; },
    async delete(key) { store.delete(key); },
  };
}

function world({ open = true, prodigiFails = 0 } = {}) {
  const calls = { stripe: [], prodigi: [], mail: [] };
  const prodigiByKey = new Map();
  let failures = prodigiFails;
  let now = Date.parse('2026-12-01T10:00:00Z');
  const env = {
    OPEN: open ? 'true' : 'false',
    SITE_URL: 'https://example.github.io/Projects/your-place',
    SHOP_URL: 'https://shop.example.workers.dev',
    ALLOWED_ORIGINS: 'https://example.github.io, http://localhost:5173',
    PRODIGI_ENV: 'sandbox',
    STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', PRODIGI_API_KEY: 'prodigi_test', FILE_SECRET: 'file-secret-for-tests',
    RESEND_API_KEY: 're_test', MAIL_FROM: 'Your Place <prints@example.com>',
    PRINTS: fakeR2(),
    NOW: () => now,
    FETCH: async (href, init = {}) => {
      if (href.startsWith('https://api.stripe.com/v1/checkout/sessions')) {
        calls.stripe.push({ href, headers: init.headers, body: new URLSearchParams(init.body) });
        const n = calls.stripe.length;
        return Response.json({ id: `cs_test_${n}`, url: `https://checkout.stripe.com/c/pay/cs_test_${n}` });
      }
      if (href.startsWith('https://api.sandbox.prodigi.com/v4.0/Orders')) {
        const body = JSON.parse(init.body);
        calls.prodigi.push({ href, headers: init.headers, body });
        if (failures > 0) { failures--; return Response.json({ outcome: 'InternalServerError' }, { status: 500 }); }
        if (!prodigiByKey.has(body.idempotencyKey)) prodigiByKey.set(body.idempotencyKey, `ord_${prodigiByKey.size + 1}`);
        return Response.json({ outcome: 'Created', order: { id: prodigiByKey.get(body.idempotencyKey), status: { stage: 'InProgress', issues: [] } } });
      }
      if (href === 'https://api.resend.com/emails') { calls.mail.push(JSON.parse(init.body)); return Response.json({ id: 'mail_1' }); }
      throw new Error(`unexpected fetch ${href}`);
    },
  };
  return { env, calls, prodigiOrders: prodigiByKey, tick: (ms) => { now += ms; } };
}

/** A JPEG header of a given size: enough for the server, which reads only its frame header. */
function jpeg(width, height, pad = 64) {
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
  const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof, ...new Array(pad).fill(0), 0xff, 0xd9]);
}

const call = (env, method, path, { body, headers = {} } = {}) =>
  handle(new Request(`${env.SHOP_URL}${path}`, { method, body, headers }), env);
const send = async (env, method, path, opts) => { const r = await call(env, method, path, opts); return { status: r.status, body: await r.json().catch(() => null), headers: r.headers }; };

async function uploadA3(env, w = 3508, h = 4961) {
  const bytes = jpeg(w, h);
  return send(env, 'POST', '/api/prints?size=a3&orientation=portrait', { body: bytes, headers: { 'content-type': 'image/jpeg', 'content-length': String(bytes.length) } });
}
async function startCheckout(env, extra = {}) {
  const { body: up } = await uploadA3(env);
  const r = await send(env, 'POST', '/api/checkout', {
    body: JSON.stringify({ file: up.file, size: 'a3', orientation: 'portrait', copies: 1, region: 'uk', title: 'Zürich', subtitle: 'Switzerland', link: '?lat=47.37&lon=8.54&t=Z%C3%BCrich', ...extra }),
    headers: { 'content-type': 'application/json' },
  });
  return { ...r, file: up.file };
}
function paidEvent(orderId, overrides = {}) {
  return JSON.stringify({
    type: 'checkout.session.completed',
    data: { object: {
      id: 'cs_test_1', payment_status: 'paid', amount_total: 3695, client_reference_id: orderId, metadata: { order: orderId },
      customer_details: { email: 'buyer@example.com', name: 'Ada Buyer', phone: '+44 7700 900123' },
      collected_information: { shipping_details: { name: 'Ada Buyer', address: { line1: '1 High Street', line2: 'Flat 2', city: 'Birmingham', postal_code: 'B1 1AA', country: 'GB', state: '' } } },
      ...overrides,
    } },
  });
}
async function stripeSays(w, body, secret = w.env.STRIPE_WEBHOOK_SECRET) {
  return send(w.env, 'POST', '/api/stripe', { body, headers: { 'stripe-signature': await stripeHeader(secret, body, w.env.NOW()), 'content-type': 'application/json' } });
}

/* ── the catalogue ────────────────────────────────────────────────────── */

test('the shop sells the poster sizes the app makes, at whole prices, and posts each country one way', () => {
  const sizes = readFileSync(new URL('../packages/poster-kit/src/sizes.ts', import.meta.url), 'utf8');
  for (const [id, p] of Object.entries(PRINTS)) {
    assert.ok(sizes.includes(`${id}: { kind: 'print', label: '${p.label}', mm: [${p.mm[0]}, ${p.mm[1]}] }`), `${id} is not a print size the app makes, at the same size`);
    assert.ok(Number.isInteger(p.price) && p.price >= 1000, `${id} costs ${p.price} pence`);
    assert.ok(/^GLOBAL-[A-Z]+-[A-Z0-9]+$/.test(p.sku), `${id} has no Prodigi SKU`);
  }
  const seen = new Set();
  for (const z of SHIPPING) for (const c of z.countries) { assert.ok(!seen.has(c), `${c} is in two delivery zones`); seen.add(c); }
  assert.ok(seen.has('GB'), 'the shop does not post in the UK');
  const shown = publicCatalogue();
  assert.ok(!JSON.stringify(shown).includes('GLOBAL-'), 'the app is told the printer’s SKUs');
});

test('a print file is the right shape and sharp enough, or it is refused', () => {
  assert.deep(fitsPrint('a3', 'portrait', 3508, 4961), { ok: true, dpi: 300 });
  assert.equal(fitsPrint('a3', 'landscape', 3508, 4961).why, 'shape', 'a portrait file passes for a landscape print');
  assert.equal(fitsPrint('a2', 'portrait', 1500, 2121).why, 'resolution', 'a blurry A2 passes');
  assert.equal(fitsPrint('square', 'portrait', 3000, 3000).why, 'size', 'a size the shop does not print passes');
  assert.deep(jpegSize(jpeg(1234, 567)), { width: 1234, height: 567 });
  assert.equal(jpegSize(new TextEncoder().encode('GIF89a not a jpeg')), null);
});

/* ── shut until set up ────────────────────────────────────────────────── */

test('the shop is shut until every setting is there, and says so', async () => {
  const w = world({ open: false });
  const { body } = await send(w.env, 'GET', '/api/shop');
  assert.equal(body.open, false);
  assert.equal((await uploadA3(w.env)).status, 503);
  assert.equal((await send(w.env, 'POST', '/api/checkout', { body: '{}' })).status, 503);
  const half = world();
  delete half.env.PRODIGI_API_KEY;
  assert.equal((await send(half.env, 'GET', '/api/shop')).body.open, false, 'the shop opens without a printer');
});

test('only the app’s own pages may call the shop from a browser', async () => {
  const w = world();
  const ok = await call(w.env, 'GET', '/api/shop', { headers: { origin: 'https://example.github.io' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://example.github.io');
  const no = await call(w.env, 'GET', '/api/shop', { headers: { origin: 'https://evil.example' } });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
  assert.equal((await call(w.env, 'OPTIONS', '/api/checkout', { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call(w.env, 'OPTIONS', '/api/checkout', { headers: { origin: 'http://localhost:5173' } })).status, 204);
});

/* ── the print file ───────────────────────────────────────────────────── */

test('uploads: only JPEGs, only print sizes, the right shape, enough pixels, not too big', async () => {
  const w = world();
  const ok = await uploadA3(w.env);
  assert.equal(ok.status, 200);
  assert.ok(/^[A-Z0-9]{12}$/.test(ok.body.file));
  assert.equal(w.env.PRINTS.store.get(`uploads/${ok.body.file}.jpg`).customMetadata.size, 'a3');
  const png = await send(w.env, 'POST', '/api/prints?size=a3', { body: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), headers: { 'content-type': 'image/png' } });
  assert.equal(png.status, 415);
  const fake = await send(w.env, 'POST', '/api/prints?size=a3', { body: new TextEncoder().encode('hello'), headers: { 'content-type': 'image/jpeg' } });
  assert.equal(fake.status, 415, 'something that only says it is a JPEG');
  assert.equal((await uploadA3(w.env, 4961, 3508)).status, 422, 'a landscape file for a portrait print');
  assert.equal((await uploadA3(w.env, 1000, 1414)).status, 422, 'a file too small to print at A3');
  const square = await send(w.env, 'POST', '/api/prints?size=square', { body: jpeg(3000, 3000), headers: { 'content-type': 'image/jpeg' } });
  assert.equal(square.status, 400);
  const huge = await send(w.env, 'POST', '/api/prints?size=a3', { body: jpeg(3508, 4961), headers: { 'content-type': 'image/jpeg', 'content-length': String(60 * 1024 * 1024) } });
  assert.equal(huge.status, 413);
});

/* ── paying ───────────────────────────────────────────────────────────── */

test('checkout charges the catalogue’s price, whatever the browser says, and posts only where it can', async () => {
  const w = world();
  const r = await startCheckout(w.env, { price: 1, unit_amount: 1, total: 1 });
  assert.equal(r.status, 200);
  assert.ok(r.body.url.startsWith('https://checkout.stripe.com/'));
  const f = w.calls.stripe[0].body;
  assert.equal(f.get('line_items[0][price_data][unit_amount]'), String(PRINTS.a3.price));
  assert.equal(f.get('line_items[0][price_data][currency]'), 'gbp');
  assert.equal(f.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), String(SHIPPING[0].price));
  assert.equal(f.get('shipping_address_collection[allowed_countries][0]'), 'GB');
  assert.equal(f.getAll('shipping_address_collection[allowed_countries][1]').length, 0, 'UK delivery takes addresses abroad');
  assert.equal(f.get('mode'), 'payment');
  const back = new URL(f.get('success_url'));
  assert.equal(back.origin + back.pathname, `${w.env.SITE_URL}/`);
  assert.equal(back.searchParams.get('order'), r.body.order);
  assert.ok(/^[0-9a-f]{32}$/.test(back.searchParams.get('token')), 'the way back does not carry the order’s token');
  assert.equal(back.searchParams.get('lat'), '47.37', 'the way back loses the poster');
  assert.equal(f.get('cancel_url'), `${w.env.SITE_URL}/?lat=47.37&lon=8.54&t=Z%C3%BCrich`, 'cancelling does not go back to the same poster');
  assert.ok(/personalised print/.test(f.get('custom_text[submit][message]')), 'the buyer is not told a personalised print is not returnable');
  const order = JSON.parse(new TextDecoder().decode(w.env.PRINTS.store.get(`orders/${r.body.order}.json`).bytes));
  assert.equal(order.status, 'awaiting-payment');
  assert.equal(order.total, PRINTS.a3.price + SHIPPING[0].price);
});

test('checkout refuses what it cannot sell', async () => {
  const w = world();
  assert.equal((await startCheckout(w.env, { copies: 0 })).status, 400);
  assert.equal((await startCheckout(w.env, { copies: 99 })).status, 400);
  assert.equal((await startCheckout(w.env, { region: 'moon' })).status, 400);
  assert.equal((await startCheckout(w.env, { size: 'a2' })).status, 409, 'an A3 file sold as an A2');
  assert.equal((await startCheckout(w.env, { file: 'NOTAFILE1234' })).status, 404);
  const sneaky = await startCheckout(w.env, { link: 'javascript:alert(1)' });
  assert.equal(sneaky.status, 200);
  assert.equal(w.calls.stripe.at(-1).body.get('cancel_url'), `${w.env.SITE_URL}/`, 'a strange link is sent back to the buyer');
  assert.equal(w.calls.stripe.length, 1, 'Stripe was asked about orders that were refused');
});

/* ── printing ─────────────────────────────────────────────────────────── */

test('nothing is printed without Stripe’s signature, or with an old one', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  const body = paidEvent(order);
  assert.equal((await send(w.env, 'POST', '/api/stripe', { body, headers: { 'content-type': 'application/json' } })).status, 400);
  assert.equal((await stripeSays(w, body, 'whsec_someone_else')).status, 400);
  const stale = `t=${Math.floor(w.env.NOW() / 1000) - 3600},v1=00`;
  assert.equal((await send(w.env, 'POST', '/api/stripe', { body, headers: { 'stripe-signature': stale } })).status, 400);
  assert.equal(w.calls.prodigi.length, 0, 'something reached the printer');
});

test('a paid order goes to print once, with the address Stripe took and a signed link to its file', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  assert.equal((await stripeSays(w, paidEvent(order))).status, 200);
  assert.equal((await stripeSays(w, paidEvent(order))).status, 200);
  assert.equal(w.calls.prodigi.length, 1, 'Stripe saying it twice printed it twice');
  const sent = w.calls.prodigi[0];
  assert.equal(sent.headers['x-api-key'], 'prodigi_test');
  assert.equal(sent.body.merchantReference, order);
  assert.equal(sent.body.idempotencyKey, order);
  assert.equal(sent.body.items[0].sku, PRINTS.a3.sku);
  assert.equal(sent.body.items[0].copies, 1);
  assert.deep(sent.body.recipient.address, { line1: '1 High Street', line2: 'Flat 2', postalOrZipCode: 'B1 1AA', countryCode: 'GB', townOrCity: 'Birmingham' });
  assert.equal(sent.body.recipient.name, 'Ada Buyer');
  const asset = new URL(sent.body.items[0].assets[0].url);
  assert.equal(asset.origin + asset.pathname, `${w.env.SHOP_URL}/api/files/${order}.jpg`);
  const file = await call(w.env, 'GET', asset.pathname + asset.search);
  assert.equal(file.status, 200, 'the printer cannot fetch the file');
  assert.equal(file.headers.get('content-type'), 'image/jpeg');
  const record = JSON.parse(new TextDecoder().decode(w.env.PRINTS.store.get(`orders/${order}.json`).bytes));
  assert.equal(record.status, 'printing');
  assert.equal(record.prodigiId, 'ord_1');
});

test('when the printer fails, Stripe is asked to try again, and the retry still prints only once', async () => {
  const w = world({ prodigiFails: 1 });
  const { body: { order } } = await startCheckout(w.env);
  assert.equal((await stripeSays(w, paidEvent(order))).status, 500, 'a failure was swallowed, so Stripe will not retry');
  assert.equal((await stripeSays(w, paidEvent(order))).status, 200);
  assert.equal(w.prodigiOrders.size, 1, 'the retry made a second print');
  assert.equal(w.calls.prodigi[0].body.idempotencyKey, w.calls.prodigi[1].body.idempotencyKey);
});

test('an unpaid or expired checkout is never printed', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  await stripeSays(w, paidEvent(order, { payment_status: 'unpaid' }));
  await stripeSays(w, JSON.stringify({ type: 'checkout.session.expired', data: { object: { client_reference_id: order, metadata: { order } } } }));
  assert.equal(w.calls.prodigi.length, 0);
  const record = JSON.parse(new TextDecoder().decode(w.env.PRINTS.store.get(`orders/${order}.json`).bytes));
  assert.equal(record.status, 'expired');
});

test('the printer’s link to a file only works signed, and not for ever', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  await stripeSays(w, paidEvent(order));
  const good = new URL(w.calls.prodigi[0].body.items[0].assets[0].url);
  const tampered = good.pathname + good.search.replace(/sig=[0-9a-f]{4}/, 'sig=0000');
  assert.equal((await call(w.env, 'GET', tampered)).status, 403);
  const other = await fileLink(w.env.SHOP_URL, 'not-the-secret', `${order}.jpg`, Math.floor(w.env.NOW() / 1000) + 60);
  assert.equal((await call(w.env, 'GET', new URL(other).pathname + new URL(other).search)).status, 403);
  w.tick(31 * 86400 * 1000);
  assert.equal((await call(w.env, 'GET', good.pathname + good.search)).status, 403, 'a month later the link still works');
});

test('Prodigi’s word that it has posted a print is believed only when signed, and the buyer is told once', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  await stripeSays(w, paidEvent(order));
  const cb = new URL(w.calls.prodigi[0].body.callbackUrl);
  const shipped = JSON.stringify({
    specversion: '1.0', type: 'com.prodigi.order.status.stage.changed#Complete',
    data: { order: { id: 'ord_1', merchantReference: order, status: { stage: 'Complete', issues: [] }, shipments: [{ carrier: { name: 'Royal Mail' }, tracking: { number: 'RM123', url: 'https://track.example/RM123' }, dispatchDate: '2026-12-03' }] } },
  });
  const forged = cb.pathname + cb.search.replace(/sig=[0-9a-f]+/, 'sig=nope');
  assert.equal((await send(w.env, 'POST', forged, { body: shipped })).status, 403);
  const elsewhere = `/api/prodigi?order=YP-ZZZZZZ&sig=${cb.searchParams.get('sig')}`;
  assert.equal((await send(w.env, 'POST', elsewhere, { body: shipped })).status, 403, 'one order’s signature works for another');
  assert.equal((await send(w.env, 'POST', cb.pathname + cb.search, { body: shipped })).status, 200);
  assert.equal((await send(w.env, 'POST', cb.pathname + cb.search, { body: shipped })).status, 200);
  assert.equal(w.calls.mail.length, 1, 'the buyer was told twice, or not at all');
  assert.ok(w.calls.mail[0].text.includes('https://track.example/RM123'));
  assert.deep(w.calls.mail[0].to, ['buyer@example.com']);
  assert.equal(readCallback(JSON.parse(shipped)).status, 'shipped');
});

/* ── the order page ───────────────────────────────────────────────────── */

test('the order page says how it is going to whoever holds the link, and nothing about who or where', async () => {
  const w = world();
  const { body: { order } } = await startCheckout(w.env);
  const token = new URL(w.calls.stripe[0].body.get('success_url')).searchParams.get('token');
  assert.equal((await send(w.env, 'GET', `/api/orders/${order}?token=wrong`)).status, 404);
  let s = await send(w.env, 'GET', `/api/orders/${order}?token=${token}`);
  assert.deep(s.body.steps.map((x) => x.done), [false, false, false]);
  await stripeSays(w, paidEvent(order));
  s = await send(w.env, 'GET', `/api/orders/${order}?token=${token}`);
  assert.equal(s.status, 200);
  assert.deep(s.body.steps.map((x) => x.done), [true, true, false]);
  assert.equal(s.body.size, 'A3');
  const said = JSON.stringify(s.body);
  for (const secret of ['buyer@example.com', 'High Street', 'B1 1AA', 'Ada', '7700', 'token', 'ord_1', 'cs_test']) assert.ok(!said.includes(secret), `the order page shows ${secret}`);
});

test('Stripe’s forms are encoded the way its API reads them', () => {
  const f = form({ a: 1, b: { c: 'x', d: [{ e: 2 }, { e: 3 }] }, skip: undefined });
  assert.equal(f.toString(), 'a=1&b%5Bc%5D=x&b%5Bd%5D%5B0%5D%5Be%5D=2&b%5Bd%5D%5B1%5D%5Be%5D=3');
});
