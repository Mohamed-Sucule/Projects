/* The print shop, as a concept: the real shop server (shop/worker.mjs at the root of the
   repository) running here in the browser, with Stripe and Prodigi played by stand-ins.

   Every price, check and step is the server's own. The stand-ins answer as the real services
   would, so the server can't tell the difference:
   - "Stripe" takes the checkout the server asks for. When the buyer presses Pay, it sends the
     server the signed webhook Stripe would send.
   - "Prodigi" takes the order and fetches the print file by its signed link. A few seconds
     later it reports the print posted, by the signed callback the server gave it.
   Nothing is charged, printed or posted, and nothing leaves the browser. Orders are kept in
   this tab's session storage, so a reload still finds them; print files stay in memory. */

import { handle, type ShopBucket, type ShopEnv, type StoredObject } from '../../../shop/worker.mjs';
import { PRODIGI, stripeHeader } from '../../../shop/parts.mjs';

/** The shop's address. Nothing is ever fetched from it: requests to it go straight to handle(). */
const SHOP = 'https://shop.concept';
const STRIPE = 'https://api.stripe.com/v1/';

export interface CheckoutSession {
  id: string;
  order: string;
  items: { name: string; description: string; quantity: number; unitAmount: number }[];
  shipping: { label: string; amount: number; days: [number, number] };
  countries: string[];
  total: number;
  successUrl: string;
  cancelUrl: string;
}

export interface Buyer {
  email: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
}

interface PrintJob {
  id: string;
  order: string;
  callbackUrl: string;
  at: number;
  posted: boolean;
}

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** This tab's session storage, or memory where there is none (a private window, a test). */
function sessionStore(): Store {
  try {
    const s = globalThis.sessionStorage;
    s.setItem('your-place-shop:probe', '1');
    return s;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  }
}

const bytesOf = (v: string | ArrayBuffer | ArrayBufferView): Uint8Array =>
  typeof v === 'string'
    ? new TextEncoder().encode(v)
    : v instanceof ArrayBuffer
      ? new Uint8Array(v)
      : new Uint8Array(v.buffer, v.byteOffset, v.byteLength);

interface Kept {
  bytes: Uint8Array;
  httpMetadata: Record<string, string>;
  customMetadata: Record<string, string>;
}

const stored = (k: Kept): StoredObject => ({
  size: k.bytes.length,
  customMetadata: k.customMetadata,
  httpMetadata: k.httpMetadata,
  text: () => Promise.resolve(new TextDecoder().decode(k.bytes)),
  arrayBuffer: () => Promise.resolve(k.bytes.slice().buffer),
  body: new Blob([k.bytes.slice()]).stream(),
});

/** A stand-in for the R2 bucket: order records in session storage, print files in memory. */
function bucket(store: Store): ShopBucket {
  const files = new Map<string, Kept>();
  const key = (k: string) => `your-place-shop:${k}`;
  const read = (k: string): Kept | undefined => {
    if (!k.endsWith('.json')) return files.get(k);
    const text = store.getItem(key(k));
    return text === null
      ? undefined
      : { bytes: new TextEncoder().encode(text), httpMetadata: {}, customMetadata: {} };
  };
  return {
    put(k, value, options = {}) {
      const kept = {
        bytes: bytesOf(value),
        httpMetadata: options.httpMetadata ?? {},
        customMetadata: options.customMetadata ?? {},
      };
      if (k.endsWith('.json')) store.setItem(key(k), new TextDecoder().decode(kept.bytes));
      else files.set(k, kept);
      return Promise.resolve();
    },
    get(k) {
      const kept = read(k);
      return Promise.resolve(kept ? stored(kept) : null);
    },
    head(k) {
      const kept = read(k);
      return Promise.resolve(
        kept ? { size: kept.bytes.length, customMetadata: kept.customMetadata } : null,
      );
    },
  };
}

/** The server only ever sends Stripe a form and Prodigi JSON, both as text. */
const textOf = (body: RequestInit['body']): string => (typeof body === 'string' ? body : '');

const randomOf = (n: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

export function createConceptShop({
  siteUrl,
  now = () => Date.now(),
  store = sessionStore(),
  postedAfter = 6000,
}: {
  /** Where the app is, which the server sends buyers back to. */
  siteUrl: string;
  now?: () => number;
  store?: Store;
  /** How long "Prodigi" takes to print and post, in milliseconds. */
  postedAfter?: number;
}) {
  const sessions = new Map<string, CheckoutSession>();
  const prints = new Map<string, Blob>();
  const jobs = (): PrintJob[] =>
    JSON.parse(store.getItem('your-place-shop:prodigi') ?? '[]') as PrintJob[];
  const keepJobs = (j: PrintJob[]) => store.setItem('your-place-shop:prodigi', JSON.stringify(j));

  const call = (href: string, init?: RequestInit) => handle(new Request(href, init), env);

  /* Stripe: a checkout page made from exactly what the server asked for. */
  function stripe(href: string, init: RequestInit): Promise<Response> {
    if (href !== `${STRIPE}checkout/sessions` || init.method !== 'POST')
      return Promise.resolve(Response.json({ error: { message: 'not here' } }, { status: 404 }));
    const f = new URLSearchParams(textOf(init.body));
    const items: CheckoutSession['items'] = [];
    for (let i = 0; f.has(`line_items[${i}][quantity]`); i++) {
      const p = `line_items[${i}][price_data]`;
      items.push({
        name: f.get(`${p}[product_data][name]`) ?? '',
        description: f.get(`${p}[product_data][description]`) ?? '',
        quantity: Number(f.get(`line_items[${i}][quantity]`)),
        unitAmount: Number(f.get(`${p}[unit_amount]`)),
      });
    }
    const rate = 'shipping_options[0][shipping_rate_data]';
    const shipping = {
      label: f.get(`${rate}[display_name]`) ?? '',
      amount: Number(f.get(`${rate}[fixed_amount][amount]`)),
      days: [
        Number(f.get(`${rate}[delivery_estimate][minimum][value]`)),
        Number(f.get(`${rate}[delivery_estimate][maximum][value]`)),
      ] as [number, number],
    };
    const countries: string[] = [];
    for (let i = 0; f.has(`shipping_address_collection[allowed_countries][${i}]`); i++)
      countries.push(f.get(`shipping_address_collection[allowed_countries][${i}]`)!);
    const id = `cs_concept_${randomOf(16)}`;
    sessions.set(id, {
      id,
      order: f.get('client_reference_id') ?? '',
      items,
      shipping,
      countries,
      total: items.reduce((sum, it) => sum + it.quantity * it.unitAmount, 0) + shipping.amount,
      successUrl: f.get('success_url') ?? '',
      cancelUrl: f.get('cancel_url') ?? '',
    });
    return Promise.resolve(Response.json({ id, url: `${siteUrl}/#checkout=${id}` }));
  }

  /* Prodigi: takes the order once, and fetches the file it is to print. */
  async function prodigi(href: string, init: RequestInit): Promise<Response> {
    if (!href.startsWith(`${PRODIGI.sandbox}Orders`) || init.method !== 'POST')
      return Response.json({ outcome: 'NotFound' }, { status: 404 });
    const body = JSON.parse(textOf(init.body)) as {
      idempotencyKey: string;
      merchantReference: string;
      callbackUrl: string;
      items: { assets: { url: string }[] }[];
    };
    const all = jobs();
    let job = all.find((j) => j.order === body.idempotencyKey);
    if (!job) {
      job = {
        id: `ord_${randomOf(8)}`,
        order: body.merchantReference,
        callbackUrl: body.callbackUrl,
        at: now(),
        posted: false,
      };
      keepJobs([...all, job]);
    }
    const asset = body.items[0]?.assets[0]?.url;
    if (asset) {
      const file = await call(asset);
      if (!file.ok) return Response.json({ outcome: 'FailedToDownload' }, { status: 400 });
      prints.set(job.order, await file.blob());
    }
    return Response.json({
      outcome: 'Created',
      order: { id: job.id, status: { stage: 'InProgress', issues: [] } },
    });
  }

  const env: ShopEnv = {
    OPEN: 'true',
    SITE_URL: siteUrl,
    SHOP_URL: SHOP,
    PRODIGI_ENV: 'sandbox',
    STRIPE_SECRET_KEY: 'sk_test_concept',
    STRIPE_WEBHOOK_SECRET: 'whsec_concept',
    PRODIGI_API_KEY: 'concept',
    FILE_SECRET: 'the-concept-shop-signs-with-this',
    PRINTS: bucket(store),
    NOW: now,
    FETCH: (href, init = {}) =>
      href.startsWith(STRIPE)
        ? stripe(href, init)
        : href.startsWith(PRODIGI.sandbox)
          ? prodigi(href, init)
          : href.startsWith(SHOP)
            ? call(href, init)
            : Promise.reject(new Error(`the concept shop talks to no one, not even ${href}`)),
  };

  /** "Prodigi" reports each print posted once its time is up. */
  async function advance() {
    const all = jobs();
    for (const job of all.filter((j) => !j.posted && now() - j.at >= postedAfter)) {
      const r = await call(job.callbackUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          type: 'com.prodigi.order.status.stage.changed#Complete',
          data: {
            order: {
              id: job.id,
              merchantReference: job.order,
              status: { stage: 'Complete', issues: [] },
              shipments: [
                {
                  carrier: { name: 'tracked post' },
                  tracking: { number: `${job.order.replace('-', '')} 0000 GB`, url: '' },
                  dispatchDate: new Date(now()).toISOString(),
                },
              ],
            },
          },
        }),
      });
      if (r.ok) job.posted = true;
    }
    keepJobs(all);
  }

  return {
    /** Asks the shop, as the app would ask the real one over the network. */
    request: (path: string, init?: RequestInit) => call(`${SHOP}${path}`, init),
    session: (id: string) => sessions.get(id) ?? null,
    /** The buyer pressed Pay: "Stripe" tells the shop, signed. Gives back where Stripe sends them. */
    async pay(id: string, buyer: Buyer): Promise<string> {
      const s = sessions.get(id);
      if (!s) throw new Error('That checkout has gone. Nothing has been charged.');
      const body = JSON.stringify({
        type: 'checkout.session.completed',
        data: {
          object: {
            id: s.id,
            payment_status: 'paid',
            amount_total: s.total,
            client_reference_id: s.order,
            metadata: { order: s.order },
            customer_details: { email: buyer.email, name: buyer.name, phone: buyer.phone },
            collected_information: {
              shipping_details: {
                name: buyer.name,
                address: {
                  line1: buyer.line1,
                  line2: buyer.line2,
                  city: buyer.city,
                  postal_code: buyer.postcode,
                  country: buyer.country,
                  state: '',
                },
              },
            },
          },
        },
      });
      const r = await call(`${SHOP}/api/stripe`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': await stripeHeader(env.STRIPE_WEBHOOK_SECRET, body, now()),
        },
        body,
      });
      if (!r.ok) throw new Error('The payment could not be confirmed. Nothing has been charged.');
      sessions.delete(id);
      return s.successUrl;
    },
    advance,
    /** The print file "Prodigi" fetched for an order, if it is still in memory. */
    printOf: (order: string) => prints.get(order) ?? null,
  };
}

export type ConceptShop = ReturnType<typeof createConceptShop>;
