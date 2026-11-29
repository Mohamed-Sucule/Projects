/* The shop, as the app sees it: a print of the poster on screen, printed and posted.

   The shop is a server of its own (shop/worker.mjs at the root of the repository), at the
   address VITE_SHOP_URL gives at build time. With no address, or a shop that says it is
   closed, the app shows no shop at all. Prices always come from the server: the app only
   shows them. */

import type { Orientation, SizeId } from 'poster-kit/sizes';

export const SHOP_URL = ((import.meta.env.VITE_SHOP_URL as string | undefined) ?? '').replace(
  /\/+$/,
  '',
);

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

/** The open shop's sizes, prices and delivery; null when there is no shop to show. */
export async function loadCatalogue(signal?: AbortSignal): Promise<Catalogue | null> {
  if (!SHOP_URL) return null;
  try {
    const r = await fetch(`${SHOP_URL}/api/shop`, signal ? { signal } : {});
    if (!r.ok) return null;
    const c = (await r.json()) as Catalogue;
    return c.open && c.prints.length && c.shipping.length ? c : null;
  } catch {
    return null;
  }
}

/** Sends the print file, saying how far it has got, and gives back its name on the server. */
export function uploadPrint(
  blob: Blob,
  size: SizeId,
  orientation: Orientation,
  onProgress: (share: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SHOP_URL}/api/prints?size=${size}&orientation=${orientation}`);
    xhr.setRequestHeader('content-type', 'image/jpeg');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: { file?: string; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText) as typeof body;
      } catch {
        /* not JSON: said below as a server error */
      }
      if (xhr.status === 200 && body.file) resolve(body.file);
      else reject(new ShopError(reason(body.error)));
    };
    xhr.onerror = () =>
      reject(
        new ShopError(
          'The print file could not be sent. Check the connection and try again. Nothing has been charged.',
        ),
      );
    xhr.send(blob);
  });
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

/** Asks the shop for a Stripe checkout page for this print, and gives back its address. */
export async function startCheckout(body: CheckoutRequest): Promise<string> {
  let r: Response;
  try {
    r = await fetch(`${SHOP_URL}/api/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ShopError(
      'Checkout could not be reached. Check the connection and try again. Nothing has been charged.',
    );
  }
  const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!r.ok || !j.url) throw new ShopError(reason(j.error));
  return j.url;
}

/** How an order is getting on, or null if the link does not name one. */
export async function orderStatus(ref: OrderRef): Promise<OrderState | null> {
  try {
    const r = await fetch(
      `${SHOP_URL}/api/orders/${encodeURIComponent(ref.id)}?token=${encodeURIComponent(ref.token)}`,
    );
    return r.ok ? ((await r.json()) as OrderState) : null;
  } catch {
    return null;
  }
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
