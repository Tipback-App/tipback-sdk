/**
 * An answer the TipBack API refused or failed with. `code` is the API's machine-readable code when it gave one
 * (`LAUNCH_NOT_FOUND`, `FOUR_MEME_SESSION_EXPIRED`, `UPSTREAM_FAILED`, …): branch on it, never on `message`.
 */
export class TipbackApiError extends Error {
  override readonly name = 'TipbackApiError';

  constructor(
    /** HTTP status; 0 when no response arrived (network failure, timeout, abort). */
    readonly status: number,
    message: string,
    /** The API's error code, or null. */
    readonly code: string | null,
    /** The request's method and path, without the query string. */
    readonly path: string,
    /** The response body as received, for logging; null when there was none. */
    readonly body: unknown = null,
    /** On a `429`, the seconds the API asks to wait (its `Retry-After` header); null when it gave none. */
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
  }

  /** A `429`: too many requests from this caller; wait `retryAfterSeconds` (when given) before retrying. */
  get isRateLimited(): boolean {
    return this.status === 429;
  }

  /** A `5xx`, or no response at all: worth retrying later. A `4xx` is not, except `429`. */
  get isRetryable(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}
