// The protocol's contract ABIs, `as const` so viem, wagmi and ethers v6 infer every call's types. Addresses change
// with each deployment: read them from `TipbackClient.deployment()` (or `cashbackConfig()`), never hard-code them.
export { cashbackAbi } from './cashback.abi.js';
export { feeSplitterAbi } from './fee-splitter.abi.js';
export { launchpadAbi } from './launchpad.abi.js';
export { openFourCoreAbi } from './openfour-core.abi.js';
export { xMoneyFeeAbi } from './xmoney-fee.abi.js';
export { xMoneyLaunchpadAbi } from './xmoney-launchpad.abi.js';
