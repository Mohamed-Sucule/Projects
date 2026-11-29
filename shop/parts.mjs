/* shop/parts.mjs — the small, pure pieces of the shop server, each testable on its own:
   reading a JPEG's size, signing and checking, Stripe's form encoding and webhook signature,
   and what a Prodigi order and its callbacks look like.

   Prodigi's API (v4): https://www.prodigi.com/print-api/docs/reference/. The shapes below
   follow its documentation for orders, quotes and callbacks; `node shop/check.mjs` confirms
   them, and every SKU, against the sandbox before the shop opens. */

const enc = new TextEncoder();

/* ── a JPEG's width and height, from its frame header ───────────────────── */

/** Width and height of a baseline or progressive JPEG, or null if the bytes are not one. */
export function jpegSize(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    if (marker === 0xd9 || marker === 0xda) return null; // end, or image data before any frame header
    const len = (b[i + 2] << 8) | b[i + 3];
    /* Start of frame: every SOFn except the DHT (c4), JPG (c8) and DAC (cc) markers. */
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (b[i + 5] << 8) | b[i + 6];
      const width = (b[i + 7] << 8) | b[i + 8];
      return width && height ? { width, height } : null;
    }
    i += 2 + len;
  }
  return null;
}

/* ── signing ──────────────────────────────────────────────────────────── */

const keys = new Map();
async function hmac(secret, data) {
  let key = keys.get(secret);
  if (!key) {
    key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    keys.set(secret, key);
  }
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
const hex = (bytes) => [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
/** Compares in the same time whatever the strings, so a signature cannot be guessed a byte at a time. */
export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export const sign = async (secret, data) => hex(await hmac(secret, data));

/** A random id of n characters from an alphabet with no 0/O or 1/I/L to misread. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function randomId(n = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((x) => ALPHABET[x % ALPHABET.length]).join('');
}
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(16)));

/** A link to a print file that works until `expires` (seconds since 1970), for Prodigi to fetch. */
export async function fileLink(base, secret, name, expires) {
  const sig = await sign(secret, `file:${name}:${expires}`);
  return `${base}/api/files/${encodeURIComponent(name)}?expires=${expires}&sig=${sig}`;
}
export async function fileLinkOk(secret, name, expires, sig, now = Date.now()) {
  if (!/^\d+$/.test(String(expires)) || Number(expires) * 1000 < now) return false;
  return same(await sign(secret, `file:${name}:${expires}`), String(sig ?? ''));
}

/* ── Stripe ───────────────────────────────────────────────────────────── */

/** Stripe's API takes forms, with nested fields written as a[b][0][c]. */
export function form(value, prefix = '', out = new URLSearchParams()) {
  if (value === undefined || value === null) return out;
  if (Array.isArray(value)) value.forEach((v, i) => form(v, `${prefix}[${i}]`, out));
  else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) form(v, prefix ? `${prefix}[${k}]` : k, out);
  else out.append(prefix, String(value));
  return out;
}

/** Whether a webhook really came from Stripe: its signature header over the raw body, within five minutes. */
export async function verifyStripe(secret, header, body, now = Date.now()) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(String(header).split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > 300) return false;
  const want = await sign(secret, `${t}.${body}`);
  return String(header).split(',').some((p) => { const [k, v] = p.split('='); return k.trim() === 'v1' && same(want, (v ?? '').trim()); });
}
/** What a test sends: a header Stripe would have sent for this body. */
export async function stripeHeader(secret, body, now = Date.now()) {
  const t = Math.floor(now / 1000);
  return `t=${t},v1=${await sign(secret, `${t}.${body}`)}`;
}

/* ── Prodigi ──────────────────────────────────────────────────────────── */

export const PRODIGI = { sandbox: 'https://api.sandbox.prodigi.com/v4.0/', live: 'https://api.prodigi.com/v4.0/' };

/** The order Prodigi is asked to print: one item, the address Stripe took, our references on it. */
export function prodigiOrder({ order, address, file, callbackUrl }) {
  return {
    merchantReference: order.id,
    idempotencyKey: order.id,
    shippingMethod: 'Standard',
    callbackUrl,
    recipient: {
      name: address.name,
      email: address.email || undefined,
      phoneNumber: address.phone || undefined,
      address: {
        line1: address.line1,
        line2: address.line2 || undefined,
        postalOrZipCode: address.postcode,
        countryCode: address.country,
        townOrCity: address.city,
        stateOrCounty: address.state || undefined,
      },
    },
    items: [{
      merchantReference: `${order.id}-1`,
      sku: order.sku,
      copies: order.copies,
      sizing: 'fillPrintArea',
      assets: [{ printArea: 'default', url: file }],
    }],
    metadata: { shop: 'your-place' },
  };
}

/** The address a paid Checkout session carries, in the shape Prodigi wants. */
export function addressOf(session) {
  const ship = session.collected_information?.shipping_details ?? session.shipping_details ?? {};
  const a = ship.address ?? {};
  return {
    name: ship.name ?? session.customer_details?.name ?? '',
    email: session.customer_details?.email ?? '',
    phone: session.customer_details?.phone ?? '',
    line1: a.line1 ?? '', line2: a.line2 ?? '', city: a.city ?? '', state: a.state ?? '',
    postcode: a.postal_code ?? '', country: a.country ?? '',
  };
}

/** What a Prodigi callback says about an order: where it has got to, and how to follow the parcel. */
export function readCallback(event) {
  const order = event?.data?.order;
  if (!order?.id) return null;
  const stage = order.status?.stage ?? '';
  const shipments = (order.shipments ?? []).map((s) => ({
    carrier: s.carrier?.name ?? '', tracking: s.tracking?.number ?? '', url: s.tracking?.url ?? '', dispatched: s.dispatchDate ?? '',
  }));
  const status = stage === 'Cancelled' ? 'cancelled'
    : shipments.length || stage === 'Complete' ? 'shipped'
    : (order.status?.issues ?? []).length ? 'printing-issue'
    : 'printing';
  return { prodigiId: order.id, reference: order.merchantReference ?? '', stage, status, shipments };
}
