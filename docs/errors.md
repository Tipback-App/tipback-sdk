# Errors and rate limits

## TipbackApiError

Every method rejects with a `TipbackApiError`, whether the API answered with an error or never answered at all:

| Property | Type | |
| --- | --- | --- |
| `status` | `number` | The HTTP status; `0` when no response arrived (network failure, timeout, abort) |
| `code` | `string \| null` | The API's machine-readable reason, on the routes that define one |
| `message` | `string` | Human-readable; validation errors are joined with `; ` |
| `path` | `string` | Method and route (`GET /api/launches/0x…`), never the query string |
| `body` | `unknown` | The response body as received, for logging |
| `retryAfterSeconds` | `number \| null` | On a `429`, how long the API asks to wait |
| `isRateLimited` | `boolean` | `status === 429` |
| `isRetryable` | `boolean` | No response, a `429`, or a `5xx` |

**Branch on `code` or `status`, never on `message`.** Messages may change; codes are part of the API's contract.

```ts
import { TipbackApiError } from '@tipback/sdk';

try {
  await tipback.launches.get(token);
} catch (error) {
  if (!(error instanceof TipbackApiError)) throw error;
  if (error.code === 'LAUNCH_NOT_FOUND') return null;
  if (error.isRetryable) return retryLater(error.retryAfterSeconds);
  throw error;
}
```

## Status codes

| Status | Meaning |
| --- | --- |
| `0` | No response: network failure, timeout (`timeoutMs`) or abort |
| `400` | The request is malformed: a bad parameter, or a field the API does not know (unknown fields are rejected, not ignored) |
| `401` | A Four.meme session is missing, expired or unknown |
| `404` | The resource does not exist |
| `409`, `422` | The request is valid but refused (see the codes below) |
| `429` | Rate limit: wait `retryAfterSeconds` |
| `502` | A service the API needed (the chain, Binance, Four.meme) failed: `code` is `UPSTREAM_FAILED` unless more specific. Retry later |
| `503` | The feature is not configured on this deployment |

## Error codes

| Code | Status | Raised by |
| --- | --- | --- |
| `LAUNCH_NOT_FOUND` | 404 | `launches.get`, `potEvents`, `payouts`, `linkKol` |
| `LOCK_NOT_FOUND` | 404 | `locks.get` |
| `KOL_NOT_FOUND` | 404 | `kols.get` |
| `SQUARE_PROFILE_NOT_FOUND` | 404 | `square.*`, `fourMeme.createToken` |
| `INVALID_SQUARE_URL` | 400 | `square.kol`, `linkKol`, `fourMeme.createToken` |
| `NOT_A_BINANCE_LAUNCH` | 422 | `linkKol` |
| `KOL_NICKNAME_MISMATCH` | 422 | `linkKol`: the profile's nickname is not the Launch's |
| `KOL_ALREADY_LINKED` | 409 | `linkKol` |
| `FOUR_MEME_BAD_SIGNATURE` | 401 | `fourMeme.login` |
| `FOUR_MEME_SESSION_REQUIRED`, `FOUR_MEME_SESSION_EXPIRED` | 401 | `fourMeme.createToken`: log in again |
| `FOUR_MEME_REJECTED` | 422 | `fourMeme.nonce`, `login`, `createToken`: Four.meme refused; `message` says why |
| `INVALID_IMAGE`, `INVALID_TAX_RATE`, `INVALID_XMONEY_HANDLE` | 400 | `fourMeme.createToken` |
| `KOL_NO_NICKNAME` | 422 | `fourMeme.createToken` |
| `FOUR_MEME_WALLET_LIMIT` | 429 | `fourMeme.createToken`: 10 attempts per wallet per hour |
| `FOUR_MEME_CREATE_ARG_MISMATCH` | 502 | `fourMeme.createToken`: Four.meme signed something else; nothing to send |
| `NO_OPEN_LOCK` | 409 | `primus.sign`: the wallet holds no open Lock |
| `PRIMUS_REQUEST_INVALID` | 400 | `primus.sign` |
| `PRIMUS_SIGNATURE_INVALID` | 403 | `primus.sign` |
| `PRIMUS_LOCK_QUOTA_EXCEEDED` | 429 | `primus.sign`: 5 requests per Lock |
| `UPSTREAM_FAILED` | 502 | Any method that reads the chain, Binance or Four.meme |

## Rate limits

The API limits requests **per client IP, per route**: 300 a minute by default, less on the routes that cost the API an
upstream call.

| Method | Per minute |
| --- | --- |
| `fourMeme.nonce`, `fourMeme.login`, `fourMeme.createToken`, `launches.linkKol` | 10 |
| `txHint`, `square.*` | 30 |
| `launches.get`, `buyback.summary`, `primus.sign` | 60 |
| Every other method | 300 |

- On a `429`, wait `retryAfterSeconds`, then retry.
- Cache what changes slowly: `cashbackConfig()` and `deployment()` for minutes, `stats()` and lists for a few seconds.
- A server calling the API for many users shares one IP: cache, and batch where a route allows it (`erc20.*`).

## Retrying

Retry only what `isRetryable` says, with a growing delay:

```ts
async function withRetry<T>(call: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof TipbackApiError) || !error.isRetryable || attempt === attempts) throw error;
      const waitMs = (error.retryAfterSeconds ?? 2 ** attempt) * 1_000;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

const stats = await withRetry(() => tipback.stats());
```

Never blindly retry a method that sends data. A `txHint` is safe to repeat. `fourMeme.createToken` uses one of the wallet's 10
hourly attempts each time.
