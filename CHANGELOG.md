# Changelog

## [0.2.2] - 2026-12-16

### Changed

- Regenerated from API 3.11.2 and the production contracts (`tips-launchpad-contracts@e706297`): the examples in
  the types' doc comments use the production addresses. The ABIs are unchanged.
- A pre-publish check refuses a package that holds a personal email address or a local path.

## [0.2.1] - 2026-12-16

### Changed

- Package metadata only: published under the project's own maintainer contact. No code change from 0.2.0.

## [0.2.0] - 2026-12-16

### Added

- `TipbackApiError.retryAfterSeconds`: on a `429`, how long the API asks to wait (its `Retry-After` header).
- `openFourCoreAbi` includes the `TokenCreated` event, to read a new token's address from its creation receipt.
- Full documentation: getting started, concepts, guides (reading data, creating a token, Cashback, X Money, Buyback &
  Burn), errors and rate limits, and a reference of every method. `SECURITY.md`.

### Changed

- The API now answers public reads from any site, so every read works from a browser anywhere.

## [0.1.0] - 2026-12-16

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
