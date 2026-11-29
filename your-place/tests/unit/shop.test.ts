import { describe, expect, it } from 'vitest';
import { exportSize } from 'poster-kit/sizes';
import { money, orderFromSearch, reason, regionFor, type Delivery } from '../../src/shop/shop';
import { fromSearch, toSearch } from '../../src/state/url';
import { DEFAULT_POSTER } from '../../src/state/poster';

const SHIPPING: Delivery[] = [
  { id: 'uk', label: 'UK delivery', price: 495, days: [3, 5], countries: ['GB'] },
  { id: 'europe', label: 'Europe delivery', price: 995, days: [5, 9], countries: ['FR', 'DE'] },
  { id: 'world', label: 'US delivery', price: 1495, days: [6, 12], countries: ['US'] },
];

describe('the shop, as the app sees it', () => {
  it('says prices the way a shop does', () => {
    expect(money(3200)).toBe('£32');
    expect(money(495)).toBe('£4.95');
    expect(money(3695)).toBe('£36.95');
  });

  it('reads an order from the link back from checkout, and nothing else', () => {
    const token = '0123456789abcdef0123456789abcdef';
    expect(orderFromSearch(`?order=YP-ABC234&token=${token}`)).toEqual({ id: 'YP-ABC234', token });
    expect(orderFromSearch(`?lat=47&lon=8&order=YP-ABC234&token=${token}`)).toEqual({
      id: 'YP-ABC234',
      token,
    });
    expect(orderFromSearch('?order=YP-ABC234')).toBeNull();
    expect(orderFromSearch(`?order=<script>&token=${token}`)).toBeNull();
    expect(orderFromSearch('?lat=47&lon=8')).toBeNull();
  });

  it('a poster link with an order on it still opens the poster', () => {
    const link = `${toSearch(DEFAULT_POSTER)}&order=YP-ABC234&token=0123456789abcdef0123456789abcdef`;
    expect(fromSearch(link, DEFAULT_POSTER)).toEqual(DEFAULT_POSTER);
  });

  it('guesses where to post from the browser’s languages, and falls back to the first zone', () => {
    expect(regionFor(['en-GB', 'en'], SHIPPING)).toBe('uk');
    expect(regionFor(['fr-FR'], SHIPPING)).toBe('europe');
    expect(regionFor(['en-US'], SHIPPING)).toBe('world');
    expect(regionFor(['ja-JP'], SHIPPING)).toBe('uk');
    expect(regionFor([], SHIPPING)).toBe('uk');
  });

  it('never shows a code, and always says whether anything was charged', () => {
    for (const code of ['shape', 'resolution', 'too-big', 'closed', 'file', 'server', undefined]) {
      const said = reason(code);
      expect(said).not.toMatch(/^[a-z-]+$/);
      if (code !== 'shape' && code !== 'resolution' && code !== 'too-big' && code !== 'file-size')
        expect(said).toMatch(/Nothing has been charged/);
    }
  });

  it('every size the shop sells can be made sharp enough to print, on a phone and on a computer', () => {
    /* The shop refuses a file under 150 dpi along its long side (shop/catalogue.mjs, MIN_DPI). */
    for (const size of ['a4', 'a3', 'a2'] as const)
      for (const orientation of ['portrait', 'landscape'] as const)
        for (const budget of [12_000_000, 16_000_000])
          expect(exportSize(size, orientation, budget).dpi).toBeGreaterThanOrEqual(150);
  });
});
