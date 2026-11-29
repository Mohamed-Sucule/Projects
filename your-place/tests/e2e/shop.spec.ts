/* The concept print shop, end to end: the real shop server (shop/worker.mjs) runs in the page,
   with Stripe and Prodigi played by stand-ins, so the whole journey can be walked here, from
   the price to the parcel. Nothing is routed or faked by the test itself. */

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, posterReady, test } from './world';

const ZURICH_A3 = '/?lat=47.37445&lon=8.54104&z=13.2&t=Z%C3%BCrich&s=Switzerland&size=a3';

async function noSeriousProblems(page: Page, within: string) {
  const { violations } = await new AxeBuilder({ page }).include(within).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

async function openCheckout(page: Page) {
  await page.goto(ZURICH_A3);
  await posterReady(page);
  await expect(page.getByRole('heading', { name: /Print it/ })).toBeVisible();
  await page.getByRole('button', { name: 'Order this print, £36.95' }).click();
  const checkout = page.getByRole('dialog', { name: 'Checkout' });
  await expect(checkout).toBeVisible({ timeout: 60_000 });
  return checkout;
}

test('orders a print: checkout at the shop’s price, then follows it until it is posted', async ({
  page,
}) => {
  const checkout = await openCheckout(page);
  await expect(checkout).toContainText('Concept');
  await expect(checkout).toContainText('No payment is taken');
  await expect(checkout.locator('.order-total')).toContainText('£36.95');

  /* the file shown is the one that goes to print: A3's shape, and sharp enough for it */
  const file = checkout.getByRole('img', { name: /print file/ });
  await expect(file).toBeVisible();
  const { width, height } = await file.evaluate((img: HTMLImageElement) => ({
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
  expect(width / height).toBeCloseTo(297 / 420, 2);
  expect(height / (420 / 25.4)).toBeGreaterThanOrEqual(150);
  await noSeriousProblems(page, '.checkout');

  await checkout.getByRole('button', { name: 'Pay £36.95' }).click();
  const status = page.getByRole('dialog', { name: 'Thank you' });
  await expect(status).toBeVisible();
  await expect(checkout).toBeHidden();
  const steps = status.getByRole('list', { name: 'Where your print is' });
  await expect(steps).toContainText('Paid, done');
  await expect(steps).toContainText('Posted, done', { timeout: 20_000 });
  await expect(status).toContainText(/tracking number YP\w{6} 0000 GB/);
  await noSeriousProblems(page, '.order-status');

  /* the address names the order, so a reload finds it */
  await expect.poll(() => new URL(page.url()).searchParams.get('order')).toMatch(/^YP-\w{6}$/);
  const id = new URL(page.url()).searchParams.get('order')!;
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Thank you' })).toContainText(id);
  await page
    .getByRole('dialog', { name: 'Thank you' })
    .getByRole('button', { name: 'Close' })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.get('order')).toBeNull();
});

test('leaving checkout goes back to the poster, with nothing ordered', async ({ page }) => {
  const checkout = await openCheckout(page);
  await checkout.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(checkout).toBeHidden();
  await expect(page.getByRole('button', { name: 'Order this print, £36.95' })).toBeEnabled();
  expect(new URL(page.url()).searchParams.get('order')).toBeNull();
});

test('checkout will not pay without an address', async ({ page }) => {
  const checkout = await openCheckout(page);
  await checkout.getByLabel('Address', { exact: true }).fill('');
  await checkout.getByRole('button', { name: 'Pay £36.95' }).click();
  await expect(checkout).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Thank you' })).toHaveCount(0);
});

test('a size the shop does not print offers one it does', async ({ page }) => {
  await page.goto(ZURICH_A3.replace('size=a3', 'size=square'));
  await posterReady(page);
  await page.getByRole('button', { name: 'Make it A3 to order a print' }).click();
  await expect(page.getByRole('button', { name: /Order this print/ })).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get('size')).toBe('a3');
});

test('an order link from another browser says where its orders live', async ({ page }) => {
  await page.goto(`${ZURICH_A3}&order=YP-ABC234&token=${'0123456789abcdef'.repeat(2)}`);
  const status = page.getByRole('dialog', { name: 'Your order' });
  await expect(status).toContainText('could not be found');
  await expect(status).toContainText('only in the browser tab they were made in');
});
