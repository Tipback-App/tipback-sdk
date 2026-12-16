# X Money Launches

An **X Money Launch** (`vault: 'xmoney'`) is attached to an X Money user (`xMoneyHandle`) instead of a KOL. 65% of its
tax stays as BNB in its **Recipient Pot**, and TipBack pays the pot to the user in dollars, on X Money. It has no Locks
and no Cashback.

```ts
const { items } = await tipback.launches.list({ vault: 'xmoney', handle: 'jenny' });
const launch = await tipback.launches.get(items[0].token);

launch.xMoneyHandle;               // "jenny"
launch.recipientPot?.recipientPot; // BNB wei, as the chain shows it now
launch.totals.toRecipientPotBnb;   // lifetime: tax that reached the pot
launch.totals.recipientDonatedBnb; // lifetime: donations
launch.totals.recipientWithdrawnBnb; // lifetime: what payouts took
```

## Donating

Anyone can add BNB to an X Money Launch's Recipient Pot. All of it goes to the pot, with no split:

```ts
import { xMoneyFeeAbi, type Hex } from '@tipback/sdk';

const hash = await walletClient.writeContract({
  account,
  address: launch.feeSplitter as Hex,
  abi: xMoneyFeeAbi,
  functionName: 'donate',
  value: 20_000_000_000_000_000n, // 0.02 BNB
});
await tipback.txHint({ txHash: hash });
```

`donate` reverts with `NotLaunched` before the token is registered, or on an Orphan Splitter. BNB sent by a plain transfer
counts as tax instead: the next Distribute splits it.

## Payouts

TipBack's backend pays each Recipient Pot to its handle:

1. Once the pot is worth at least 10 USD, it withdraws the pot (a `recipient-withdrawn` pot event).
2. It turns the BNB into USDC on Base.
3. It lists the USDC on Peer, a little under market price. A buyer pays the Recipient in dollars on X Money, proves the
   payment to Peer, and takes the USDC.
4. An order still unfilled after 14 days is withdrawn. What is left goes back to BNB and to the Buyback Wallet.

A handle is paid as the X username it names: `@Jenny` and `jenny` are the same Recipient. A handle no X username can be
read from (letters, digits and `_`, at most 15) can never be paid: its pot goes to the Buyback Wallet
(`destination: 'buyback'`).

```ts
const { items: payouts } = await tipback.launches.payouts(token);
```

| Field | |
| --- | --- |
| `status` | See below |
| `destination` | `recipient`, or `buyback` for a handle that can never be paid |
| `bnbAmount` | BNB withdrawn from the pot (wei) |
| `usdcAmount` | USDC it became on Base (6 decimals) |
| `paidUsdc` | What buyers paid the Recipient for |
| `deposits[]` | Each Peer listing: `amount`, `spreadBps` (under market), `depositedAt`, `timeoutAt`, `filled`, `fills[]` |
| `deposits[].fills[]` | Each buyer: `status`, `amount`, `fiatPaidCents` (dollars the Recipient got), `paidAt` |

### Payout status

| Status | Meaning |
| --- | --- |
| `withdrawing`, `withdrawn` | Taking the pot's BNB |
| `routing`, `routed` | Turning it into USDC on Base |
| `depositing`, `awaiting-buyer` | Listed on Peer, waiting for buyers |
| `paid` | Buyers paid the Recipient |
| `returning`, `unwinding`, `unwound` | An unfilled order is being withdrawn and turned back into BNB |
| `bought-back` | The BNB reached the Buyback Wallet: an unfilled remainder, or a handle that can never be paid |
| `expired` | Closed with an unfilled remainder too small to route back (dust) |
| `abandoned` | The withdrawal never landed: nothing moved |
| `failed` | Money is held while a TipBack operator looks at it |
| `resolved` | An operator settled it by hand |

## Creating an X Money Launch

Create the token with `vault: 'xmoney'` and the Recipient's handle. See
[Creating a token](creating-a-token.md#3-prepare-the-creation).
