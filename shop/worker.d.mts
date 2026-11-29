/* Types for worker.mjs, for Your Place, which runs it in the browser as the concept shop. */

/** The Worker's settings, secrets and bindings (shop/wrangler.jsonc), plus two hooks for running it
    somewhere other than Cloudflare: FETCH in place of fetch for Stripe and Prodigi, and NOW for the clock. */
export interface ShopEnv {
  OPEN: string;
  SITE_URL: string;
  SHOP_URL: string;
  ALLOWED_ORIGINS?: string;
  PRODIGI_ENV?: string;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  PRODIGI_API_KEY: string;
  FILE_SECRET: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  PRINTS: ShopBucket;
  FETCH?: (href: string, init?: RequestInit) => Promise<Response>;
  NOW?: () => number;
}

export interface StoredObject {
  size: number;
  customMetadata: Record<string, string>;
  httpMetadata: Record<string, string>;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
  body: ReadableStream<Uint8Array>;
}

/** The part of Cloudflare R2's bucket API the shop uses. */
export interface ShopBucket {
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { httpMetadata?: Record<string, string>; customMetadata?: Record<string, string> },
  ): Promise<unknown>;
  get(key: string): Promise<StoredObject | null | undefined>;
  head(key: string): Promise<{ size: number; customMetadata: Record<string, string> } | null>;
  delete?(key: string): Promise<void>;
}

export function handle(request: Request, env: ShopEnv): Promise<Response>;
export function isOpen(env: ShopEnv): boolean;
declare const worker: { fetch(request: Request, env: ShopEnv): Promise<Response> };
export default worker;
