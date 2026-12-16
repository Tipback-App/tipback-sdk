# Reading data

Every method here is a read: no key, no account, callable from a browser on any site.

## Protocol

```ts
const stats = await tipback.stats();
// Launches, Tip Pots in total, Cashback paid, Tips settled, Tax and its split, protocol revenue

const terms = await tipback.cashbackConfig();
// Cashback Rate, minimum Tip, Lock deposit and duration, Dormant period, Level tiers,
// tax bounds, the tax split, the Buyback Wallet, the X Money Vault's terms

const { contracts, chainId, deploymentId } = await tipback.deployment();
// contracts.launchpad, contracts.cashback, contracts.xMoneyLaunchpad, contracts.fourMemeCore
```

Read contract addresses from `deployment()` every time your app starts. When TipBack moves to a new set of contracts,
`deploymentId` and `contracts` change, and nothing else announces it.

## Launches

```ts
// Filtered and sorted lists
await tipback.launches.list({ sort: 'pot' });                  // newest | tax | cashback | pot | tips
await tipback.launches.list({ vault: 'binance', kol: 'CZ' });  // one KOL's Launches
await tipback.launches.list({ vault: 'xmoney', handle: 'jenny' });
await tipback.launches.list({ creator: wallet });              // a Creator's Launches
await tipback.launches.list({ q: 'safu' });                    // part of the name, symbol, KOL nickname or handle
await tipback.launches.list({ live: true });                   // their KOL is live on Binance Square now
await tipback.launches.list({ open: true });                   // the Tip Pot can back a Lock right now

// One Launch
const launch = await tipback.launches.get(token);
```

`launches.get` returns, among others:

| Field | |
| --- | --- |
| `vault`, `kolNickname` / `xMoneyHandle` | Which Vault, and its KOL or X Money user |
| `kol` | The KOL's Binance Square profile, once linked |
| `taxRateBps` | The token's tax, basis points |
| `totals` | Lifetime sums: Tax distributed and its split, Cashback paid, Tips, donations, sweeps |
| `pot` | The Tip Pot as the chain shows it now: `tipPot`, `reserved` by open Locks, `available` |
| `recipientPot` | An X Money Launch's Recipient Pot |
| `market` | Phase (`curve` or migrated), price in BNB and USD, market cap, holders, 24 h change |
| `dormantAt` | When the Tip Pot becomes sweepable if no Lock is opened, settled or expired before |

### Trades and candles

```ts
const { items } = await tipback.launches.trades(token, { side: 'buy', pageSize: 50 });
// each: side, venue (curve | v2), wallet, tokenAmount, quoteAmount (BNB wei), priceBnb, priceUsd, usdValue, txHash, at

const { candles } = await tipback.launches.ohlc(token, { interval: '15m', limit: 200 });
// interval: 1m | 5m | 15m | 1h | 4h | 1d; each candle: openTime (ms), open, high, low, close, volumeBnb, volumeToken
```

### Pot history

```ts
const { items } = await tipback.launches.potEvents(token, { kind: 'cashback-paid' });
```

`kind` is one of `distributed`, `swap-deferred`, `paid`, `reserved`, `released`, `cashback-paid`, `donated`,
`tip-pot-swept`, `recipient-donated`, `recipient-withdrawn`, `recipient-pot-swept`, and more (see
[the reference](../reference.md)).

### Tokens not registered yet

```ts
// Every token made with a TipBack template: pending, registered, or rejected (with the reason)
await tipback.launches.candidates({ status: 'rejected' });

// A Creator's tokens that are not Launches yet, for a "My launches" page
await tipback.launches.pending({ creator: wallet });
```

## Cashback

```ts
const profile = await tipback.wallets.get(wallet);
// level, cumulativeTipAmount, maxLockAmount, nextLevel, totalCashback, locks counts, openLock

await tipback.locks.list({ wallet, state: 'settled' }); // open | settled | expired | closed
await tipback.locks.get(lockId);                        // lockId: "<openedTxHash>-<logIndex>"
```

## KOLs and live sessions

```ts
await tipback.kols.list({ sort: 'tips', window: '7d' });   // tax | cashback | launches | tips; 24h | 7d | all
await tipback.kols.get(squareUid);
await tipback.kols.lives(squareUid);                        // a KOL's Binance Square live sessions
await tipback.kols.liveAt(squareUid, { time: '2026-12-01T12:00:00Z' });
await tipback.lives.now();                                  // who is live right now
```

Binance Square profiles, for picking a KOL:

```ts
await tipback.square.kol({ url: 'https://www.binance.com/en/square/profile/cz' });
await tipback.square.profile('cz');
```

## ERC-20 helpers

Batched reads through the API, so a browser needs no RPC of its own. These send data, so call them server-side from
another site.

```ts
await tipback.erc20.metadata({ addresses: [token] });            // name, symbol, decimals
await tipback.erc20.balances({ token, holders: [wallet, other] }); // one token, many holders
```
