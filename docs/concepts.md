# Concepts

TipBack's contracts are immutable: every term below is fixed in code and readable live with
`tipback.cashbackConfig()`. The SDK uses the contracts' own vocabulary.

## Launch

A **Launch** is a token created on Four.meme with one of TipBack's templates, then registered with a TipBack
**Launchpad**. All of its trading tax reaches its own **Fee Splitter**, a small contract that holds its pot.

A token made with a TipBack template that the Launchpad refuses (a tax outside the bounds, the wrong quote asset, …)
never becomes a Launch. Its Fee Splitter is an **Orphan Splitter**, and its pot goes to the Buyback Wallet.
`launches.candidates()` lists every token with a TipBack template, whether it registered, and why it was refused.

## Two Vaults

Every Launch belongs to one of two **Vaults**, written as `vault` on every Launch:

| | Binance Vault (`binance`) | X Money Vault (`xmoney`) |
| --- | --- | --- |
| Attached to | a Binance Square KOL (`kolNickname`) | an X Money user (`xMoneyHandle`) |
| Its pot | the **Tip Pot**, in USDT | the **Recipient Pot**, in BNB |
| Spent on | Cashback to the KOL's tippers | payouts to the X Money user |
| Locks, Cashback, Levels | yes | no |

## Tax and Distribute

Buyers and sellers pay a tax of 1–10% on every trade, set by the Creator when the token is made. Four.meme sends it to
the Launch's Fee Splitter as BNB. A **Distribute** splits what has arrived:

| Share | Goes to |
| --- | --- |
| 10% | the protocol |
| 25% | the **Buyback Wallet**, in BNB |
| 65% | the Launch's pot: swapped to USDT into the Tip Pot (Binance), or kept as BNB in the Recipient Pot (X Money) |

Anyone may call `distribute()`. TipBack's keeper does it whenever enough tax is waiting. A swap the price guard refuses
waits in `pendingSwap` and is retried.

## Lock, Tip, Cashback

Cashback is how a Tip Pot reaches people:

1. A wallet opens a **Lock** on a Launch: it reserves part of the Tip Pot for 15 minutes, for a small BNB **deposit**.
2. The user **tips** the Launch's KOL on Binance, in USDT, while the Lock is open.
3. The user proves the Tip with a **Primus** zkTLS attestation and **settles**. The wallet receives the Tip back, plus the
   **Cashback Rate** (10%), plus its deposit.

A Lock not settled in time **expires**: its reservation returns to the Tip Pot and the deposit goes to the protocol. See
[the Cashback guide](guides/cashback.md).

## Level

Every settled Tip counts toward the wallet's cumulative Tips. Higher cumulative Tips raise the wallet's **Level**, which
raises the largest Lock it may open (`maxLockAmount`). `wallets.get(wallet)` shows a wallet's Level and next tier.

## Dormant Pots and sweeps

A Tip Pot with no Lock activity for 14 days (`dormantAt`), and no Lock open, is **Dormant**. Anyone may then **sweep**
it: it is swapped to BNB and sent to the Buyback Wallet. Orphan Splitters may be swept at any time. TipBack's keeper does
both.

## X Money payouts

An X Money Launch's Recipient Pot is paid to its X Money handle by TipBack's backend. It withdraws the pot, turns it into
USDC, and lists it on Peer, where a buyer pays the Recipient in dollars on X Money. See
[X Money Launches](guides/x-money.md).

## Buyback & Burn

The **Buyback Wallet** receives 25% of every Distribute and every sweep. On a schedule, it buys the platform's
**Official Token** and burns everything it bought. See [Buyback & Burn](guides/buyback.md).

## Freshness

The API indexes the chain a few seconds behind its head, after a few confirmations. A transaction you just sent shows
up at once if you report it with `txHint` (see [Creating a token](guides/creating-a-token.md#5-register-the-launch)).
