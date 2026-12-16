# API reference

Every method returns a `Promise` and takes an optional last argument `{ signal?: AbortSignal }`. Response types are
`components['schemas'][…]` from the API's OpenAPI document. Lists take `page` (from 1, default 1) and `pageSize` (1–100,
default 10), and return `{ items, total }`.

- [`TipbackClient`](#tipbackclient)
- [Protocol](#protocol)
- [`launches`](#launches)
- [`locks`, `wallets`, `primus`](#cashback)
- [`kols`, `lives`, `square`](#kols-and-lives)
- [`buyback`](#buyback)
- [`fourMeme`](#fourmeme)
- [`txHint`, `erc20`](#freshness-and-helpers)
- [`http`](#http)
- [Types](#types)
- [Contract ABIs](#contract-abis)

## TipbackClient

```ts
const tipback = new TipbackClient({
  baseUrl: 'https://api.tipback.app', // the default
  fetch: globalThis.fetch,            // the default
  headers: {},                        // sent with every request
  timeoutMs: 15_000,                  // the default
});
```

Every option is optional: `new TipbackClient()` is enough.

## Protocol

| Method | Route | Returns |
| --- | --- | --- |
| `stats()` | `GET /api/stats` | `ProtocolStatsDto`: Launches, Tip Pots, Cashback paid, Tips settled, Tax and its split, protocol revenue |
| `cashbackConfig()` | `GET /api/cashback/config` | `CashbackConfigDto`: Cashback Rate, minimum Tip, Lock deposit and duration, Dormant period, Level tiers, tax bounds and split, Buyback Wallet, X Money terms |
| `deployment()` | `GET /api/deployments/config` | `DeploymentConfigDto`: `deploymentId`, `chainId`, `contracts` (`launchpad`, `cashback`, `xMoneyLaunchpad`, `fourMemeCore`) |
| `chainInfo()` | `GET /api/chain/info` | `ChainInfoDto` |
| `health()` | `GET /api/health` | `HealthDto`: service status and version |

## launches

| Method | Route | Returns |
| --- | --- | --- |
| `launches.list(query?)` | `GET /api/launches` | `LaunchPageDto` |
| `launches.get(token)` | `GET /api/launches/{token}` | `LaunchDetailDto` · 404 `LAUNCH_NOT_FOUND` |
| `launches.trades(token, query?)` | `GET /api/launches/{token}/trades` | `TradePageDto` |
| `launches.ohlc(token, query?)` | `GET /api/launches/{token}/ohlc` | `OhlcDto` |
| `launches.potEvents(token, query?)` | `GET /api/launches/{token}/pot-events` | `PotEventPageDto` |
| `launches.payouts(token, query?)` | `GET /api/launches/{token}/payouts` | `PayoutPageDto` (X Money Launches) |
| `launches.candidates(query?)` | `GET /api/launches/candidates` | `LaunchCandidatePageDto` |
| `launches.pending(query?)` | `GET /api/launches/pending` | `LaunchPendingPageDto` |
| `launches.linkKol(token, { url })` | `POST /api/launches/{token}/kol` | `LaunchDto` |

**`launches.list` query**

| Parameter | Values |
| --- | --- |
| `sort` | `newest` (default), `tax`, `cashback`, `pot`, `tips` |
| `vault` | `binance`, `xmoney` |
| `kol` | A KOL nickname |
| `kolUid` | A Binance Square profile id |
| `kolStatus` | `unbound`, `matching`, `renamed`, `missing` |
| `handle` | An X Money handle, exact, without `@` |
| `creator` | A Creator's address |
| `q` | Search: part of the name, symbol, KOL nickname or handle |
| `open` | `true`: the Tip Pot can back the smallest Lock now |
| `live` | `true`: the KOL is live on Binance Square now |
| `since` | ISO 8601: launched at or after |
| `minTips` | At least this many settled Locks |

**Other queries**

| Method | Parameters |
| --- | --- |
| `trades` | `side`: `buy`, `sell` |
| `ohlc` | `interval`: `1m`, `5m`, `15m`, `1h` (default), `4h`, `1d` · `from`, `to` · `limit` (default 500, at most 1000) |
| `potEvents` | `kind`: `distributed`, `swap-deferred`, `paid`, `pot-credited`, `protocol-claimed`, `buyback-claimed`, `reserved`, `released`, `cashback-paid`, `tip-pot-swept`, `donated`, `recipient-donated`, `recipient-withdrawn`, `recipient-pot-swept`, `tax-received`, `royalty` |
| `candidates` | `status`: `pending`, `registered`, `rejected` |
| `pending` | `creator`: an address |

## Cashback

| Method | Route | Returns |
| --- | --- | --- |
| `locks.list(query?)` | `GET /api/locks` | `LockPageDto`. Query: `wallet`, `token`, `state` (`open`, `settled`, `expired`, `closed`), `sort` (`opened`, `closed`) |
| `locks.get(lockId)` | `GET /api/locks/{lockId}` | `LockDto` · 404 `LOCK_NOT_FOUND`. `lockId` is `<openedTxHash>-<logIndex>` |
| `wallets.get(wallet)` | `GET /api/wallets/{wallet}` | `WalletProfileDto`: Level, cumulative Tips, `maxLockAmount`, next Level, totals, open Lock |
| `primus.config()` | `GET /api/primus/config` | `PrimusConfigDto`: `appId`, `templateId` |
| `primus.sign({ requestStr, walletSignature })` | `POST /api/primus/sign` | `PrimusSignResultDto`: `signedRequestStr`. See [the Cashback guide](guides/cashback.md#3-prove-the-tip) |

## KOLs and lives

| Method | Route | Returns |
| --- | --- | --- |
| `kols.list(query?)` | `GET /api/kols` | `KolPageDto`. Query: `sort` (`tax` default, `cashback`, `launches`, `tips`), `window` (`24h`, `7d`, `all` default) |
| `kols.get(squareUid)` | `GET /api/kols/{squareUid}` | `KolDto` · 404 `KOL_NOT_FOUND` |
| `kols.lives(squareUid, query?)` | `GET /api/kols/{squareUid}/lives` | `LiveSessionPageDto` |
| `kols.liveAt(squareUid, { time })` | `GET /api/kols/{squareUid}/lives/at` | `LiveAtDto`: whether the KOL was live at `time` (ISO 8601) |
| `lives.list(query?)` | `GET /api/lives` | `LiveFeedPageDto`. Query: `state` (`live`, `ended`) |
| `lives.now()` | `GET /api/lives/now` | `LiveNowDto`: who is live right now |
| `square.kol({ url })` | `GET /api/square/kol` | `SquareKolDto`: the KOL a Square profile URL names |
| `square.profile(username)` | `GET /api/square/profile/{username}` | `SquareProfileDto` |
| `square.profileByUid(squareUid)` | `GET /api/square/profile/by-uid/{squareUid}` | `SquareProfileDto` |

## buyback

| Method | Route | Returns |
| --- | --- | --- |
| `buyback.summary()` | `GET /api/buyback` | `BuybackDto`: the wallet, its balance and next purchase, totals, the Official Token |
| `buyback.history(query?)` | `GET /api/buyback/history` | `BuybackHistoryDto`: every purchase and burn, newest first |
| `buyback.purchases(query?)` | `GET /api/buyback/purchases` | `BuybackPurchasePageDto` |

## fourMeme

| Method | Route | Returns |
| --- | --- | --- |
| `fourMeme.config()` | `GET /api/four-meme/config` | `FourMemeConfigDto`: `core`, tax bounds, `createFee`, image limits, templates |
| `fourMeme.nonce({ wallet })` | `POST /api/four-meme/nonce` | `FourMemeNonceDto`: `nonce`, `message` to sign |
| `fourMeme.login({ wallet, signature, nonce })` | `POST /api/four-meme/login` | `FourMemeLoginDto`: `session`, `expiresAt` |
| `fourMeme.createToken(session, form)` | `POST /api/four-meme/tokens` | `FourMemeTokenDto`: `createArg`, `signature`, `value`, `validUntil`, `kolNickname`, `xMoneyHandle` |

`form` (`CreateTokenForm`): `name`, `symbol`, `taxBps`, `image` (a `Blob` or `File`), and optionally `description`,
`website`, `x`, `telegram`, `vault` (`binance` or `xmoney`), `kolUrl` (`binance`), `xMoneyHandle` (`xmoney`), `devBuy`
(BNB wei), `imageName`. See [Creating a token](guides/creating-a-token.md).

## Freshness and helpers

| Method | Route | Returns |
| --- | --- | --- |
| `txHint({ txHash })` | `POST /api/tx-hint` | `TxHintResultDto`: `status` (`indexed`, `pending` — call again in a second or two — or `ignored`: nothing TipBack indexes), `handled` |
| `erc20.metadata({ addresses })` | `POST /api/chain/erc20/metadata` | `name`, `symbol`, `decimals` per address |
| `erc20.balances({ token, holders })` | `POST /api/chain/erc20/balances` | a balance per holder |

## http

`tipback.http.request(method, route, options)` calls any route the API documents. `route` is typed: a route the API does
not have does not compile.

```ts
const launch = await tipback.http.request('GET', '/api/launches/{token}', {
  path: { token },
  signal: AbortSignal.timeout(5_000), // optional
});
```

## Types

```ts
import type { components, paths, QueryOf, ResponseOf, JsonBodyOf, Hex } from '@tipback/sdk';

type Launch = components['schemas']['LaunchDetailDto'];
type LaunchQuery = QueryOf<'/api/launches', 'get'>;
type LaunchPage = ResponseOf<'/api/launches', 'get'>;
type SignBody = JsonBodyOf<'/api/primus/sign', 'post'>;
```

`Hex` is `` `0x${string}` ``, the type viem and wagmi expect for addresses, hashes and calldata.

## Contract ABIs

```ts
import { cashbackAbi, feeSplitterAbi, launchpadAbi, openFourCoreAbi, xMoneyFeeAbi, xMoneyLaunchpadAbi } from '@tipback/sdk/abis';
```

The same names are exported from `@tipback/sdk`.

| ABI | Contract | Address | Main functions |
| --- | --- | --- | --- |
| `launchpadAbi` | BinanceLaunchpad | `deployment().contracts.launchpad` | `registerLaunch`, `validateLaunch`, `launches`, `sweepOrphanPot` |
| `xMoneyLaunchpadAbi` | XMoneyLaunchpad | `deployment().contracts.xMoneyLaunchpad` | `registerLaunch`, `validateLaunch`, `launches`, `sweepOrphanPot` |
| `cashbackAbi` | BinanceCashback | `deployment().contracts.cashback` | `lock`, `settle`, `expire`, `isLockExpired`, `sweepDormantPot` |
| `feeSplitterAbi` | A Binance Launch's Fee Splitter | `launches.get(token).feeSplitter` | `distribute`, `tipPot`, `donate(amount)` (USDT) |
| `xMoneyFeeAbi` | An X Money Launch's Fee Splitter | `launches.get(token).feeSplitter` | `distribute`, `recipientPot`, `donate()` (BNB) |
| `openFourCoreAbi` | Four.meme's OpenFour Core | `fourMeme.config().core` | `createToken`, `buyByBudget`, `buy`, `sell`; event `TokenCreated` |

Read addresses from the API every time: they change when TipBack redeploys its contracts.
