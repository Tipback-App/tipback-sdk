# Buyback & Burn

The **Buyback Wallet** receives 25% of every Distribute and every swept pot, in BNB. TipBack's backend holds its key. Every
10 minutes at most, it spends 1% of the wallet's BNB (at least 0.001 BNB) buying the platform's **Official Token**, then
sends every Official Token the wallet holds to `0x…dEaD`, burning it.

The purchases happen off-chain from the contracts' point of view. Nothing on chain bounds or proves them, so this data
lets anyone check them: every purchase and burn is a transaction on BNB Chain.

## Summary

```ts
const buyback = await tipback.buyback.summary();
```

| Field | |
| --- | --- |
| `address` | The Buyback Wallet (also `cashbackConfig().buybackWallet`) |
| `live.balance` | Its BNB now (wei) |
| `live.officialToken` | The token it buys; null until one is set |
| `live.nextBuyAmount`, `live.nextBuyAt` | The next purchase: how much BNB, and from when |
| `totals.receivedBnb` | Everything it received from Launches and sweeps |
| `totals.spentBnb`, `totals.purchases` | What it spent buying, in how many purchases |
| `totals.burned` | Official Tokens it burned |
| `token` | The Official Token: `name`, `symbol`, `totalSupply`, `burned` (held by `0x…dEaD`), `burnedBps` (share of supply) |

## History

```ts
const { items } = await tipback.buyback.history({ pageSize: 20 });
// each: kind (buyback | burn), tokensWei, bnbWei (spent, "0" for a burn), route (curve | v2), tx, at (unix ms)
```

`buyback.purchases()` lists the purchases alone, with their route.

The wallet buys on Four.meme's bonding curve while the token trades there, and on PancakeSwap V2 once it has migrated.
