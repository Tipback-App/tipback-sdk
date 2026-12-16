# Getting started

## Install

```bash
npm install @tipback/sdk
# or: pnpm add @tipback/sdk · yarn add @tipback/sdk · bun add @tipback/sdk
```

## Create a client

```ts
import { TipbackClient } from '@tipback/sdk';

const tipback = new TipbackClient();
```

One client is enough for a whole application: it holds no connection and no state between calls.

### Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `baseUrl` | `string` | `https://api.tipback.app` | The API's origin, without `/api`. |
| `fetch` | `typeof fetch` | the global `fetch` | A custom `fetch`: tests, a proxy, an instrumented client, an older runtime. |
| `headers` | `Record<string, string>` | none | Headers sent with every request. Never put a secret here in a browser: anyone can read it. |
| `timeoutMs` | `number` | `15000` | Per request. A request that takes longer fails with `status: 0`. |

```ts
const tipback = new TipbackClient({
  timeoutMs: 8_000,
  headers: { 'x-app': 'my-dapp' },
});
```

## Amounts are strings

Every amount is a **decimal string in raw units**: token amounts, BNB in wei, and USDT. These numbers overflow a JavaScript
`number`, so parse them with `BigInt`:

```ts
const { tipPotTotal } = await tipback.stats();

const raw = BigInt(tipPotTotal);    // USDT, 18 decimals on BNB Chain
const usdt = Number(raw) / 1e18;    // only for display
```

| Kind | Unit | Decimals | Examples |
| --- | --- | --- | --- |
| Tip Pots, Tips, Locks, Cashback | USDT | 18 | `tipPot`, `lockAmount`, `cashbackPaid` |
| Tax, trades, the protocol and Buyback shares | BNB (wei) | 18 | fields ending in `Bnb`, `quoteAmount` |
| Launch tokens | token units | 18 | `tokenAmount`, `totalSupply` |
| USDC on Base (X Money payouts) | USDC | 6 | `usdcAmount`, `paidUsdc` |

Prices (`priceBnb`, `priceUsd`) and USD values (`usdValue`, `marketCapUsd`) are plain numbers, for display.

Every address the API returns is lower-cased. Times are ISO 8601 strings in UTC, except candles (`openTime`, unix
milliseconds) and buyback history rows (`at`, unix milliseconds).

## Pagination

List methods take `page` (from 1) and `pageSize` (at most 100, default 10), and return `{ items, total }`:

```ts
async function allTrades(token: string) {
  const trades = [];
  for (let page = 1; ; page += 1) {
    const { items, total } = await tipback.launches.trades(token, { page, pageSize: 100 });
    trades.push(...items);
    if (trades.length >= total || items.length === 0) return trades;
  }
}
```

## Cancelling a request

Every method takes an optional last argument `{ signal }`:

```ts
const controller = new AbortController();
const pending = tipback.launches.list({}, { signal: controller.signal });
controller.abort(); // pending rejects with a TipbackApiError, status 0
```

## Errors

Every failure is a `TipbackApiError`. Branch on its `code`:

```ts
import { TipbackApiError } from '@tipback/sdk';

try {
  await tipback.launches.get(token);
} catch (error) {
  if (error instanceof TipbackApiError && error.code === 'LAUNCH_NOT_FOUND') {
    // not a Launch (yet)
  } else {
    throw error;
  }
}
```

See [Errors and rate limits](errors.md).

## Browsers and servers

- **Reads work everywhere**, including from a browser on any site: the API answers every origin on `GET`.
- **Methods that send data** (`txHint`, `fourMeme.*` except `config`, `primus.sign`, `launches.linkKol`, `erc20.*`) answer
  cross-origin only on TipBack's own sites. From another site, call them from your server (Node, a backend route, an edge
  function).

## Typing your own code

Every request and response shape is exported from the API's OpenAPI document:

```ts
import type { components } from '@tipback/sdk';

type Launch = components['schemas']['LaunchDetailDto'];
type Lock = components['schemas']['LockDto'];
type Wallet = components['schemas']['WalletProfileDto'];
```

`ResponseOf`, `QueryOf` and `JsonBodyOf` give the types of any route:

```ts
import type { QueryOf, ResponseOf } from '@tipback/sdk';

type LaunchQuery = QueryOf<'/api/launches', 'get'>;
type LaunchPage = ResponseOf<'/api/launches', 'get'>;
```

## Routes with no method yet

`tipback.http.request` calls any route the API documents, typed by its route template:

```ts
const launch = await tipback.http.request('GET', '/api/launches/{token}', { path: { token } });
```
