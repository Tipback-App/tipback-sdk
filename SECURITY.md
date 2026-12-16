# Security policy

## Reporting a vulnerability

Please report security issues **privately**, never in a public issue or pull request:

- Open a private report at
  [github.com/Tipback-App/tipback-sdk/security/advisories/new](https://github.com/Tipback-App/tipback-sdk/security/advisories/new).

Include what you found, how to reproduce it, and its impact. We acknowledge reports within a few working days and keep
you informed until a fix is released.

## Scope

This repository covers the TypeScript SDK. Reports about the TipBack API or the TipBack smart contracts are welcome
through the same channel.

## Handling secrets

The SDK needs no secret: every route it calls is public. Never pass a private key, a wallet seed or an API secret to
`TipbackClient`, and never put one in its `headers` option in browser code.
