import { describe, expect, it, vi } from 'vitest';

import { TipbackApiError, TipbackClient, cashbackAbi, feeSplitterAbi, launchpadAbi, openFourCoreAbi, xMoneyFeeAbi, xMoneyLaunchpadAbi } from './index.js';

const TOKEN = '0x8389967753cd41ecf934a546e137eed26879ffff';

/** A fetch that answers `status` with `body`, and records what it was asked. */
const fakeFetch = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  vi.fn(async (_url: URL | RequestInfo, _init?: RequestInit) => new Response(body === undefined ? '' : JSON.stringify(body), { status, statusText: status === 200 ? 'OK' : 'Error', headers }));

const lastCall = (fetch: ReturnType<typeof fakeFetch>) => {
  const [url, init] = fetch.mock.calls.at(-1)!;
  return { url: new URL(String(url)), init: init! };
};

describe('TipbackClient', () => {
  it('reads from the public API by default, with path and query parameters encoded', async () => {
    const fetch = fakeFetch({ items: [], total: 0 });
    const tipback = new TipbackClient({ fetch });

    await tipback.launches.list({ sort: 'pot', pageSize: 10, kol: 'CZ & co' });
    let { url, init } = lastCall(fetch);
    expect(url.origin).toBe('https://api.tipback.app');
    expect(url.pathname).toBe('/api/launches');
    expect(Object.fromEntries(url.searchParams)).toEqual({ sort: 'pot', pageSize: '10', kol: 'CZ & co' });
    expect(init.method).toBe('GET');

    await tipback.launches.trades(TOKEN, { side: 'buy' });
    ({ url } = lastCall(fetch));
    expect(url.pathname).toBe(`/api/launches/${TOKEN}/trades`);
    expect(url.searchParams.get('side')).toBe('buy');
  });

  it('uses a custom base URL, leaves out unset query values, and sends its own headers', async () => {
    const fetch = fakeFetch({ wallet: '0x1' });
    const tipback = new TipbackClient({ fetch, baseUrl: 'http://localhost:3000/', headers: { 'x-app': 'demo' } });

    await tipback.locks.list({ wallet: '0xabc', token: undefined });
    const { url, init } = lastCall(fetch);
    expect(url.href).toBe('http://localhost:3000/api/locks?wallet=0xabc');
    expect((init.headers as Record<string, string>)['x-app']).toBe('demo');
  });

  it('sends JSON bodies for POST routes', async () => {
    const fetch = fakeFetch({ status: 'indexed' });
    const tipback = new TipbackClient({ fetch });

    await tipback.txHint({ txHash: `0x${'ab'.repeat(32)}` } as never);
    const { url, init } = lastCall(fetch);
    expect(url.pathname).toBe('/api/tx-hint');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ txHash: `0x${'ab'.repeat(32)}` });
  });

  it('creates a token as multipart, with the session header and the image', async () => {
    const fetch = fakeFetch({ createArg: '0x01', signature: '0x02' });
    const tipback = new TipbackClient({ fetch });

    await tipback.fourMeme.createToken('session-1', { name: 'Tip Coin', symbol: 'TIP', taxBps: 300, vault: 'xmoney', xMoneyHandle: 'jenny', image: new Blob(['png'], { type: 'image/png' }), imageName: 'tip.png' });
    const { url, init } = lastCall(fetch);
    expect(url.pathname).toBe('/api/four-meme/tokens');
    expect((init.headers as Record<string, string>)['x-four-meme-session']).toBe('session-1');
    // No Content-Type of our own: fetch writes the multipart boundary.
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
    const form = init.body as FormData;
    expect(Object.fromEntries([...form.keys()].map((key) => [key, key === 'image' ? 'file' : form.get(key)]))).toEqual({
      name: 'Tip Coin',
      symbol: 'TIP',
      taxBps: '300',
      vault: 'xmoney',
      xMoneyHandle: 'jenny',
      image: 'file',
    });
    expect((form.get('image') as File).name).toBe('tip.png');
  });

  it('throws the API’s error code, status and message, never a bare failure', async () => {
    const tipback = new TipbackClient({ fetch: fakeFetch({ statusCode: 404, message: 'No such Launch', code: 'LAUNCH_NOT_FOUND' }, 404) });

    const error = (await tipback.launches.get(TOKEN).catch((caught: unknown) => caught)) as TipbackApiError;
    expect(error).toBeInstanceOf(TipbackApiError);
    expect(error).toMatchObject({ status: 404, code: 'LAUNCH_NOT_FOUND', message: 'No such Launch', path: `GET /api/launches/${TOKEN}` });
    expect(error.isRetryable).toBe(false);
  });

  it('joins validation messages, and marks rate limits and network failures retryable', async () => {
    const invalid = new TipbackClient({ fetch: fakeFetch({ statusCode: 400, message: ['pageSize must not be greater than 100', 'page must be a positive number'] }, 400) });
    await expect(invalid.launches.list({ pageSize: 500 })).rejects.toMatchObject({ status: 400, code: null, message: 'pageSize must not be greater than 100; page must be a positive number' });

    const limited = new TipbackClient({ fetch: fakeFetch({ message: 'Too many requests' }, 429, { 'Retry-After': '42' }) });
    const rateLimited = (await limited.stats().catch((caught: unknown) => caught)) as TipbackApiError;
    expect([rateLimited.isRateLimited, rateLimited.isRetryable, rateLimited.retryAfterSeconds]).toEqual([true, true, 42]);
    // No Retry-After: nothing to wait for but the caller's own backoff.
    expect(((await invalid.stats().catch((caught: unknown) => caught)) as TipbackApiError).retryAfterSeconds).toBeNull();

    const offline = new TipbackClient({
      fetch: vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    });
    await expect(offline.stats()).rejects.toMatchObject({ status: 0, isRetryable: true, path: 'GET /api/stats' });
  });

  it('times out a request that never answers', async () => {
    const hanging = vi.fn((_url: URL | RequestInfo, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))));
    const tipback = new TipbackClient({ fetch: hanging, timeoutMs: 20 });

    await expect(tipback.stats()).rejects.toMatchObject({ status: 0, message: 'GET /api/stats: timed out after 20 ms' });
  });

  it('exports every protocol ABI', () => {
    for (const abi of [launchpadAbi, cashbackAbi, feeSplitterAbi, xMoneyLaunchpadAbi, xMoneyFeeAbi, openFourCoreAbi]) {
      expect(abi.length).toBeGreaterThan(0);
    }
    const names = (abi: readonly { type: string; name?: string }[]) => abi.filter((item) => item.type === 'function').map((item) => item.name);
    expect(names(launchpadAbi)).toContain('registerLaunch');
    expect(names(cashbackAbi)).toEqual(expect.arrayContaining(['lock', 'settle', 'expire']));
    expect(names(xMoneyFeeAbi)).toContain('donate');
    expect(names(openFourCoreAbi)).toEqual(['createToken', 'buyByBudget', 'buy', 'sell']);
    expect(openFourCoreAbi.some((item) => item.type === 'event' && item.name === 'TokenCreated')).toBe(true);
  });
});
