# Changelog

## [0.1.0] - Unreleased

### Added

- `TipbackClient`: every public route of the TipBack API (3.10.x), typed from its OpenAPI document. Launches,
  candidates and pending tokens, trades, candles, pot events, payouts; Locks and wallets; KOLs, lives and Square
  profiles; the Buyback & Burn; stats, terms and deployment; Primus signing; tx-hints; ERC-20 helpers.
- Token creation through Four.meme: `fourMeme.nonce`, `login` and `createToken` (multipart, with the image).
- `TipbackApiError` with the API's `code`, `status`, `isRetryable` and `isRateLimited`.
- ESM and CommonJS builds, with types for every TypeScript module resolution (`bundler`, `node16`, `node10`).
- `Hex`: the `0x`-prefixed string type viem and wagmi expect, for the API's addresses, hashes and calldata.
- Contract ABIs (`@tipback/sdk/abis`): BinanceLaunchpad, BinanceCashback, BinanceFee, XMoneyLaunchpad, XMoneyFee, and
  OpenFour Core's `createToken`, `buyByBudget`, `buy` and `sell`.
