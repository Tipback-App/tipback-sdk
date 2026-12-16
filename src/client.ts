import type { paths } from './generated/api.js';
import { Http, type JsonBodyOf, type QueryOf, type ResponseOf, type TipbackClientOptions } from './http.js';

type Opts = { signal?: AbortSignal };

/** The fields of `POST /api/four-meme/tokens`, with the image as a `Blob` (a browser `File` is one). */
export interface CreateTokenForm {
  name: string;
  /** 2–10 of A–Z and 0–9. */
  symbol: string;
  description?: string;
  website?: string;
  x?: string;
  telegram?: string;
  /** `binance` (default): attached to `kolUrl`'s KOL. `xmoney`: paid to `xMoneyHandle`. */
  vault?: 'binance' | 'xmoney';
  /** Required for `binance`: the KOL's Binance Square profile URL. */
  kolUrl?: string;
  /** Required for `xmoney`: the Recipient's X username with X Money enabled. */
  xMoneyHandle?: string;
  /** Buy and sell tax, basis points, within `fourMeme.config()`'s bounds. */
  taxBps: number;
  /** Dev Buy, BNB wei as a decimal string; `"0"` (default) for none. */
  devBuy?: string;
  /** PNG, JPEG, GIF, WebP or BMP, at most 5 MB. */
  image: Blob;
  /** The image's file name; a `File` carries its own. */
  imageName?: string;
}

/**
 * A client for the TipBack API: every public route, typed from the API's own OpenAPI document.
 *
 * ```ts
 * const tipback = new TipbackClient();
 * const { items } = await tipback.launches.list({ sort: 'pot', pageSize: 10 });
 * ```
 *
 * Reads need no key. Big numbers (token amounts, wei, USDT) are decimal strings: parse them with `BigInt`.
 */
export class TipbackClient {
  /** The HTTP layer, for a route this client has no method for yet: `tipback.http.request('GET', '/api/…')`. */
  readonly http: Http;

  constructor(options: TipbackClientOptions = {}) {
    this.http = new Http(options);
  }

  /** A GET of a route the API's document has: a mistyped route does not compile. */
  private get(template: keyof paths & string, path?: Record<string, string>, query?: object, options?: Opts) {
    return this.http.request<never>('GET', template, { path, query: query as Record<string, string>, signal: options?.signal });
  }

  // --- Protocol --------------------------------------------------------------

  /** Totals across every Launch: Tip Pots, Cashback paid, Tax and its split, protocol revenue. */
  stats(options?: Opts): Promise<ResponseOf<'/api/stats', 'get'>> {
    return this.get('/api/stats', undefined, undefined, options);
  }

  /** The service's status and version, and its workers'. */
  health(options?: Opts): Promise<ResponseOf<'/api/health', 'get'>> {
    return this.get('/api/health', undefined, undefined, options);
  }

  /** The contract addresses this API indexes (read them here, never hard-code them), the chain id and indexing state. */
  deployment(options?: Opts): Promise<ResponseOf<'/api/deployments/config', 'get'>> {
    return this.get('/api/deployments/config', undefined, undefined, options);
  }

  /** The chain this API reads (id, head). */
  chainInfo(options?: Opts): Promise<ResponseOf<'/api/chain/info', 'get'>> {
    return this.get('/api/chain/info', undefined, undefined, options);
  }

  /** The Cashback and Launch terms, read live from the contracts: rates, bounds, Lock deposit and duration, Level tiers, tax split, the Buyback Wallet, the X Money Vault. */
  cashbackConfig(options?: Opts): Promise<ResponseOf<'/api/cashback/config', 'get'>> {
    return this.get('/api/cashback/config', undefined, undefined, options);
  }

  // --- Launches --------------------------------------------------------------

  readonly launches = {
    /** Launches of both Vaults, filtered and sorted. */
    list: (query: QueryOf<'/api/launches', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches', 'get'>> =>
      this.get('/api/launches', undefined, query, options),
    /** One Launch: its token, KOL or handle, Tax totals, live pot, market. */
    get: (token: string, options?: Opts): Promise<ResponseOf<'/api/launches/{token}', 'get'>> => this.get('/api/launches/{token}', { token }, undefined, options),
    /** A Launch's trades, newest first. */
    trades: (token: string, query: QueryOf<'/api/launches/{token}/trades', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/{token}/trades', 'get'>> =>
      this.get('/api/launches/{token}/trades', { token }, query, options),
    /** A Launch's price candles. */
    ohlc: (token: string, query: QueryOf<'/api/launches/{token}/ohlc', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/{token}/ohlc', 'get'>> =>
      this.get('/api/launches/{token}/ohlc', { token }, query, options),
    /** What moved a Launch's pot: Distributes, donations, reservations, Cashback, sweeps. */
    potEvents: (token: string, query: QueryOf<'/api/launches/{token}/pot-events', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/{token}/pot-events', 'get'>> =>
      this.get('/api/launches/{token}/pot-events', { token }, query, options),
    /** An X Money Launch's payouts to its Recipient. */
    payouts: (token: string, query: QueryOf<'/api/launches/{token}/payouts', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/{token}/payouts', 'get'>> =>
      this.get('/api/launches/{token}/payouts', { token }, query, options),
    /** Tokens made with a TipBack template: waiting to be registered, registered, or refused (with the reason). */
    candidates: (query: QueryOf<'/api/launches/candidates', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/candidates', 'get'>> =>
      this.get('/api/launches/candidates', undefined, query, options),
    /** Tokens not yet Launches, for a creator's "My launches". */
    pending: (query: QueryOf<'/api/launches/pending', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/launches/pending', 'get'>> =>
      this.get('/api/launches/pending', undefined, query, options),
    /** Links a Binance Launch to its KOL's Square profile. */
    linkKol: (token: string, body: JsonBodyOf<'/api/launches/{token}/kol', 'post'>, options?: Opts): Promise<ResponseOf<'/api/launches/{token}/kol', 'post'>> =>
      this.http.request('POST', '/api/launches/{token}/kol', { path: { token }, json: body, signal: options?.signal }),
  };

  // --- Cashback --------------------------------------------------------------

  readonly locks = {
    /** Locks, filtered by wallet, token or state. */
    list: (query: QueryOf<'/api/locks', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/locks', 'get'>> => this.get('/api/locks', undefined, query, options),
    /** One Lock, by its id (`<openedTxHash>-<logIndex>`). */
    get: (lockId: string, options?: Opts): Promise<ResponseOf<'/api/locks/{lockId}', 'get'>> => this.get('/api/locks/{lockId}', { lockId }, undefined, options),
  };

  readonly wallets = {
    /** A wallet's Level, cumulative Tips, Cashback and Lock activity, and its open Lock. */
    get: (wallet: string, options?: Opts): Promise<ResponseOf<'/api/wallets/{wallet}', 'get'>> => this.get('/api/wallets/{wallet}', { wallet }, undefined, options),
  };

  /** Primus zkTLS: the app and template ids, and signing the attestation request a Settle proves a Tip with. */
  readonly primus = {
    config: (options?: Opts): Promise<ResponseOf<'/api/primus/config', 'get'>> => this.get('/api/primus/config', undefined, undefined, options),
    /** Signs a Primus attestation request (the app secret never leaves the server). */
    sign: (body: JsonBodyOf<'/api/primus/sign', 'post'>, options?: Opts): Promise<ResponseOf<'/api/primus/sign', 'post'>> =>
      this.http.request('POST', '/api/primus/sign', { json: body, signal: options?.signal }),
  };

  // --- KOLs and lives --------------------------------------------------------

  readonly kols = {
    list: (query: QueryOf<'/api/kols', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/kols', 'get'>> => this.get('/api/kols', undefined, query, options),
    get: (squareUid: string, options?: Opts): Promise<ResponseOf<'/api/kols/{squareUid}', 'get'>> => this.get('/api/kols/{squareUid}', { squareUid }, undefined, options),
    /** A KOL's Binance Square live sessions. */
    lives: (squareUid: string, query: QueryOf<'/api/kols/{squareUid}/lives', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/kols/{squareUid}/lives', 'get'>> =>
      this.get('/api/kols/{squareUid}/lives', { squareUid }, query, options),
    /** Whether a KOL was live at a moment. */
    liveAt: (squareUid: string, query: QueryOf<'/api/kols/{squareUid}/lives/at', 'get'>, options?: Opts): Promise<ResponseOf<'/api/kols/{squareUid}/lives/at', 'get'>> =>
      this.get('/api/kols/{squareUid}/lives/at', { squareUid }, query, options),
  };

  readonly lives = {
    list: (query: QueryOf<'/api/lives', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/lives', 'get'>> => this.get('/api/lives', undefined, query, options),
    /** Who is live right now. */
    now: (options?: Opts): Promise<ResponseOf<'/api/lives/now', 'get'>> => this.get('/api/lives/now', undefined, undefined, options),
  };

  /** Binance Square profiles, to pick a KOL when creating a Launch. */
  readonly square = {
    /** The KOL a Square profile URL names. */
    kol: (query: QueryOf<'/api/square/kol', 'get'>, options?: Opts): Promise<ResponseOf<'/api/square/kol', 'get'>> => this.get('/api/square/kol', undefined, query, options),
    profile: (username: string, options?: Opts): Promise<ResponseOf<'/api/square/profile/{username}', 'get'>> =>
      this.get('/api/square/profile/{username}', { username }, undefined, options),
    profileByUid: (squareUid: string, options?: Opts): Promise<ResponseOf<'/api/square/profile/by-uid/{squareUid}', 'get'>> =>
      this.get('/api/square/profile/by-uid/{squareUid}', { squareUid }, undefined, options),
  };

  // --- Buyback & Burn --------------------------------------------------------

  readonly buyback = {
    /** The Buyback Wallet: its balance and next purchase, what it received, spent and burned, and the Official Token. */
    summary: (options?: Opts): Promise<ResponseOf<'/api/buyback', 'get'>> => this.get('/api/buyback', undefined, undefined, options),
    /** Every purchase and burn of the Official Token, newest first. */
    history: (query: QueryOf<'/api/buyback/history', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/buyback/history', 'get'>> =>
      this.get('/api/buyback/history', undefined, query, options),
    purchases: (query: QueryOf<'/api/buyback/purchases', 'get'> = {}, options?: Opts): Promise<ResponseOf<'/api/buyback/purchases', 'get'>> =>
      this.get('/api/buyback/purchases', undefined, query, options),
  };

  // --- Token creation through Four.meme --------------------------------------

  /**
   * Creating a token: `nonce` → the creator's wallet signs `message` → `login` (a session, kept in memory only) →
   * `createToken` → send `OpenFourCore.createToken(createArg, signature)` from that same wallet → register it as a Launch
   * (`registerLaunch`, then `txHint`; or leave it to the keeper).
   */
  readonly fourMeme = {
    /** The template, its quote and tax bounds, the Launchpads and the image limits. */
    config: (options?: Opts): Promise<ResponseOf<'/api/four-meme/config', 'get'>> => this.get('/api/four-meme/config', undefined, undefined, options),
    nonce: (body: JsonBodyOf<'/api/four-meme/nonce', 'post'>, options?: Opts): Promise<ResponseOf<'/api/four-meme/nonce', 'post'>> =>
      this.http.request('POST', '/api/four-meme/nonce', { json: body, signal: options?.signal }),
    login: (body: JsonBodyOf<'/api/four-meme/login', 'post'>, options?: Opts): Promise<ResponseOf<'/api/four-meme/login', 'post'>> =>
      this.http.request('POST', '/api/four-meme/login', { json: body, signal: options?.signal }),
    /** Uploads the image and returns the signed `createArg` and `signature` for `OpenFourCore.createToken`. */
    createToken: (session: string, form: CreateTokenForm, options?: Opts): Promise<ResponseOf<'/api/four-meme/tokens', 'post'>> => {
      const data = new FormData();
      const { image, imageName, ...fields } = form;
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined && value !== null) data.append(key, String(value));
      }
      data.append('image', image, imageName ?? (image as Blob & { name?: string }).name ?? 'token-image');
      return this.http.request('POST', '/api/four-meme/tokens', { form: data, headers: { 'x-four-meme-session': session }, signal: options?.signal });
    },
  };

  // --- Freshness and helpers -------------------------------------------------

  /**
   * Reports a just-sent transaction (a `registerLaunch`, a Lock, a Settle, a donation) so its records read at once,
   * as tentative, instead of a few seconds later. Call again every second or two while `status` is `pending`.
   */
  txHint(body: JsonBodyOf<'/api/tx-hint', 'post'>, options?: Opts): Promise<ResponseOf<'/api/tx-hint', 'post'>> {
    return this.http.request('POST', '/api/tx-hint', { json: body, signal: options?.signal });
  }

  readonly erc20 = {
    /** Name, symbol and decimals of up to a batch of tokens. */
    metadata: (body: JsonBodyOf<'/api/chain/erc20/metadata', 'post'>, options?: Opts): Promise<ResponseOf<'/api/chain/erc20/metadata', 'post'>> =>
      this.http.request('POST', '/api/chain/erc20/metadata', { json: body, signal: options?.signal }),
    /** A wallet's balances of a batch of tokens. */
    balances: (body: JsonBodyOf<'/api/chain/erc20/balances', 'post'>, options?: Opts): Promise<ResponseOf<'/api/chain/erc20/balances', 'post'>> =>
      this.http.request('POST', '/api/chain/erc20/balances', { json: body, signal: options?.signal }),
  };
}
