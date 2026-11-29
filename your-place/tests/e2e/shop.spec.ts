/* Ordering a print, against a stand-in for the shop (shop/worker.mjs is tested on its own, in
   tests/shop.test.mjs at the root). The build these tests run has VITE_SHOP_URL set to
   https://shop.test (playwright.config.ts); a test that does not answer for the shop gets no
   shop at all, which is also what a visitor gets when the shop is closed or unreachable. */

import AxeBuilder from '@axe-core/playwright';
import type { Page, Route } from '@playwright/test';
import { expect, posterReady, test } from './world';

const ZURICH_A3 = '/?lat=47.37445&lon=8.54104&z=13.2&t=Z%C3%BCrich&s=Switzerland&size=a3';
const TOKEN = '0123456789abcdef0123456789abcdef';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

const CATALOGUE = {
  open: true,
  currency: 'gbp',
  paper: 'Fine art print on 200gsm enhanced matte art paper, unframed',
  maxCopies: 5,
  prints: [
    { id: 'a4', label: 'A4', price: 2400 },
    { id: 'a3', label: 'A3', price: 3200 },
    { id: 'a2', label: 'A2', price: 4500 },
  ],
  shipping: [
    { id: 'uk', label: 'UK delivery', price: 495, days: [3, 5], countries: ['GB'] },
    { id: 'europe', label: 'Europe delivery', price: 995, days: [5, 9], countries: ['CH', 'FR'] },
  ],
};

interface Shop {
  upload: Buffer | null;
  uploadQuery: URLSearchParams | null;
  checkout: Record<string, unknown> | null;
}

async function shop(page: Page, { open = true, order }: { open?: boolean; order?: object } = {}) {
  const seen: Shop = { upload: null, uploadQuery: null, checkout: null };
  await page.context().route('https://shop.test/**', async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname === '/api/shop')
      return route.fulfill({ json: { ...CATALOGUE, open }, headers: CORS });
    if (url.pathname === '/api/prints') {
      seen.upload = req.postDataBuffer();
      seen.uploadQuery = url.searchParams;
      return route.fulfill({ json: { file: 'ABCDEFGHJKMN', dpi: 287 }, headers: CORS });
    }
    if (url.pathname === '/api/checkout') {
      seen.checkout = req.postDataJSON() as Record<string, unknown>;
      return route.fulfill({
        json: { order: 'YP-ABC234', url: 'https://checkout.stripe.test/pay/cs_test_1' },
        headers: CORS,
      });
    }
    if (url.pathname === '/api/orders/YP-ABC234' && order)
      return route.fulfill({ json: order, headers: CORS });
    return route.fulfill({ status: 404, json: { error: 'not-found' }, headers: CORS });
  });
  await page.context().route('https://checkout.stripe.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Stripe checkout</title><h1>Pay</h1>',
    }),
  );
  return seen;
}

/** Width and height from a JPEG's frame header. */
function jpegSize(b: Buffer): { width: number; height: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const m = b[i + 1]!;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

test('orders a print: makes a sharp print file, sends it, and goes to checkout at the shop’s price', async ({
  page,
}) => {
  const seen = await shop(page);
  await page.goto(ZURICH_A3);
  await posterReady(page);
  await expect(page.getByRole('heading', { name: /Print it/ })).toBeVisible();
  await expect(page.getByText('£36.95').first()).toBeVisible();
  await page.getByRole('button', { name: 'Order this print, £36.95' }).click();
  await page.waitForURL('https://checkout.stripe.test/**', { timeout: 60_000 });

  const size = jpegSize(seen.upload!);
  expect(size, 'the print file is not a JPEG').not.toBeNull();
  expect(size!.width / size!.height).toBeCloseTo(297 / 420, 2);
  expect(size!.height / (420 / 25.4)).toBeGreaterThanOrEqual(150); // at least 150 dpi
  expect(seen.uploadQuery?.get('size')).toBe('a3');
  expect(seen.checkout).toMatchObject({
    file: 'ABCDEFGHJKMN',
    size: 'a3',
    orientation: 'portrait',
    copies: 1,
    region: 'uk',
    title: 'Zürich',
  });
  expect(String(seen.checkout?.link)).toMatch(/^\?lat=47\.37445&lon=8\.54104/);
  expect(seen.checkout).not.toHaveProperty('price');
});

test('a size the shop does not print offers one it does', async ({ page }) => {
  await shop(page);
  await page.goto(ZURICH_A3.replace('size=a3', 'size=square'));
  await posterReady(page);
  await page.getByRole('button', { name: 'Make it A3 to order a print' }).click();
  await expect(page.getByRole('button', { name: /Order this print/ })).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('size')).toBe('a3');
});

test('back from checkout, it says how the order is getting on, over the same poster', async ({
  page,
}) => {
  await shop(page, {
    order: {
      id: 'YP-ABC234',
      status: 'printing',
      steps: [
        { step: 'paid', done: true },
        { step: 'printing', done: true },
        { step: 'shipped', done: false },
      ],
      size: 'A3',
      orientation: 'portrait',
      copies: 1,
      title: 'Zürich',
      subtitle: 'Switzerland',
      link: ZURICH_A3.slice(1),
      total: 3695,
      shipments: [],
    },
  });
  await page.goto(`${ZURICH_A3}&order=YP-ABC234&token=${TOKEN}`);
  const dialog = page.getByRole('dialog', { name: 'Thank you' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('YP-ABC234');
  await expect(dialog.getByRole('list', { name: 'Where your print is' })).toContainText(
    'Printing, done',
  );
  await expect(dialog.getByRole('list', { name: 'Where your print is' })).toContainText(
    'Posted, not yet',
  );
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  await posterReady(page);
  await expect(page.getByRole('img', { name: /Poster of Zürich/ })).toBeVisible();
});

test('with the shop closed, there is no shop', async ({ page }) => {
  await shop(page, { open: false });
  await page.goto(ZURICH_A3);
  await posterReady(page);
  await expect(page.getByRole('heading', { name: /Print it/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download' })).toBeVisible();
});
