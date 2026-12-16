# Cashback: Lock, tip, settle

Cashback pays people who tip a Binance Launch's KOL, out of the Launch's Tip Pot. It works for **Binance Launches** only
(`vault: 'binance'`).

```
Lock (on chain, with a BNB deposit) ─► Tip the KOL on Binance (USDT) ─► Prove the Tip (Primus) ─► Settle (on chain)
       reserves part of the Tip Pot          while the Lock is open          zkTLS, in the browser      Tip + 10% + deposit back
```

The examples use [viem](https://viem.sh) and the
[Primus zkTLS SDK](https://www.npmjs.com/package/@primuslabs/zktls-js-sdk).

```ts
import { createPublicClient, createWalletClient, custom, http, keccak256, stringToBytes } from 'viem';
import { bsc } from 'viem/chains';
import { TipbackClient, cashbackAbi, type Hex } from '@tipback/sdk';

const tipback = new TipbackClient();
const publicClient = createPublicClient({ chain: bsc, transport: http() });
const walletClient = createWalletClient({ chain: bsc, transport: custom(window.ethereum) });
const [wallet] = await walletClient.getAddresses();
const { contracts, chainId, deploymentId } = await tipback.deployment();
```

## The terms

```ts
const terms = await tipback.cashbackConfig();
```

| Field | Meaning |
| --- | --- |
| `cashbackRateBps` | Paid on top of every Tip: `1000` is 10% |
| `minTipAmount` | The smallest Tip, and the smallest Lock (USDT, 18 decimals) |
| `lockDeposit` | The BNB sent with every Lock, returned on Settle |
| `lockDurationSeconds` | How long a Lock stays open: 900 (15 minutes) |
| `dormantPeriodSeconds` | A Tip Pot with no Lock activity this long may be swept |
| `tiers` | The Levels: the cumulative Tips each needs, and the largest Lock it allows |

The terms are constants of contracts nothing can upgrade.

## 1. Open a Lock

Before opening, check the wallet and the pot:

```ts
const profile = await tipback.wallets.get(wallet);
// profile.openLock: one open Lock per wallet, across every Launch
// profile.maxLockAmount: the largest Lock its Level allows

const launch = await tipback.launches.get(token);
// launch.pot.available: what the Tip Pot can still reserve
```

A Lock of `lockAmount` reserves `lockAmount × (1 + cashbackRate)` of the Tip Pot: enough for a Tip of the whole Lock Amount
plus its Cashback. `lockAmount` must be between `minTipAmount` and the wallet's `maxLockAmount`.

```ts
const lockAmount = 10n * 10n ** 18n; // 10 USDT

const locked = await walletClient.writeContract({
  account: wallet,
  address: contracts.cashback as Hex,
  abi: cashbackAbi,
  functionName: 'lock',
  args: [launch.feeSplitter as Hex, lockAmount],
  value: BigInt(terms.lockDeposit), // exactly the deposit
});
await tipback.txHint({ txHash: locked }); // the Lock reads at once
```

## 2. Tip the KOL on Binance

While the Lock is open, the user tips the Launch's KOL (`launch.kolNickname`) on Binance, **in USDT**, at least
`minTipAmount` and at most `lockAmount`. The Lock closes at `expiresAt` (`profile.openLock.expiresAt`).

## 3. Prove the Tip

The user proves the newest row of their Binance Pay history with a **Primus** zkTLS attestation, in their own browser. Their
Binance cookies never leave it. The API only signs the Primus request, because Primus's app secret must stay server-side.

The user needs desktop Chrome with the Primus extension, logged in to Binance. Catch the "extension not installed" error and
link to the extension.

```ts
import { PrimusZKTLS } from '@primuslabs/zktls-js-sdk';

const { appId, templateId } = await tipback.primus.config(); // never hard-code them
const primus = new PrimusZKTLS();
await primus.init(appId);

const request = primus.generateRequestParams(templateId, wallet); // the wallet that holds the Lock
request.setAttMode({ algorithmType: 'proxytls' });
const requestStr = request.toJsonString();

// The wallet authorizes this exact request. UTF-8, LF separators, no trailing newline.
const message = [
  'Tips Reward Primus authorization v1',
  `chainId:${chainId}`,
  `deploymentId:${deploymentId}`,
  `appId:${appId.toLowerCase()}`,
  `requestHash:${keccak256(stringToBytes(requestStr))}`,
].join('\n');
const walletSignature = await walletClient.signMessage({ account: wallet, message });

const { signedRequestStr } = await tipback.primus.sign({ requestStr, walletSignature });
const attestation = await primus.startAttestation(signedRequestStr); // opens Binance in a new tab
```

Only the **newest** row of the history page can be proven: have the user filter the history to the Tip's day, so that the
Tip is the first row.

`primus.sign` answers:

| Code | Status | What to do |
| --- | --- | --- |
| `NO_OPEN_LOCK` | 409 | This wallet holds no open Lock: switch to the wallet that locked |
| `PRIMUS_SIGNATURE_INVALID` | 403 | The wallet signed something else: sign `message` exactly as built above |
| `PRIMUS_REQUEST_INVALID` | 400 | The request is stale (older than 10 minutes), for another template, or predates the Lock: build a new one |
| `PRIMUS_LOCK_QUOTA_EXCEEDED` | 429 | At most 5 different requests per Lock. Retry an already signed request instead of building another |

After a network failure, retry with the **same** `requestStr` and `walletSignature`: it uses no new slot of the 5.

## 4. Settle

Simulate first: the contract checks the attestation (the wallet, the request, the eight revealed fields, a `USDT` Tip to the
KOL inside the Lock's window), and each Binance transaction can be used only once.

```ts
const settle = {
  account: wallet,
  address: contracts.cashback as Hex,
  abi: cashbackAbi,
  functionName: 'settle',
  // Primus's Attestation is the contract's struct field for field, but types its addresses and bytes as `string` and
  // its times as `number`, where viem expects `0x…` and `bigint`. The values encode the same: only the type differs.
  args: [attestation as never],
} as const;

await publicClient.simulateContract(settle);
const settled = await walletClient.writeContract(settle);
await tipback.txHint({ txHash: settled });
```

The wallet receives the Tip plus the Cashback (in USDT) and its BNB deposit back. The Tip counts toward its Level.

## Expiry

A Lock not settled by `expiresAt` **expires**: its reservation goes back to the Tip Pot and **the whole deposit goes to the
protocol**. Anyone may call `expire(wallet)`; TipBack's keeper does it within a minute or so.

Opening the wallet's next Lock expires its overdue one first and gives that deposit back to the wallet.

## Reading Locks

```ts
await tipback.locks.list({ wallet, state: 'open' });    // open | settled | expired | closed
const [lock] = (await tipback.locks.list({ wallet, pageSize: 1 })).items;
if (lock) await tipback.locks.get(lock.lockId);          // settlement: tipAmount, cashback; expiry details
await tipback.wallets.get(wallet);                       // level, cumulativeTipAmount, totalCashback, depositForfeited
```
