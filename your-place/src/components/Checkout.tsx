/* Checkout, in the concept shop: what Stripe's checkout page would ask, made from exactly what the
   shop's server asked Stripe for, so the price here is the server's, not the app's. Paying sends
   the server the signed webhook Stripe would send. Nothing is charged. */

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ShopError,
  money,
  pay,
  type Buyer,
  type CheckoutSession,
  type OrderRef,
} from '../shop/shop';

/** Details to try it with in one press: an example address in the first country it posts to. */
const SAMPLE: Record<string, [city: string, postcode: string]> = {
  GB: ['London', 'EC1A 1BB'],
  IE: ['Dublin', 'D02 X285'],
  US: ['New York', '10001'],
};
const sampleBuyer = (country: string): Buyer => ({
  email: 'alex@example.com',
  name: 'Alex Example',
  phone: '',
  line1: '1 Example Street',
  line2: '',
  city: SAMPLE[country]?.[0] ?? '',
  postcode: SAMPLE[country]?.[1] ?? '',
  country,
});

const countryName = (() => {
  try {
    const names = new Intl.DisplayNames(['en-GB'], { type: 'region' });
    return (code: string) => names.of(code) ?? code;
  } catch {
    return (code: string) => code;
  }
})();

export function Checkout({
  session,
  file,
  onPaid,
  onCancel,
}: {
  session: CheckoutSession;
  file: Blob;
  onPaid: (order: OrderRef) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const countries = useMemo(
    () => [...session.countries].sort((a, b) => countryName(a).localeCompare(countryName(b))),
    [session.countries],
  );
  const [buyer, setBuyer] = useState<Buyer>(() => sampleBuyer(session.countries[0] ?? 'GB'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    heading.current?.focus();
  }, []);

  const field = (key: keyof Buyer) => ({
    id: `${id}-${key}`,
    value: buyer[key],
    disabled: busy,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setBuyer((b) => ({ ...b, [key]: e.target.value })),
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onPaid(await pay(session, buyer));
    } catch (err) {
      setBusy(false);
      setError(
        err instanceof ShopError ? err.message : 'Something went wrong. Nothing has been charged.',
      );
    }
  }

  const item = session.items[0];

  return (
    <dialog
      ref={dialog}
      className="checkout"
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={onCancel}
    >
      <header className="checkout-head">
        <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>
          Checkout
        </h2>
        <p className="concept-note">
          <span className="tag">Concept</span> No payment is taken, and nothing is printed or
          posted.
        </p>
      </header>

      <div className="checkout-body">
        <section className="checkout-summary" aria-labelledby={`${id}-summary`}>
          <h3 id={`${id}-summary`} className="sr-only">
            Your order
          </h3>
          <figure>
            <img src={preview} alt={`The print file for ${item?.name ?? 'your poster'}`} />
            <figcaption>The file that goes to print</figcaption>
          </figure>
          <dl className="order-sum">
            {session.items.map((it) => (
              <div key={it.name}>
                <dt>
                  {it.quantity} × {it.name.replace(/^Your Place print: /, '')}
                  <small>{it.description}</small>
                </dt>
                <dd>{money(it.quantity * it.unitAmount)}</dd>
              </div>
            ))}
            <div>
              <dt>
                {session.shipping.label}
                <small>
                  {session.shipping.days[0]} to {session.shipping.days[1]} working days
                </small>
              </dt>
              <dd>{money(session.shipping.amount)}</dd>
            </div>
            <div className="order-total">
              <dt>Total</dt>
              <dd>{money(session.total)}</dd>
            </div>
          </dl>
        </section>

        <form className="checkout-form" onSubmit={(e) => void submit(e)}>
          <p className="field-note">
            Example details are filled in, so you can try it straight away. Nothing you type here
            leaves your browser.
          </p>
          <fieldset>
            <legend>Contact</legend>
            <div className="checkout-pair">
              <div>
                <label htmlFor={`${id}-email`}>Email</label>
                <input type="email" autoComplete="email" required {...field('email')} />
              </div>
              <div>
                <label htmlFor={`${id}-phone`}>
                  Phone <span className="optional">(optional)</span>
                </label>
                <input type="tel" autoComplete="tel" {...field('phone')} />
              </div>
            </div>
          </fieldset>
          <fieldset>
            <legend>Delivery</legend>
            <label htmlFor={`${id}-name`}>Full name</label>
            <input autoComplete="name" required {...field('name')} />
            <label htmlFor={`${id}-line1`}>Address</label>
            <input autoComplete="address-line1" required {...field('line1')} />
            <label htmlFor={`${id}-line2`}>
              Flat, floor or building <span className="optional">(optional)</span>
            </label>
            <input autoComplete="address-line2" {...field('line2')} />
            <div className="checkout-pair">
              <div>
                <label htmlFor={`${id}-city`}>Town or city</label>
                <input autoComplete="address-level2" required {...field('city')} />
              </div>
              <div>
                <label htmlFor={`${id}-postcode`}>Postcode</label>
                <input autoComplete="postal-code" required {...field('postcode')} />
              </div>
            </div>
            <label htmlFor={`${id}-country`}>Country</label>
            <select autoComplete="country" {...field('country')}>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {countryName(c)}
                </option>
              ))}
            </select>
          </fieldset>
          <fieldset>
            <legend>Payment</legend>
            <p className="checkout-card">
              <span aria-hidden="true" className="checkout-card-chip" />
              Test card •••• 4242
              <span className="field-note">No card details are asked for in this concept.</span>
            </p>
          </fieldset>

          <div className="checkout-pay">
            <p className={`field-note ${error ? 'error' : ''}`} role="status" aria-live="polite">
              {error ?? (busy ? 'Confirming payment…' : '')}
            </p>
            <div className="row">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                Back
              </button>
              <button type="submit" className="button primary" disabled={busy}>
                {busy && <span className="spinner small" aria-hidden="true" />}
                {busy ? 'Confirming payment…' : `Pay ${money(session.total)}`}
              </button>
            </div>
          </div>
          <p className="field-note center">
            In the real shop, Stripe takes the payment. A print made to your design can’t be
            returned for a change of mind, but if it arrives damaged or faulty it’s reprinted or
            refunded.
          </p>
        </form>
      </div>
    </dialog>
  );
}
