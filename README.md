# TipBack SDK

[![npm](https://img.shields.io/npm/v/@tipback/sdk.svg)](https://www.npmjs.com/package/@tipback/sdk)
[![license](https://img.shields.io/npm/l/@tipback/sdk.svg)](LICENSE)
[![types](https://img.shields.io/npm/types/@tipback/sdk.svg)](https://www.npmjs.com/package/@tipback/sdk)

The official TypeScript SDK for **[TipBack](https://tipback.app)**, the Binance Tip Launchpad on BNB Chain.

Creators launch tokens on Four.meme. Each Launch's trading tax funds a pot: a **Tip Pot** that pays Cashback to the people
who tip its Binance Square KOL, or a **Recipient Pot** paid out to an X Money user. Part of every tax buys back and burns
the platform's token.

The SDK gives you:

- **A typed client for the whole public API.** Launches, pots and their history, trades and candles, Cashback Locks,
  wallets and Levels, KOLs and their live sessions, X Money payouts, the Buyback & Burn, protocol stats. Every request
  and response type is generated from the API's own OpenAPI document.
- **Token creation through Four.meme.** Wallet login, image upload, and the signed creation you send on chain.
- **Contract ABIs** (`as const`) for viem, wagmi or ethers v6: both Launchpads, Cashback, both Fee Splitters, and Four.meme's
  OpenFour Core.

No runtime dependencies. ESM and CommonJS. Node.js 18+ and every modern browser.

```bash
npm install @tipback/sdk
```

## Quick start

```ts
import { TipbackClient } from '@tipback/sdk';

const tipback = new TipbackClient();

// The Launches with the largest Tip Pots
const { items } = await tipback.launches.list({ sort: 'pot', pageSize: 10 });

for (const launch of items) {
  console.log(launch.symbol, launch.kolNickname ?? launch.xMoneyHandle);
}

// One Launch, in full: its pot, Tax totals and market
const launch = await tipback.launches.get(items[0].token);
console.log(launch.pot?.tipPot, launch.market?.priceUsd);
```

Reads need no API key and no account.

## Documentation

| | |
| --- | --- |
| [Getting started](docs/getting-started.md) | Client options, amounts as strings, pagination, cancelling, browsers and servers |
| [Concepts](docs/concepts.md) | Launches, the two Vaults, Tax and Distribute, Locks and Cashback, Levels, the Buyback & Burn |
| [Reading data](docs/guides/reading-data.md) | Launches, trades and candles, pots, KOLs and lives, wallets, protocol stats |
| [Creating a token](docs/guides/creating-a-token.md) | Four.meme login, image upload, `createToken`, registering the Launch |
| [Cashback: Lock, tip, settle](docs/guides/cashback.md) | Opening a Lock, proving the Tip with Primus, settling, expiry |
| [X Money Launches](docs/guides/x-money.md) | Donations, Recipient Pots, payouts to an X Money handle |
| [Buyback & Burn](docs/guides/buyback.md) | The Buyback Wallet, its purchases and burns |
| [Errors and rate limits](docs/errors.md) | `TipbackApiError`, every error code, retrying |
| [API reference](docs/reference.md) | Every method, its parameters and its response type |

## Contract ABIs

```ts
import { cashbackAbi, launchpadAbi, openFourCoreAbi } from '@tipback/sdk/abis';

const { contracts } = await tipback.deployment(); // never hard-code addresses
```

See [the reference](docs/reference.md#contract-abis) for every ABI and where its address comes from.

## Compatibility

| | |
| --- | --- |
| Runtimes | Node.js 18+ and every modern browser; any runtime with a standard `fetch`, `FormData` and `AbortSignal` |
| Modules | ESM (`import`) and CommonJS (`require`) |
| TypeScript | 5.0+, every `moduleResolution` (`bundler`, `node16`, `nodenext`, `node10`) |
| Network | BNB Chain mainnet (`https://api.tipback.app`) |

Browsers on any site can call every read. The methods that send data (`txHint`, token creation, `primus.sign`,
`launches.linkKol`, `erc20.*`) answer cross-origin only on TipBack's own sites. From elsewhere, call them server-side.

## Versioning

The SDK follows [semantic versioning](https://semver.org) and tracks the API: a new route becomes a new method in a minor
release. See the [changelog](CHANGELOG.md).

## Security

Report a vulnerability privately as described in [SECURITY.md](SECURITY.md). Never open a public issue for it.

## License

[MIT](LICENSE)
