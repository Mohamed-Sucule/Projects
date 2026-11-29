/* shop/catalogue.mjs — what the Your Place shop sells, for how much, and where it goes.

   The one place prices live. The server charges from here and the app shows what the server
   says, so a price can never be changed in a browser. Amounts are in pence, GBP.

   SKUs are Prodigi's. Each one must be confirmed against Prodigi's own catalogue before the
   shop opens: `node shop/check.mjs` asks Prodigi for a quote for every one of them and prints
   the cost beside the price (shop/README.md, "Before opening"). Until then the shop is closed
   and none of this is offered. */

/** The print sizes on offer: the poster sizes Your Place already makes, by its size ids. */
export const PRINTS = {
  a4: { label: 'A4', mm: [210, 297], sku: 'GLOBAL-FAP-A4', price: 2400 },
  a3: { label: 'A3', mm: [297, 420], sku: 'GLOBAL-FAP-A3', price: 3200 },
  a2: { label: 'A2', mm: [420, 594], sku: 'GLOBAL-FAP-A2', price: 4500 },
};

export const PAPER = 'Fine art print on 200gsm enhanced matte art paper, unframed';

/** Where a print can be sent, what delivery costs, and roughly how long it takes. */
export const SHIPPING = [
  { id: 'uk', label: 'UK delivery', countries: ['GB'], price: 495, days: [3, 5] },
  {
    id: 'europe', label: 'Europe delivery', price: 995, days: [5, 9],
    countries: ['IE', 'FR', 'DE', 'NL', 'BE', 'LU', 'ES', 'PT', 'IT', 'AT', 'CH', 'DK', 'SE', 'NO', 'FI', 'PL', 'CZ'],
  },
  { id: 'world', label: 'North America and Oceania delivery', countries: ['US', 'CA', 'AU', 'NZ'], price: 1495, days: [6, 12] },
];

export const COUNTRIES = SHIPPING.flatMap((s) => s.countries);
export const CURRENCY = 'gbp';
export const MAX_COPIES = 5;

/** The smallest a print file may be: 150 dots per inch along its long side. */
export const MIN_DPI = 150;
/** The largest upload the shop will take, in bytes. */
export const MAX_BYTES = 45 * 1024 * 1024;

export const isPrintSize = (id) => Object.prototype.hasOwnProperty.call(PRINTS, id);

/** Width and height of a print in millimetres, for an orientation. */
export function printMm(size, orientation) {
  const [short, long] = PRINTS[size].mm;
  return orientation === 'landscape' ? [long, short] : [short, long];
}

/** Whether an image of w × h pixels is right for a print: its shape, and enough pixels. */
export function fitsPrint(size, orientation, w, h) {
  if (!isPrintSize(size) || !(w > 0 && h > 0)) return { ok: false, why: 'size' };
  const [wmm, hmm] = printMm(size, orientation);
  const want = wmm / hmm;
  if (Math.abs(w / h - want) / want > 0.01) return { ok: false, why: 'shape' };
  const dpi = Math.max(w, h) / (Math.max(wmm, hmm) / 25.4);
  if (dpi < MIN_DPI) return { ok: false, why: 'resolution', dpi: Math.round(dpi) };
  return { ok: true, dpi: Math.round(dpi) };
}

/** What the app is told: sizes and prices, and delivery, with nothing a buyer cannot see anyway. */
export function publicCatalogue() {
  return {
    currency: CURRENCY,
    paper: PAPER,
    maxCopies: MAX_COPIES,
    prints: Object.entries(PRINTS).map(([id, p]) => ({ id, label: p.label, price: p.price })),
    shipping: SHIPPING.map(({ id, label, price, days, countries }) => ({ id, label, price, days, countries })),
  };
}
