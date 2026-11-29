/* Types for the parts of parts.mjs that Your Place's concept shop uses. */

/** A Stripe-Signature header for a webhook body, signed the way Stripe signs it. */
export function stripeHeader(secret: string, body: string, now?: number): Promise<string>;
export const PRODIGI: { sandbox: string; live: string };
