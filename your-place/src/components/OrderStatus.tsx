/* After checkout: how the order is getting on, from paid to posted, with the tracking once there
   is some. The link names the order and carries a private token; the shop answers only to both,
   and never with the address. */

import { useEffect, useRef, useState } from 'react';
import {
  PACE,
  money,
  orderStatus,
  printOf,
  type OrderRef,
  type OrderState,
  type Step,
} from '../shop/shop';

const LABEL: Record<Step, string> = { paid: 'Paid', printing: 'Printing', shipped: 'Posted' };

export function OrderStatus({ order, onClose }: { order: OrderRef; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<OrderState | null | 'missing'>(null);
  const [print, setPrint] = useState<string | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  /* Payment is confirmed a moment after checkout, so look often at first, then while the print
     is made, until it is posted. */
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
        s.status === 'awaiting-payment' && tries < 20 ? PACE.confirming : PACE.making,
      );
    };
    void look();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [order]);

  /* The file the printer was sent, while this page still has it. */
  useEffect(() => {
    let url: string | null = null;
    let stop = false;
    void printOf(order.id).then((blob) => {
      if (stop || !blob) return;
      url = URL.createObjectURL(blob);
      setPrint(url);
    });
    return () => {
      stop = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [order.id]);

  const s = state && state !== 'missing' ? state : null;
  const waiting = s?.status === 'awaiting-payment';
  const posted = s?.status === 'shipped';
  /* the step being worked on now: the one after the last done */
  const now = s && !posted ? s.steps.findIndex((x) => !x.done) : -1;

  return (
    <dialog ref={dialog} className="order-status" aria-labelledby="order-title" onClose={onClose}>
      <h2 id="order-title">{s && !waiting ? 'Thank you' : 'Your order'}</h2>
      <p className="concept-note">
        <span className="tag">Concept</span> Nothing was charged, and nothing will arrive.
      </p>
      {state === null && <p className="field-note">Looking up your order…</p>}
      {state === 'missing' && (
        <p>
          This order could not be found. Orders in this concept shop are kept only in the browser
          tab they were made in.
        </p>
      )}
      {s && (
        <>
          <div className="order-what-now">
            {print && <img src={print} alt="" className="order-print" />}
            <p>
              Order <b>{s.id}</b>: {s.copies} × {s.size} {s.orientation} print
              {s.title ? ` of ${s.title}` : ''}, {money(s.total)}.
            </p>
          </div>
          {waiting ? (
            <p className="field-note" role="status">
              Confirming your payment…
            </p>
          ) : s.status === 'cancelled' ? (
            <p role="status">
              This order was cancelled. If you were charged, you will be refunded.
            </p>
          ) : (
            <ol className="order-steps" aria-label="Where your print is">
              {s.steps.map(({ step, done }, k) => (
                <li key={step} className={done ? 'done' : k === now ? 'now' : ''}>
                  <span aria-hidden="true">{done ? '✓' : ''}</span>
                  {LABEL[step]}
                  <span className="sr-only">
                    {done ? ', done' : k === now ? ', in progress' : ', not yet'}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="sr-only" role="status">
            {posted ? 'Your print has been posted.' : ''}
          </p>
          {s.shipments.map((sh) => (
            <p key={sh.tracking || sh.url} className="order-tracking">
              {sh.url ? (
                <a href={sh.url}>
                  Follow your parcel{sh.carrier ? ` with ${sh.carrier}` : ''}
                  {sh.tracking ? ` (${sh.tracking})` : ''}
                </a>
              ) : (
                <>
                  Sent by {sh.carrier || 'post'}
                  {sh.tracking ? (
                    <>
                      , tracking number <b>{sh.tracking}</b>
                    </>
                  ) : null}
                  .
                </>
              )}
            </p>
          ))}
          {!waiting && !posted && (
            <p className="field-note">
              Prints are usually posted within a few working days. This updates by itself, and the
              link in the address bar brings you back to it.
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
