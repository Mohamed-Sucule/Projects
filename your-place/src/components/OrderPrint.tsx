/* Order a print of the poster on screen: where it goes, how many, what it costs, and the
   one button that makes the print file, sends it to the shop, and opens checkout. */

import { useState } from 'react';
import type { MapClient } from '../map/client';
import { renderPrintFile } from '../poster/export';
import { toSearch } from '../state/url';
import type { Action, Poster } from '../state/poster';
import {
  ShopError,
  money,
  regionFor,
  startCheckout,
  uploadPrint,
  type Catalogue,
  type CheckoutSession,
} from '../shop/shop';

type Stage = 'idle' | 'render' | 'upload' | 'checkout';

const browserLanguages = (): readonly string[] =>
  typeof navigator === 'undefined'
    ? []
    : navigator.languages?.length
      ? navigator.languages
      : [navigator.language];

export function OrderPrint({
  poster,
  client,
  catalogue,
  dispatch,
  onCheckout,
}: {
  poster: Poster;
  client: MapClient;
  catalogue: Catalogue;
  dispatch: (a: Action) => void;
  /** Checkout is open, for this session, with the print file the shop has. */
  onCheckout: (session: CheckoutSession, file: Blob) => void;
}) {
  const [region, setRegion] = useState(() => regionFor(browserLanguages(), catalogue.shipping));
  const [copies, setCopies] = useState(1);
  const [stage, setStage] = useState<Stage>('idle');
  const [sent, setSent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const print = catalogue.prints.find((p) => p.id === poster.size);
  const zone = catalogue.shipping.find((z) => z.id === region) ?? catalogue.shipping[0];
  const sizes = catalogue.prints.map((p) => p.label);

  if (!print || !zone) {
    const suggest = catalogue.prints.find((p) => p.id === 'a3') ?? catalogue.prints[0];
    return (
      <div className="order">
        <p className="concept-note">
          <span className="tag">Concept</span> A working shop to try. No payment is taken, and
          nothing is printed or posted.
        </p>
        <p className="field-note">
          Prints are made in {sizes.slice(0, -1).join(', ')} and {sizes.at(-1)}.
        </p>
        {suggest && (
          <button
            type="button"
            className="button"
            onClick={() => dispatch({ type: 'size', value: suggest.id })}
          >
            Make it {suggest.label} to order a print
          </button>
        )}
      </div>
    );
  }

  const total = print.price * copies + zone.price;
  const busy = stage !== 'idle';

  async function order() {
    if (!print || !zone) return;
    setError(null);
    setSent(0);
    try {
      setStage('render');
      const file = await renderPrintFile(client, poster);
      setStage('upload');
      const name = await uploadPrint(file, poster.size, poster.orientation, setSent);
      setStage('checkout');
      const session = await startCheckout({
        file: name,
        size: poster.size,
        orientation: poster.orientation,
        copies,
        region: zone.id,
        title: poster.title,
        subtitle: poster.subtitle,
        link: toSearch(poster),
      });
      setStage('idle');
      onCheckout(session, file);
    } catch (err) {
      setStage('idle');
      setError(
        err instanceof ShopError || err instanceof Error
          ? err.message
          : 'Something went wrong. Nothing has been charged.',
      );
    }
  }

  const doing =
    stage === 'render'
      ? 'Making the print file…'
      : stage === 'upload'
        ? `Sending the print file… ${Math.round(sent * 100)}%`
        : stage === 'checkout'
          ? 'Opening checkout…'
          : '';

  return (
    <div className="order">
      <p className="concept-note">
        <span className="tag">Concept</span> A working shop to try, from the price to the parcel. No
        payment is taken, and nothing is printed or posted.
      </p>
      <p className="order-what">
        {print.label} {poster.orientation} print. {catalogue.paper}.
      </p>
      <div className="order-fields">
        <label>
          <span>Deliver to</span>
          <select value={zone.id} disabled={busy} onChange={(e) => setRegion(e.target.value)}>
            {catalogue.shipping.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label.replace(/ delivery$/, '')}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Copies</span>
          <select
            value={copies}
            disabled={busy}
            onChange={(e) => setCopies(Number(e.target.value))}
          >
            {Array.from({ length: catalogue.maxCopies }, (_, k) => k + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <dl className="order-sum">
        <div>
          <dt>
            {copies} × {print.label} print
          </dt>
          <dd>{money(print.price * copies)}</dd>
        </div>
        <div>
          <dt>{zone.label}</dt>
          <dd>{money(zone.price)}</dd>
        </div>
        <div className="order-total">
          <dt>Total</dt>
          <dd>{money(total)}</dd>
        </div>
      </dl>
      <button type="button" className="button primary" disabled={busy} onClick={() => void order()}>
        {busy && <span className="spinner small" aria-hidden="true" />}
        {busy ? doing : `Order this print, ${money(total)}`}
      </button>
      <p className="field-note center">
        Printed to order and posted in {zone.days[0]} to {zone.days[1]} working days. Made for you,
        so it can’t be returned for a change of mind; if it arrives damaged or faulty it’s reprinted
        or refunded. Payment by Stripe.
      </p>
      <p className={`field-note ${error ? 'error' : ''}`} role="status" aria-live="polite">
        {error ?? (busy ? doing : '')}
      </p>
    </div>
  );
}
