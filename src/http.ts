import { TipbackApiError } from './errors.js';
import type { paths } from './generated/api.js';

/** The public TipBack API on BNB Chain mainnet. */
export const DEFAULT_BASE_URL = 'https://api.tipback.app';

export interface TipbackClientOptions {
  /** API origin, without `/api`. Default: `https://api.tipback.app`. */
  baseUrl?: string;
  /** A `fetch` to use instead of the global one (Node < 18 polyfills, tests, a proxy). */
  fetch?: typeof fetch;
  /** Headers sent with every request. Never put a secret here in a browser: anyone can read it. */
  headers?: Record<string, string>;
  /** Per-request timeout, in milliseconds. Default: 15000. */
  timeoutMs?: number;
}

type Method = 'get' | 'post';
type Operation<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>;

/** The JSON body of a route's success answer. */
export type ResponseOf<P extends keyof paths, M extends Method> =
  Operation<P, M> extends { responses: { 200: { content: { 'application/json': infer B } } } }
    ? B
    : Operation<P, M> extends { responses: { 201: { content: { 'application/json': infer B } } } }
      ? B
      : void;

export type PathParamsOf<P extends keyof paths, M extends Method> = Operation<P, M> extends { parameters: { path: infer X } } ? X : never;
export type QueryOf<P extends keyof paths, M extends Method> = Operation<P, M> extends { parameters: { query?: infer X } } ? NonNullable<X> : never;
export type JsonBodyOf<P extends keyof paths, M extends Method> = Operation<P, M> extends { requestBody: { content: { 'application/json': infer B } } } ? B : never;

export interface RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  json?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** One HTTP layer for every route: URL building, timeout, JSON and the API's error envelope. */
export class Http {
  readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;

  constructor(options: TipbackClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    if (!options.fetch && typeof globalThis.fetch !== 'function') {
      throw new Error('No fetch available: pass `fetch` in the options (Node 18+ and browsers have one)');
    }
    // Bound to the global object: a browser's fetch throws "Illegal invocation" when called as a method of another.
    this.fetchFn = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.headers = { ...options.headers };
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** A typed call to any route of the API, as its OpenAPI document describes it. */
  async request<T>(method: 'GET' | 'POST', template: keyof paths & string, options: RequestOptions = {}): Promise<T> {
    const pathname = template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = options.path?.[name];
      if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${template}`);
      return encodeURIComponent(value);
    });
    const url = new URL(`${this.baseUrl}${pathname}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = { Accept: 'application/json', ...this.headers, ...options.headers };
    let body: BodyInit | undefined;
    if (options.form) {
      // No Content-Type: fetch sets the multipart boundary itself.
      body = options.form;
    } else if (options.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.json);
    }

    const where = `${method} ${pathname}`;
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options.signal ? anySignal([options.signal, timeout]) : timeout;
    let response: Response;
    try {
      response = await this.fetchFn(url, { method, headers, body, signal });
    } catch (error) {
      const reason = (error as Error)?.name === 'TimeoutError' ? `timed out after ${this.timeoutMs} ms` : ((error as Error)?.name ?? 'network error');
      throw new TipbackApiError(0, `${where}: ${reason}`, null, where);
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    if (!response.ok) {
      const envelope = (parsed && typeof parsed === 'object' ? parsed : {}) as { message?: unknown; code?: unknown };
      const message = Array.isArray(envelope.message) ? envelope.message.join('; ') : typeof envelope.message === 'string' ? envelope.message : response.statusText;
      const retryAfter = Number(response.headers.get('retry-after'));
      throw new TipbackApiError(
        response.status,
        message || `HTTP ${response.status}`,
        typeof envelope.code === 'string' ? envelope.code : null,
        where,
        parsed,
        Number.isFinite(retryAfter) && retryAfter >= 0 && response.headers.has('retry-after') ? retryAfter : null,
      );
    }
    return parsed as T;
  }
}

/** Aborts when any of `signals` does (`AbortSignal.any` where available). */
const anySignal = (signals: AbortSignal[]): AbortSignal => {
  const any = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
  if (any) return any(signals);
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
};
