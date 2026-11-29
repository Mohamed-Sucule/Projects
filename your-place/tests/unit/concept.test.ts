import { describe, expect, it } from 'vitest';
import { createConceptShop } from '../../src/shop/concept';

/* The concept shop is the real shop server (shop/worker.mjs) with Stripe and Prodigi played by
   stand-ins. These follow one order the whole way, as the app does. */

/** A JPEG header of a given size: all the server reads of a print file. */
function jpeg(width: number, height: number): Uint8Array<ArrayBuffer> {
  const app0 = [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const sof = [0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3];
  const parts = [1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  return new Uint8Array([
    0xff,
    0xd8,
    ...app0,
    ...sof,
    ...parts,
    ...new Array<number>(64).fill(0),
    0xff,
    0xd9,
  ]);
}

function memory() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

const json = async <T>(r: Promise<Response>) => (await (await r).json()) as T;

async function order(
  shop: ReturnType<typeof createConceptShop>,
  size = 'a3',
  [w, h] = [3508, 4961],
) {
  const up = await json<{ file?: string; error?: string }>(
    shop.request(`/api/prints?size=${size}&orientation=portrait`, {
      method: 'POST',
      headers: { 'content-type': 'image/jpeg' },
      body: jpeg(w, h),
    }),
  );
  if (!up.file) return { up };
  const started = await json<{ order: string; url: string }>(
    shop.request('/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        file: up.file,
        size,
        orientation: 'portrait',
        copies: 2,
        region: 'uk',
        title: 'Zürich',
        subtitle: 'Switzerland',
        link: '?lat=47.37&lon=8.54&size=a3',
        price: 1, // ignored: prices come from the server
      }),
    }),
  );
  return { up, started };
}

const buyer = {
  email: 'alex@example.com',
  name: 'Alex Example',
  phone: '',
  line1: '1 Example Street',
  line2: '',
  city: 'London',
  postcode: 'EC1A 1BB',
  country: 'GB',
};

describe('the concept shop', () => {
  it('takes an order from upload to posted, through the real server', async () => {
    let t = Date.parse('2026-12-01T10:00:00Z');
    const store = memory();
    const shop = createConceptShop({
      siteUrl: 'https://example.test/your-place',
      now: () => t,
      store,
    });

    const { started } = await order(shop);
    const id = /#checkout=(cs_\w+)$/.exec(started!.url)![1]!;
    const session = shop.session(id)!;
    expect(session.order).toBe(started!.order);
    expect(session.total).toBe(2 * 3200 + 495); // the catalogue's price, not the app's
    expect(session.items[0]!.name).toBe('Your Place print: Zürich');
    expect(session.countries).toEqual(['GB']);

    const back = new URL(await shop.pay(id, buyer));
    expect(back.pathname).toBe('/your-place/');
    expect(back.searchParams.get('lat')).toBe('47.37');
    const ref = { id: back.searchParams.get('order')!, token: back.searchParams.get('token')! };
    expect(ref.id).toBe(session.order);

    const look = () =>
      json<{ status: string; steps: { done: boolean }[]; shipments: { tracking: string }[] }>(
        shop.request(`/api/orders/${ref.id}?token=${ref.token}`),
      );
    const printing = await look();
    expect(printing.status).toBe('printing');
    expect(printing.steps.map((s) => s.done)).toEqual([true, true, false]);
    const sent = shop.printOf(ref.id);
    expect(sent?.size).toBe(jpeg(3508, 4961).length); // the printer fetched the file by its signed link

    t += 6000;
    await shop.advance();
    const posted = await look();
    expect(posted.status).toBe('shipped');
    expect(posted.steps.map((s) => s.done)).toEqual([true, true, true]);
    expect(posted.shipments[0]!.tracking).toMatch(/^YP\w{6} 0000 GB$/);
    expect(JSON.stringify(posted)).not.toMatch(/Example Street|alex@example/);

    /* a reload finds the order again */
    const again = createConceptShop({
      siteUrl: 'https://example.test/your-place',
      now: () => t,
      store,
    });
    expect(
      (await json<{ status: string }>(again.request(`/api/orders/${ref.id}?token=${ref.token}`)))
        .status,
    ).toBe('shipped');
    expect((await again.request(`/api/orders/${ref.id}?token=${'0'.repeat(32)}`)).status).toBe(404);
  });

  it('turns away a print file too blurry to print, before any checkout', async () => {
    const shop = createConceptShop({ siteUrl: 'https://example.test', store: memory() });
    const { up, started } = await order(shop, 'a3', [800, 1131]);
    expect(up.error).toBe('resolution');
    expect(started).toBeUndefined();
  });

  it('pays only for a checkout it opened', async () => {
    const shop = createConceptShop({ siteUrl: 'https://example.test', store: memory() });
    await expect(shop.pay('cs_concept_nope', buyer)).rejects.toThrow(/Nothing has been charged/);
  });

  it('talks to no one outside the browser', async () => {
    const shop = createConceptShop({ siteUrl: 'https://example.test', store: memory() });
    const { started } = await order(shop);
    expect(started?.url).toMatch(/^https:\/\/example\.test\/#checkout=cs_concept_/);
  });
});
