// OpenFourCore (Four.meme's launch engine), the functions a TipBack frontend calls. Written by hand: each selector was
// checked against mined BSC mainnet transactions to the Core (createToken 0x519ebb10, buy 0x247d525e, sell 0x8bfc7764,
// buyByBudget 0x995ee6da). The Core's address: `core` in `TipbackClient.fourMeme.config()`, or `contracts.fourMemeCore` in `deployment()`.

export const openFourCoreAbi = [
  {
    // Creates the token with the `createArg` and `signature` that `TipbackClient.fourMeme.createToken` returns, sent
    // from the wallet that logged in; `value` covers Four.meme's creation fee plus any Dev Buy.
    type: 'function',
    name: 'createToken',
    stateMutability: 'payable',
    inputs: [
      { name: 'createArg', type: 'bytes' },
      { name: 'signature', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    // Spends up to `maxPayAmount` BNB (sent as value) on as many tokens as it buys, reverting below `minAmountOut`.
    type: 'function',
    name: 'buyByBudget',
    stateMutability: 'payable',
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'maxPayAmount', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
      { name: 'options', type: 'uint256' },
      { name: 'proof', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    // Buys exactly `amount` tokens, paying at most `maxPayAmount` BNB (sent as value).
    type: 'function',
    name: 'buy',
    stateMutability: 'payable',
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'maxPayAmount', type: 'uint256' },
      { name: 'options', type: 'uint256' },
      { name: 'proof', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    // Sells `amount` tokens for at least `minReceive` BNB (approve the Core for the token first).
    type: 'function',
    name: 'sell',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'minReceive', type: 'uint256' },
      { name: 'options', type: 'uint256' },
      { name: 'proof', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    // Emitted by `createToken`: read the new token's address (`token`) from the creation's receipt. Topic 0x7dae4dcd…,
    // checked against mainnet creations.
    type: 'event',
    name: 'TokenCreated',
    anonymous: false,
    inputs: [
      { name: 'requestId', type: 'uint256', indexed: false },
      { name: 'presetId', type: 'uint256', indexed: true },
      { name: 'creator', type: 'address', indexed: true },
      { name: 'token', type: 'address', indexed: true },
      { name: 'name', type: 'string', indexed: false },
      { name: 'symbol', type: 'string', indexed: false },
      { name: 'maxSupply', type: 'uint256', indexed: false },
      { name: 'saleAmount', type: 'uint256', indexed: false },
      { name: 'raiseAmount', type: 'uint256', indexed: false },
      { name: 'initialPrice', type: 'uint256', indexed: false },
      { name: 'quoteAsset', type: 'address', indexed: false },
      { name: 'vault', type: 'address', indexed: false },
      { name: 'curveModule', type: 'address', indexed: false },
      { name: 'tradeModule', type: 'address', indexed: false },
      { name: 'migrateModule', type: 'address', indexed: false },
      { name: 'customData', type: 'address', indexed: false },
      { name: 'tokenModule', type: 'address', indexed: false },
      { name: 'tokenMetaUri', type: 'string', indexed: false },
      { name: 'flags', type: 'uint256', indexed: false },
      { name: 'encodedTags', type: 'bytes', indexed: false },
    ],
  },
] as const;
