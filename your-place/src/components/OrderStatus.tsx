/* Back from checkout: how the order is getting on, from paid to posted, with the tracking once
   there is some. The link back carries the order and a private token; the shop answers only to
   both, and never with the address. */

import { useEffect, useRef, useState } from 'react';
import { money, orderStatus, type OrderRef, type OrderState, type Step } from '../shop/shop';

const LABEL: Record<Step, string> = { paid: 'Paid', printing: 'Printing', shipped: 'Posted' };

export function OrderStatus({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<OrderState | null | 'missing'>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  /* Stripe tells the shop a moment after it sends the buyer back, so look often at first, then
     every half a minute until the print is posted. */
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    const look = async () => {
      const s = await orderStatus(order);
      if (stop) return;
      tries++;
      setState(s ?? 'missing');
      if (!s || s.status === 'shipped' || s.status === 'cancelled') return;
      timer = setTimeout(
        () => void look(),
        s.status === 'awaiting-payment' && tries < 20 ? 3000 : 30_000,
      );
    };
    void look();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [order]);

  const s = state && state !== 'missing' ? state : null;
  const waiting = s?.status === 'awaiting-payment';

  return (
    <dialog ref={dialog} className="order-status" aria-labelledby="order-title" onClose={onClose}>
      <h2 id="order-title">{s && !waiting ? 'Thank you' : 'Your order'}</h2>
      {state === null && <p className="field-note">Looking up your order…</p>}
      {state === 'missing' && (
        <p>
          This order could not be found. If you have paid, your receipt from Stripe has the order
          number: reply to it and it will be put right.
        </p>
      )}
      {s && (
        <>
          <p>
            Order <b>{s.id}</b>: {s.copies} × {s.size} {s.orientation} print
            {s.title ? ` of ${s.title}` : ''}, {money(s.total)}.
          </p>
          {waiting ? (
            <p className="field-note" role="status">
              Confirming your payment with Stripe…
            </p>
          ) : s.status === 'cancelled' ? (
            <p role="status">
              This order was cancelled. If you were charged, you will be refunded.
            </p>
          ) : (
            <ol className="order-steps" aria-label="Where your print is">
              {s.steps.map(({ step, done }) => (
                <li key={step} className={done ? 'done' : ''}>
                  <span aria-hidden="true">{done ? '✓' : ''}</span>
                  {LABEL[step]}
                  <span className="sr-only">{done ? ', done' : ', not yet'}</span>
                </li>
              ))}
            </ol>
          )}
          {s.shipments.map((sh) =>
            sh.url ? (
              <p key={sh.tracking || sh.url}>
                <a href={sh.url}>
                  Follow your parcel{sh.carrier ? ` with ${sh.carrier}` : ''}
                  {sh.tracking ? ` (${sh.tracking})` : ''}
                </a>
              </p>
            ) : null,
          )}
          {!waiting && s.status !== 'shipped' && (
            <p className="field-note">
              Prints are usually posted within a few working days. This page updates by itself, and
              this link brings you back to it.
            </p>
          )}
        </>
      )}
      <div className="row">
        {s?.link && (
          <a className="button" href={s.link} onClick={() => dialog.current?.close()}>
            See the poster
          </a>
        )}
        <button type="button" className="button primary" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  );
}
