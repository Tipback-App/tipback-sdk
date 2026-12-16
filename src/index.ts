export { TipbackClient, type CreateTokenForm } from './client.js';
export { TipbackApiError } from './errors.js';
/** A `0x`-prefixed hex string: the API's addresses, hashes and calldata, as viem and wagmi type them. */
export type Hex = `0x${string}`;
export { DEFAULT_BASE_URL, Http, type JsonBodyOf, type QueryOf, type RequestOptions, type ResponseOf, type TipbackClientOptions } from './http.js';
export * from './abis/index.js';
/** Every request and response shape of the API, as its OpenAPI document defines it (`components['schemas']['LaunchDetailDto']`, …). */
export type { components, paths } from './generated/api.js';
