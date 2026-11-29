/* shop/worker.mjs — the Your Place shop: a poster made in the browser, printed and posted.

   A Cloudflare Worker with one R2 bucket (PRINTS), deployed on its own (shop/wrangler.jsonc).
   The app on GitHub Pages talks to it; it talks to Stripe (payment) and Prodigi (printing and
   posting). Nothing here renders a map: the app already makes print files, so it makes the
   print file too, and the server checks it, keeps it, charges for it and sends it to print.

     GET  /api/shop                 open or not, sizes, prices and delivery          → 200
     POST /api/prints?size&orientation   the print file, a JPEG              → { file }
     POST /api/checkout             { file, size, orientation, copies, region, title, subtitle, link }
                                    → { url } of a Stripe Checkout page, priced here
     POST /api/stripe               Stripe's webhook, signed: a paid order goes to print
     GET  /api/files/:name          a print file, for Prodigi, by a signed link that expires
     POST /api/prodigi              Prodigi's callbacks, signed per order: printing, shipped
     GET  /api/orders/:id?token     how an order is getting on, for the person who paid

   Promises it keeps, each tested in tests/shop.test.mjs against stand-ins for Stripe, Prodigi
   and R2: a price comes only from shop/catalogue.mjs; a file is the right shape and sharp
   enough before anyone pays for it; nothing is printed without Stripe's signature; a paid
   order is sent to print exactly once however many times Stripe repeats itself; and the order
   page shows how an order is doing, never where it is going.

   It isn't deployed. Your Place runs this same code in the browser as a concept shop, with
   Stripe and Prodigi played by stand-ins (your-place/src/shop/concept.ts), through the FETCH and
   NOW hooks below. Deployed, it would stay closed until every setting below is there and OPEN is
   "true": until then /api/shop says so, and every other address answers 503.

   Settings (wrangler.jsonc vars): OPEN, SITE_URL (the app, where buyers come back to),
   SHOP_URL (this Worker), ALLOWED_ORIGINS (comma separated), PRODIGI_ENV (sandbox | live).
   Secrets (npx wrangler secret put …): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
   PRODIGI_API_KEY, FILE_SECRET (any long random string). Optional: RESEND_API_KEY and
   MAIL_FROM, for the email that says a print has been posted. */

import { CURRENCY, MAX_BYTES, MAX_COPIES, PAPER, PRINTS, SHIPPING, fitsPrint, isPrintSize, publicCatalogue } from './catalogue.mjs';
import { PRODIGI, addressOf, fileLink, fileLinkOk, form, jpegSize, prodigiOrder, randomId, randomToken, readCallback, same, sign, verifyStripe } from './parts.mjs';

const STRIPE = 'https://api.stripe.com/v1/';
const STRIPE_VERSION = '2024-06-20';
const FILE_DAYS = 30;

export default { fetch: (request, env) => handle(request, env) };

const out = (env) => env.FETCH ?? fetch;
const nowOf = (env) => (env.NOW ? env.NOW() : Date.now());
export const isOpen = (env) => env.OPEN === 'true' && Boolean(
  env.PRINTS && env.SITE_URL && env.SHOP_URL && env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.PRODIGI_API_KEY && env.FILE_SECRET,
);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

/** CORS: only the app's own addresses may call this from a browser. Stripe and Prodigi call it server to server. */
function corsFor(request, env) {
  const origin = request.headers.get('origin');
  if (!origin) return null;
  const allowed = String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return null;
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600', vary: 'origin' };
}

export async function handle(request, env) {
  const url = new URL(request.url);
  const cors = corsFor(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: cors ? 204 : 403, headers: cors ?? {} });
  let res;
  try {
    res = await route(request, env, url);
  } catch (err) {
    console.error('shop', err?.message ?? err);
    res = json({ error: 'server' }, 500);
  }
  if (cors) for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}

async function route(request, env, url) {
  const p = url.pathname;
  if (p === '/api/shop' && request.method === 'GET') return json({ open: isOpen(env), ...publicCatalogue() });
  if (!p.startsWith('/api/')) return json({ error: 'not-found' }, 404);
  if (!isOpen(env)) return json({ error: 'closed' }, 503);
  if (p === '/api/prints' && request.method === 'POST') return upload(request, env, url);
  if (p === '/api/checkout' && request.method === 'POST') return checkout(request, env);
  if (p === '/api/stripe' && request.method === 'POST') return stripeWebhook(request, env);
  if (p === '/api/prodigi' && request.method === 'POST') return prodigiCallback(request, env, url);
  let m;
  if ((m = p.match(/^\/api\/files\/([A-Z0-9-]+\.jpg)$/)) && request.method === 'GET') return file(env, url, m[1]);
  if ((m = p.match(/^\/api\/orders\/(YP-[A-Z0-9]{6})$/)) && request.method === 'GET') return status(env, url, m[1]);
  return json({ error: 'not-found' }, 404);
}

/* ── storage ──────────────────────────────────────────────────────────── */

const orderKey = (id) => `orders/${id}.json`;
async function load(env, id) {
  const obj = await env.PRINTS.get(orderKey(id));
  return obj ? JSON.parse(await obj.text()) : null;
}
async function save(env, order, why) {
  order.history = [...(order.history ?? []), { at: new Date(nowOf(env)).toISOString(), status: order.status, ...(why ? { note: why } : {}) }];
  await env.PRINTS.put(orderKey(order.id), JSON.stringify(order), { httpMetadata: { contentType: 'application/json' } });
}

/* ── the print file ───────────────────────────────────────────────────── */

async function upload(request, env, url) {
  const size = url.searchParams.get('size');
  const orientation = url.searchParams.get('orientation') === 'landscape' ? 'landscape' : 'portrait';
  if (!isPrintSize(size)) return json({ error: 'size' }, 400);
  if (!/^image\/jpeg\b/.test(request.headers.get('content-type') ?? '')) return json({ error: 'type' }, 415);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return json({ error: 'too-big' }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return json({ error: 'too-big' }, 413);
  const dims = jpegSize(bytes);
  if (!dims) return json({ error: 'not-jpeg' }, 415);
  const fit = fitsPrint(size, orientation, dims.width, dims.height);
  if (!fit.ok) return json({ error: fit.why, dpi: fit.dpi }, 422);
  const file = randomId(12);
  await env.PRINTS.put(`uploads/${file}.jpg`, bytes, {
    httpMetadata: { contentType: 'image/jpeg' },
    customMetadata: { size, orientation, width: String(dims.width), height: String(dims.height) },
  });
  return json({ file, dpi: fit.dpi });
}

async function file(env, url, name) {
  if (!(await fileLinkOk(env.FILE_SECRET, name, url.searchParams.get('expires'), url.searchParams.get('sig'), nowOf(env)))) return json({ error: 'link' }, 403);
  const obj = await env.PRINTS.get(`prints/${name}`);
  if (!obj) return json({ error: 'not-found' }, 404);
  return new Response(obj.body, { headers: { 'content-type': 'image/jpeg', 'content-length': String(obj.size), 'cache-control': 'private, max-age=3600' } });
}

/* ── paying ───────────────────────────────────────────────────────────── */

async function stripe(env, method, path, body) {
  const r = await out(env)(STRIPE + path, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'stripe-version': STRIPE_VERSION, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: body ? form(body).toString() : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`stripe ${r.status} ${j.error?.message ?? ''}`);
  return j;
}

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '');

async function checkout(request, env) {
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: 'body' }, 400);
  const { size } = body;
  const orientation = body.orientation === 'landscape' ? 'landscape' : 'portrait';
  const copies = Number(body.copies ?? 1);
  const zone = SHIPPING.find((z) => z.id === body.region);
  if (!isPrintSize(size)) return json({ error: 'size' }, 400);
  if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) return json({ error: 'copies' }, 400);
  if (!zone) return json({ error: 'region' }, 400);
  if (typeof body.file !== 'string' || !/^[A-Z0-9]{12}$/.test(body.file)) return json({ error: 'file' }, 400);
  const head = await env.PRINTS.head(`uploads/${body.file}.jpg`);
  if (!head) return json({ error: 'file' }, 404);
  if (head.customMetadata?.size !== size || head.customMetadata?.orientation !== orientation) return json({ error: 'file-size' }, 409);

  const print = PRINTS[size];
  const title = text(body.title, 40);
  const link = typeof body.link === 'string' && /^\?[\w%=&.+~-]{0,600}$/.test(body.link) ? body.link : '';
  const order = {
    id: `YP-${randomId(6)}`,
    token: randomToken(),
    status: 'awaiting-payment',
    created: new Date(nowOf(env)).toISOString(),
    size, orientation, copies, region: zone.id,
    sku: print.sku, price: print.price, shippingPrice: zone.price, total: print.price * copies + zone.price,
    title, subtitle: text(body.subtitle, 60), link, file: body.file,
  };
  const session = await stripe(env, 'POST', 'checkout/sessions', {
    mode: 'payment',
    client_reference_id: order.id,
    metadata: { order: order.id },
    payment_intent_data: { metadata: { order: order.id }, description: `Your Place print ${order.id}` },
    line_items: [{
      quantity: copies,
      price_data: {
        currency: CURRENCY,
        unit_amount: print.price,
        product_data: { name: `Your Place print${title ? `: ${title}` : ''}`, description: `${print.label}, ${orientation}. ${PAPER}.` },
      },
    }],
    shipping_address_collection: { allowed_countries: zone.countries },
    shipping_options: [{
      shipping_rate_data: {
        type: 'fixed_amount', display_name: zone.label, fixed_amount: { amount: zone.price, currency: CURRENCY },
        delivery_estimate: { minimum: { unit: 'business_day', value: zone.days[0] }, maximum: { unit: 'business_day', value: zone.days[1] } },
      },
    }],
    phone_number_collection: { enabled: true },
    custom_text: { submit: { message: 'Printed to order for you. A personalised print can’t be returned for a change of mind, but if it arrives damaged or faulty it will be reprinted or refunded.' } },
    /* Back to the same poster, with the order named, so the app can say how it is getting on. */
    success_url: `${env.SITE_URL}/${link ? `${link}&` : '?'}order=${order.id}&token=${order.token}`,
    cancel_url: `${env.SITE_URL}/${link}`,
  });
  order.stripeSession = session.id;
  await save(env, order);
  return json({ order: order.id, url: session.url });
}

async function stripeWebhook(request, env) {
  const body = await request.text();
  if (!(await verifyStripe(env.STRIPE_WEBHOOK_SECRET, request.headers.get('stripe-signature'), body, nowOf(env)))) return json({ error: 'signature' }, 400);
  const event = JSON.parse(body);
  const s = event.data?.object ?? {};
  const id = s.metadata?.order ?? s.client_reference_id;
  if ((event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') && s.payment_status === 'paid' && id) {
    await fulfil(env, id, s);
  } else if (event.type === 'checkout.session.expired' && id) {
    const order = await load(env, id);
    if (order?.status === 'awaiting-payment') { order.status = 'expired'; await save(env, order); }
  }
  return json({ received: true });
}

/* ── printing ─────────────────────────────────────────────────────────── */

async function prodigi(env, method, path, body) {
  const base = env.PRODIGI_ENV === 'live' ? PRODIGI.live : PRODIGI.sandbox;
  const r = await out(env)(base + path, {
    method,
    headers: { 'x-api-key': env.PRODIGI_API_KEY, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`prodigi ${r.status} ${j.outcome ?? ''}`);
  return j;
}

/** Paid: keep the file, and send the order to print, once. A failure throws, so Stripe tries again; the
    order's id is Prodigi's idempotency key, so a retry can never print it twice. */
async function fulfil(env, id, session) {
  const order = await load(env, id);
  if (!order) { console.error('shop: paid for an order it does not have', id); return; }
  if (order.prodigiId) return; // Stripe said it again; it is already printing
  if (order.status === 'awaiting-payment' || order.status === 'expired' || order.status === 'needs-attention') {
    const kept = await env.PRINTS.head(`prints/${order.id}.jpg`);
    if (!kept) {
      const upload = await env.PRINTS.get(`uploads/${order.file}.jpg`);
      if (!upload) { order.status = 'needs-attention'; await save(env, order, 'paid, but the print file has gone'); throw new Error(`print file missing for ${id}`); }
      await env.PRINTS.put(`prints/${order.id}.jpg`, await upload.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' } });
    }
    order.status = 'paid';
    order.paidAt = new Date(nowOf(env)).toISOString();
    order.email = session.customer_details?.email ?? '';
    order.paid = session.amount_total ?? order.total;
    await save(env, order);
  }
  const expires = Math.floor(nowOf(env) / 1000) + FILE_DAYS * 86400;
  const res = await prodigi(env, 'POST', 'Orders', prodigiOrder({
    order,
    address: addressOf(session),
    file: await fileLink(env.SHOP_URL, env.FILE_SECRET, `${order.id}.jpg`, expires),
    callbackUrl: `${env.SHOP_URL}/api/prodigi?order=${order.id}&sig=${await sign(env.FILE_SECRET, `callback:${order.id}`)}`,
  }));
  if (!res.order?.id) { order.status = 'needs-attention'; await save(env, order, `Prodigi said ${res.outcome ?? 'nothing'}`); throw new Error(`prodigi did not take ${id}`); }
  order.prodigiId = res.order.id;
  order.status = 'printing';
  await save(env, order);
}

async function prodigiCallback(request, env, url) {
  const id = url.searchParams.get('order') ?? '';
  if (!/^YP-[A-Z0-9]{6}$/.test(id) || !same(await sign(env.FILE_SECRET, `callback:${id}`), url.searchParams.get('sig') ?? '')) return json({ error: 'signature' }, 403);
  const info = readCallback(await request.json().catch(() => null));
  if (!info || info.reference !== id) return json({ error: 'body' }, 400);
  const order = await load(env, id);
  if (!order) return json({ error: 'not-found' }, 404);
  const before = order.status;
  order.status = info.status;
  order.stage = info.stage;
  order.shipments = info.shipments;
  await save(env, order);
  if (order.status === 'shipped' && before !== 'shipped') await tellShipped(env, order);
  return json({ received: true });
}

/** The one email the shop sends itself: posted, with the tracking. Stripe sends the receipt. */
async function tellShipped(env, order) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !order.email) return;
  const track = (order.shipments ?? []).find((s) => s.url) ?? order.shipments?.[0];
  const lines = [
    `Your print${order.title ? ` of ${order.title}` : ''} is on its way.`, '',
    track?.url ? `Follow it here: ${track.url}` : 'It has been handed to the courier.',
    '', `Order ${order.id}: ${env.SITE_URL}/?order=${order.id}&token=${order.token}`, '', 'Thank you,', 'Your Place',
  ];
  await out(env)('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [order.email], subject: `Your print is on its way (${order.id})`, text: lines.join('\n') }),
  }).catch((err) => console.error('shop: shipped email', err?.message));
}

/* ── the order page ───────────────────────────────────────────────────── */

const STEPS = ['paid', 'printing', 'shipped'];
async function status(env, url, id) {
  const order = await load(env, id);
  if (!order || !same(order.token, url.searchParams.get('token') ?? '')) return json({ error: 'not-found' }, 404);
  const reached = order.status === 'awaiting-payment' || order.status === 'expired' ? -1
    : order.status === 'paid' || order.status === 'needs-attention' ? 0
    : order.status === 'printing' || order.status === 'printing-issue' ? 1
    : order.status === 'shipped' ? 2 : -1;
  return json({
    id: order.id,
    status: order.status,
    steps: STEPS.map((step, k) => ({ step, done: k <= reached })),
    created: order.created,
    size: PRINTS[order.size]?.label ?? order.size,
    orientation: order.orientation,
    copies: order.copies,
    title: order.title,
    subtitle: order.subtitle,
    link: order.link,
    total: order.paid ?? order.total,
    shipments: (order.shipments ?? []).map(({ carrier, tracking, url: href }) => ({ carrier, tracking, url: href })),
  });
}
