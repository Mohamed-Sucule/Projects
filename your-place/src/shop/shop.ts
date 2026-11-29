/* The shop, as the app sees it: a print of the poster on screen, printed and posted.

   The shop is a concept. Its server (shop/worker.mjs at the root of the repository) runs here in
   the browser, with Stripe and Prodigi played by stand-ins (concept.ts), so the whole journey
   works, from the price to the parcel, without anything being charged, printed or posted. The
   app asks it everything as it would ask the real server, and prices always come from it. */

import type { Orientation, SizeId } from 'poster-kit/sizes';
import type { Buyer, CheckoutSession, ConceptShop } from './concept';

export type { Buyer, CheckoutSession };

export interface PrintOption {
  id: SizeId;
  label: string;
  price: number;
}
export interface Delivery {
  id: string;
  label: string;
  price: number;
  days: [number, number];
  countries: string[];
}
export interface Catalogue {
  open: boolean;
  currency: string;
  paper: string;
  maxCopies: number;
  prints: PrintOption[];
  shipping: Delivery[];
}
export type Step = 'paid' | 'printing' | 'shipped';
export interface OrderState {
  id: string;
  status: string;
  steps: { step: Step; done: boolean }[];
  size: string;
  orientation: Orientation;
  copies: number;
  title: string;
  subtitle: string;
  link: string;
  total: number;
  shipments: { carrier: string; tracking: string; url: string }[];
}
export interface OrderRef {
  id: string;
  token: string;
}

/** Pence as pounds: £32, or £4.95. */
export const money = (pence: number): string =>
  `£${(pence / 100).toFixed(pence % 100 === 0 ? 0 : 2)}`;

export class ShopError extends Error {}

const SAID: Record<string, string> = {
  shape: 'The print file came out the wrong shape. Please try again.',
  resolution:
    'This device could not make a file sharp enough to print at this size. Try a smaller size, or order from a computer.',
  'too-big': 'The print file is too large to send. Try a smaller size.',
  closed: 'The shop is closed just now. Nothing has been charged. Please try again later.',
  file: 'The print file was lost on the way. Nothing has been charged. Please try again.',
  'file-size': 'The size changed while the print was being prepared. Please try again.',
};
/** What to tell someone when the shop says no: never a code, and always whether they have paid. */
export const reason = (code: string | undefined): string =>
  (code && SAID[code]) ??
  'Something went wrong on our side. Nothing has been charged. Please try again.';

/** Where the app is, for the server to send buyers back to: this page, without its file name. */
const here = () => `${location.origin}${location.pathname.replace(/\/[^/]*$/, '')}`;

let shop: Promise<ConceptShop> | undefined;
/** The shop, loaded the first time it is needed: the server's code is not on the first screen. */
const theShop = () =>
  (shop ??= import('./concept').then((m) => m.createConceptShop({ siteUrl: here() })));

interface Answer<T> {
  ok: boolean;
  body: Partial<T> & { error?: string };
}
async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const r = await (await theShop()).request(path, init);
    return { ok: r.ok, body: (await r.json().catch(() => ({}))) as Answer<T>['body'] };
  } catch {
    return { ok: false, body: { error: 'server' } as Answer<T>['body'] };
  }
}

/** How often to look at an order while payment is confirmed, and then while it is made. */
export const PACE = { confirming: 800, making: 1500 };

/** The open shop's sizes, prices and delivery; null when there is no shop to show. */
export async function loadCatalogue(): Promise<Catalogue | null> {
  const { ok, body: c } = await ask<Catalogue>('/api/shop');
  return ok && c.open && c.prints?.length && c.shipping?.length ? (c as Catalogue) : null;
}

/** Sends the print file, saying how far it has got, and gives back its name in the shop. */
export async function uploadPrint(
  blob: Blob,
  size: SizeId,
  orientation: Orientation,
  onProgress: (share: number) => void,
): Promise<string> {
  const { ok, body } = await ask<{ file: string }>(
    `/api/prints?size=${size}&orientation=${orientation}`,
    {
      method: 'POST',
      headers: { 'content-type': 'image/jpeg', 'content-length': String(blob.size) },
      body: blob,
    },
  );
  if (!ok || !body.file) throw new ShopError(reason(body.error));
  onProgress(1);
  return body.file;
}

export interface CheckoutRequest {
  file: string;
  size: SizeId;
  orientation: Orientation;
  copies: number;
  region: string;
  title: string;
  subtitle: string;
  link: string;
}

/** Asks the shop for a checkout for this print, priced by the shop. */
export async function startCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
  const { ok, body } = await ask<{ url: string }>('/api/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
  });
  const id = /#checkout=(cs_\w+)$/.exec(body.url ?? '')?.[1];
  const session = ok && id ? (await theShop()).session(id) : null;
  if (!session) throw new ShopError(reason(body.error));
  return session;
}

/** Pays for a checkout, and gives back the order to follow, from where checkout sends the buyer. */
export async function pay(session: CheckoutSession, buyer: Buyer): Promise<OrderRef> {
  let back: string;
  try {
    back = await (await theShop()).pay(session.id, buyer);
  } catch (err) {
    throw new ShopError(err instanceof Error ? err.message : reason(undefined));
  }
  const ref = orderFromSearch(new URL(back).search);
  if (!ref) throw new ShopError(reason(undefined));
  return ref;
}

/** How an order is getting on, or null if the link does not name one. */
export async function orderStatus(ref: OrderRef): Promise<OrderState | null> {
  try {
    await (await theShop()).advance();
  } catch {
    /* the printer's news can wait for the next look */
  }
  const { ok, body } = await ask<OrderState>(
    `/api/orders/${encodeURIComponent(ref.id)}?token=${encodeURIComponent(ref.token)}`,
  );
  return ok ? (body as OrderState) : null;
}

/** The print file the printer received for an order, while this page still has it. */
export async function printOf(id: string): Promise<Blob | null> {
  return (await theShop()).printOf(id);
}

/** The order a link back from checkout names, if it names one properly. */
export function orderFromSearch(search: string): OrderRef | null {
  const q = new URLSearchParams(search);
  const id = q.get('order') ?? '';
  const token = q.get('token') ?? '';
  return /^YP-[A-Z0-9]{6}$/.test(id) && /^[0-9a-f]{32}$/.test(token) ? { id, token } : null;
}

/** The delivery zone a visitor most likely wants, from the country in their browser's languages. */
export function regionFor(languages: readonly string[], shipping: Delivery[]): string {
  for (const lang of languages) {
    const country = /-([A-Za-z]{2})\b/.exec(lang)?.[1]?.toUpperCase();
    const zone = country && shipping.find((z) => z.countries.includes(country));
    if (zone) return zone.id;
  }
  return shipping[0]?.id ?? '';
}
