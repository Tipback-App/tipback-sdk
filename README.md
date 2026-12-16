# @tipback/sdk

TypeScript SDK for **TipBack**, the Binance Tip Launchpad on BNB Chain.

- **Typed client for the public API**: Launches, Tip Pots and Cashback Locks, wallets and Levels, KOLs and their Binance Square lives, X Money payouts, the Buyback & Burn, protocol stats. Every request and response type comes from the API's own OpenAPI document.
- **Token creation through Four.meme**: nonce, wallet login, image upload, and the signed `createArg` to send on chain.
- **Contract ABIs** (`as const`) for viem, wagmi or ethers v6: both Launchpads, Cashback, both Fee Splitters, and Four.meme's OpenFour Core.

No dependencies. ESM and CommonJS, Node.js 18+ and modern browsers.

> **Browsers:** every read works from any site (the API answers any origin on `GET`). The methods that send data —
> `txHint`, `fourMeme.nonce` / `login` / `createToken`, `primus.sign`, `launches.linkKol` and `erc20.*` — are answered
> cross-origin for TipBack's own sites only: from another site, call them server-side (Node, your backend, an edge
> function). Server-side, everything works from anywhere.

```bash
npm install @tipback/sdk
```

## Quick start

```ts
import { TipbackClient } from '@tipback/sdk';

const tipback = new TipbackClient(); // https://api.tipback.app

const { items, total } = await tipback.launches.list({ sort: 'pot', pageSize: 10 });
const launch = await tipback.launches.get(items[0].token);
console.log(launch.symbol, launch.kolNickname ?? launch.xMoneyHandle, launch.pot?.tipPot);
```

Reads need no key. Options:

| Option | Default | |
| --- | --- | --- |
| `baseUrl` | `https://api.tipback.app` | API origin, without `/api`. |
| `fetch` | global `fetch` | A custom fetch (tests, a proxy, an older runtime). |
| `headers` | none | Sent with every request. Never put a secret here in a browser. |
| `timeoutMs` | `15000` | Per request. Every method also takes `{ signal }` to cancel. |

### Big numbers are strings

Token amounts, wei and USDT values are decimal strings, because they overflow JavaScript numbers. Parse them with `BigInt`:

```ts
const { tipPotTotal } = await tipback.stats();
const usdt = BigInt(tipPotTotal); // 18 decimals
```

## Reading data

```ts
// Protocol
await tipback.stats();
await tipback.cashbackConfig();        // rates, Lock deposit and duration, Level tiers, tax split, Buyback Wallet
await tipback.deployment();            // contract addresses: read them here, never hard-code them

// Launches
await tipback.launches.list({ vault: 'binance', kol: 'CZ', sort: 'tips' });
await tipback.launches.get(token);
await tipback.launches.trades(token, { side: 'buy', pageSize: 50 });
await tipback.launches.ohlc(token, { interval: '1m' });
await tipback.launches.potEvents(token);
await tipback.launches.payouts(token);              // X Money Launches
await tipback.launches.pending({ creator: wallet }); // "My launches": tokens not registered yet

// Cashback
await tipback.wallets.get(wallet);                   // Level, cumulative Tips, open Lock
await tipback.locks.list({ wallet, state: 'open' });

// KOLs and lives
await tipback.kols.list({ sort: 'tips' });
await tipback.lives.now();

// Buyback & Burn
await tipback.buyback.summary();
await tipback.buyback.history();
```

For a route with no method yet, call it directly. It is still typed from the API's schema:

```ts
const result = await tipback.http.request('GET', '/api/launches/{token}', { path: { token } });
```

## Creating a token

The creator's wallet logs in to Four.meme through the API, which keeps the Four.meme session server-side and returns a session of its own. The API uploads the image and returns the signed creation, and the same wallet sends it on chain. Example with viem:

```ts
import { TipbackClient, openFourCoreAbi, launchpadAbi, type Hex } from '@tipback/sdk';

const tipback = new TipbackClient();
const [account] = await walletClient.getAddresses();

// 1. Log in: sign the message, keep the session in memory only (never localStorage).
const { nonce, message } = await tipback.fourMeme.nonce({ wallet: account });
const signature = await walletClient.signMessage({ account, message });
const { session } = await tipback.fourMeme.login({ wallet: account, signature, nonce });

// 2. Upload the image and get the signed creation.
const created = await tipback.fourMeme.createToken(session, {
  name: 'Funds Are SAFU',
  symbol: 'SAFU',
  taxBps: 300,                  // within fourMeme.config()'s minTaxRateBps–maxTaxRateBps
  vault: 'binance',
  kolUrl: 'https://www.binance.com/en/square/profile/cz',
  image: file,                  // a File or Blob
});

// 3. Send it from the same wallet.
const { core } = await tipback.fourMeme.config();
const hash = await walletClient.writeContract({
  account,
  address: core as Hex,
  abi: openFourCoreAbi,
  functionName: 'createToken',
  args: [created.createArg as Hex, created.signature as Hex],
  value: BigInt(created.value),
});
```

TipBack's keeper registers a valid token as a Launch by itself, about two minutes after creation. To register it at once, call `registerLaunch` on the Vault's Launchpad and report the transaction:

```ts
const { contracts } = await tipback.deployment();
const tx = await walletClient.writeContract({ account, address: contracts.launchpad as Hex, abi: launchpadAbi, functionName: 'registerLaunch', args: [token as Hex] });
await tipback.txHint({ txHash: tx }); // readable at once, as tentative
```

In `launches.pending()`, show "registering…" for a token that has `registerTxHash` set, or `registrable: false` with no `rejection`. It is already on its way to being a Launch.

## Making your own transactions show at once

The API indexes the chain a few seconds behind the head. After sending a transaction it indexes (a `registerLaunch`, a Lock, a Settle, a donation), report it, and call again every second or two while `status` is `pending`:

```ts
const { status } = await tipback.txHint({ txHash });
```

## Errors

Every failure is a `TipbackApiError`. Branch on `code` (the API's machine-readable code) or `status`, never on `message`:

```ts
import { TipbackApiError } from '@tipback/sdk';

try {
  await tipback.launches.get(token);
} catch (error) {
  if (error instanceof TipbackApiError && error.code === 'LAUNCH_NOT_FOUND') {
    // not a Launch (yet)
  } else if (error instanceof TipbackApiError && error.isRetryable) {
    // 429, 5xx or no response: try again later
  } else {
    throw error;
  }
}
```

`status` is `0` when no response arrived (network failure, timeout or abort). `path` is the method and route, never the query string.

## Contract ABIs

```ts
import { cashbackAbi, feeSplitterAbi, launchpadAbi, openFourCoreAbi, xMoneyFeeAbi, xMoneyLaunchpadAbi } from '@tipback/sdk/abis';
```

| ABI | Contract | Address |
| --- | --- | --- |
| `launchpadAbi` | BinanceLaunchpad | `deployment().contracts.launchpad` |
| `cashbackAbi` | BinanceCashback | `deployment().contracts.cashback` |
| `feeSplitterAbi` | a Binance Launch's Fee Splitter | `launches.get(token).feeSplitter` |
| `xMoneyLaunchpadAbi` | XMoneyLaunchpad | `deployment().contracts.xMoneyLaunchpad` |
| `xMoneyFeeAbi` | an X Money Launch's Fee Splitter | `launches.get(token).feeSplitter` |
| `openFourCoreAbi` | Four.meme's OpenFour Core: `createToken`, `buyByBudget`, `buy`, `sell` | `fourMeme.config().core` |

Addresses change when the contracts are redeployed. Always read them from the API. The API returns addresses and hashes as `string`: cast them with the exported `Hex` type (`` `0x${string}` ``) for viem or wagmi.

## Rate limits

The API limits requests per client IP. A `429` comes back as a `TipbackApiError` with `isRateLimited: true`. Back off and retry, and cache what you read often (stats, the terms, a Launch list) for a few seconds.

## Types

Every request and response shape is exported:

```ts
import type { components } from '@tipback/sdk';

type Launch = components['schemas']['LaunchDetailDto'];
type Lock = components['schemas']['LockDto'];
```

## Development

```bash
npm run sync:openapi   # regenerate src/generated/api.ts from the API's OpenAPI document
npm run sync:abis      # copy the ABIs from the backend checkout
npm run typecheck && npm test && npm run build
```

## License

MIT
