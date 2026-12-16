# Creating a token

A TipBack Launch starts as a token created on Four.meme with one of TipBack's templates. Four.meme signs a creation only
for the wallet logged in to it, so **the Creator's own wallet** creates the token. The API handles everything else:
logging in to Four.meme (keeping its access token server-side), uploading the image, and having Four.meme sign the
creation with TipBack's terms.

The Creator signs one message and sends two transactions:

```
nonce ─► wallet signs ─► login ─► createToken (form + image) ─► OpenFourCore.createToken ─► Launchpad.registerLaunch
         (message)                                              (transaction 1)             (transaction 2, optional)
```

The examples use [viem](https://viem.sh). Any library that signs messages and sends transactions works the same way.

```ts
import { createPublicClient, createWalletClient, custom, http, parseEventLogs } from 'viem';
import { bsc } from 'viem/chains';
import { TipbackClient, launchpadAbi, openFourCoreAbi, type Hex } from '@tipback/sdk';

const tipback = new TipbackClient();
const publicClient = createPublicClient({ chain: bsc, transport: http() });
const walletClient = createWalletClient({ chain: bsc, transport: custom(window.ethereum) });
const [account] = await walletClient.getAddresses();
```

## 1. Read the terms

```ts
const config = await tipback.fourMeme.config();
// core: OpenFour Core's address · minTaxRateBps / maxTaxRateBps: the tax bounds
// createFee: Four.meme's creation fee (BNB wei) · imageTypes / imageMaxBytes: what the image may be
```

## 2. Log in to Four.meme

```ts
const { nonce, message } = await tipback.fourMeme.nonce({ wallet: account });
const signature = await walletClient.signMessage({ account, message }); // sign `message` exactly
const { session, expiresAt } = await tipback.fourMeme.login({ wallet: account, signature, nonce });
```

Keep `session` **in memory only**, never in `localStorage`. It lasts an hour and creates tokens for this wallet only: if
the connected wallet changes, log in again.

## 3. Prepare the creation

A **Binance Launch** is attached to a KOL's Binance Square profile:

```ts
const created = await tipback.fourMeme.createToken(session, {
  vault: 'binance',
  name: 'Funds Are SAFU',
  symbol: 'SAFU',                 // 2–10 of A–Z and 0–9
  description: 'Stay SAFU',       // optional, at most 280 characters
  taxBps: 300,                    // 3%, within the config's bounds; buy and sell tax are equal
  kolUrl: 'https://www.binance.com/en/square/profile/cz',
  image: file,                    // a File or Blob: PNG, JPEG, GIF, WebP or BMP, at most 5 MB
  devBuy: '0',                    // optional: BNB wei the Creator buys at creation
});
```

An **X Money Launch** pays its pot to an X Money user instead:

```ts
const created = await tipback.fourMeme.createToken(session, {
  vault: 'xmoney',
  name: 'Jenny Coin',
  symbol: 'JENNY',
  taxBps: 100,
  xMoneyHandle: 'jenny',          // the X username with X Money enabled: "@jenny" and "https://x.com/jenny" work too
  image: file,
});
```

The answer holds the signed creation (`createArg`, `signature`), the BNB to send (`value`), when the signature expires
(`validUntil`), and what was written into the token (`kolNickname`, `xMoneyHandle`).

> **Check what you got.** For a Binance Launch, compare `created.kolNickname` with the nickname the Creator confirmed (a
> KOL may have just renamed). If it differs, stop and ask again. For an X Money Launch, show `created.xMoneyHandle`.

Every field TipBack's Launchpad checks is encoded by the API, and the API checks Four.meme's signed creation against the
request before answering.

## 4. Create the token on chain

```ts
const request = {
  account,
  address: config.core as Hex,
  abi: openFourCoreAbi,
  functionName: 'createToken',
  args: [created.createArg as Hex, created.signature as Hex],
  value: BigInt(created.value),   // never add it up yourself
} as const;

await publicClient.simulateContract(request);
const hash = await walletClient.writeContract(request);
await tipback.txHint({ txHash: hash }); // the token shows in launches.pending() at once
```

**Send at once:** Four.meme's signature lasts about three minutes (`validUntil`). Past it, `createToken` reverts with
`CoreErrRequestExpired`. Prepare the creation again (step 3) and send the new one.

## 5. Register the Launch

Read the new token from the receipt, then register it with its Vault's Launchpad:

```ts
const receipt = await publicClient.waitForTransactionReceipt({ hash });
const [{ args }] = parseEventLogs({ abi: openFourCoreAbi, eventName: 'TokenCreated', logs: receipt.logs });
const token = args.token;

const { contracts } = await tipback.deployment();
// Both Launchpads have the same `validateLaunch(token)` and `registerLaunch(token)`: one ABI, the Vault's address.
const launchpad = {
  address: (created.vault === 'xmoney' ? contracts.xMoneyLaunchpad : contracts.launchpad) as Hex,
  abi: launchpadAbi,
};

await publicClient.readContract({ ...launchpad, functionName: 'validateLaunch', args: [token] }); // reverts with the reason
const registered = await walletClient.writeContract({ ...launchpad, account, functionName: 'registerLaunch', args: [token] });
await tipback.txHint({ txHash: registered }); // readable at once as a tentative Launch
```

A revert with `AlreadyLaunched` means the token is a Launch already: treat it as success.

**This step is optional.** TipBack's keeper registers any valid token that is still unregistered two minutes after its
creation. It is only there for a Creator who wants the Launch at once.

## Showing progress

While the token is not a Launch yet, `launches.pending({ creator })` lists it:

| State | Show |
| --- | --- |
| `registrable: null` | "Checking…" (seconds after creation) |
| `registrable: true` | "Register" |
| `registerTxHash` set, or `registrable: false` with no `rejection` | "Registering…": it is on its way to being a Launch |
| `registrable: false` with a `rejection` | It can never be a Launch; show the reason (`TaxRateOutOfBounds`, …) |

Show the Launch as soon as `launches.get(token)` answers.

## Errors

| Code | Status | What to do |
| --- | --- | --- |
| `FOUR_MEME_BAD_SIGNATURE` | 401 | The wallet signed something else: sign `message` exactly |
| `FOUR_MEME_SESSION_REQUIRED`, `FOUR_MEME_SESSION_EXPIRED` | 401 | Log in again (step 2), then resend the form |
| `INVALID_IMAGE`, `INVALID_TAX_RATE`, `INVALID_SQUARE_URL`, `INVALID_XMONEY_HANDLE` | 400 | Fix the field |
| `SQUARE_PROFILE_NOT_FOUND` | 404 | The KOL's profile URL leads nowhere |
| `KOL_NO_NICKNAME` | 422 | The Square profile has no nickname to attach |
| `FOUR_MEME_REJECTED` | 422 | Four.meme refused the request; `message` says why |
| `FOUR_MEME_WALLET_LIMIT` | 429 | At most 10 creation attempts per wallet per hour |
| `FOUR_MEME_CREATE_ARG_MISMATCH` | 502 | Four.meme signed something other than requested: nothing to send. Try again |
| `UPSTREAM_FAILED` | 502 | Four.meme or the chain did not answer: retry later |

`nonce`, `login` and `createToken` answer cross-origin only on TipBack's own sites. From another site, call them from your
server and pass the session along.
