import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOnAccounts, creditBalance, MIN_LIVE_CREDITS, readCreditBalance, viduKeys } from '@/lib/weechat/vidu-accounts.server';
import type { CreateResult, LiveTicket } from '@/lib/weechat/vidu.server';

const live = { liveId: 'l1' } as LiveTicket;
const empty: CreateResult = { ok: false, error: 'provider_balance' };
const funded = async () => 1000;
afterEach(() => vi.unstubAllGlobals());

describe('three provider accounts used in order', () => {
  it('reads API 1, 2, 3 in order and keeps the place of a missing one', () => {
    expect(viduKeys({ VIDU_API_KEY: 'a', VIDU_API_KEY_3: 'c' })).toEqual(['a', '', 'c']);
  });

  it('stays on the first account while it has credits', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return { ok: true, live }; }, funded);
    expect(tried).toEqual(['a']);
    expect(out.account).toBe(1);
  });

  it('passes to the second, then the third, when credits run out', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return k === 'c' ? { ok: true, live } : empty; }, funded);
    expect(tried).toEqual(['a', 'b', 'c']);
    expect(out).toEqual({ result: { ok: true, live }, account: 3 });
  });

  it('does not change account for a refusal that is not about credits', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return { ok: false, error: 'avatar' }; }, funded);
    expect(tried).toEqual(['a']);
    expect(out.result).toEqual({ ok: false, error: 'avatar' });
  });

  it('reports exhausted credits when all three are empty', async () => {
    const out = await createOnAccounts(['a', 'b', 'c'], async () => empty, funded);
    expect(out.result).toEqual(empty);
  });
});

describe('startup credit reserve', () => {
  it('skips the owner’s 3-credit account and opens only API 2 with 1000 credits', async () => {
    const attempt = vi.fn(async () => ({ ok: true as const, live }));
    const checked: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], attempt, async key => { checked.push(key); return key === 'a' ? 3 : 1000; });
    expect(checked).toEqual(['a', 'b']);
    expect(attempt).toHaveBeenCalledExactlyOnceWith('b');
    expect(out.account).toBe(2);
  });
  it('uses API 3 when both earlier accounts are below the reserve', async () => {
    const attempt = vi.fn(async () => ({ ok: true as const, live }));
    const out = await createOnAccounts(['a', 'b', 'c'], attempt, async key => key === 'c' ? 1000 : MIN_LIVE_CREDITS - 1);
    expect(attempt).toHaveBeenCalledExactlyOnceWith('c');
    expect(out.account).toBe(3);
  });
  it('allows the reserve boundary, but opens nothing when every account is below it', async () => {
    const attempt = vi.fn(async () => ({ ok: true as const, live }));
    expect((await createOnAccounts(['a'], attempt, async () => MIN_LIVE_CREDITS)).result.ok).toBe(true);
    attempt.mockClear();
    expect((await createOnAccounts(['a', 'b'], attempt, async () => 3)).result).toEqual(empty);
    expect(attempt).not.toHaveBeenCalled();
  });
  it('opens nothing when the balance cannot be confirmed', async () => {
    const attempt = vi.fn();
    const out = await createOnAccounts(['a', 'b'], attempt, async () => null);
    expect(out.result).toEqual({ ok: false, error: 'failed' });
    expect(attempt).not.toHaveBeenCalled();
  });
  it('counts credit pools once without counting concurrency or package detail twice', () => {
    expect(readCreditBalance({ remains: [{ type: 'metered', credit_remain: 1000 }, { type: 'test', credit_remain: 3 }, { type: 'concurrent', credit_remain: 9999 }], packages: [{ credit_remain: 1000 }] })).toBe(1003);
    expect(readCreditBalance({ remains: [] })).toBe(0);
    for (const body of [null, {}, { remains: [{ type: 'metered' }] }, { remains: [{ type: 'metered', credit_remain: -1 }] }]) expect(readCreditBalance(body)).toBeNull();
  });
  it('reads the provider without opening a paid stream and fails closed on HTTP errors', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ remains: [{ type: 'metered', credit_remain: 1000 }] })).mockResolvedValueOnce(new Response('{}', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await creditBalance('test-key')).toBe(1000);
    expect(fetchMock).toHaveBeenCalledWith('https://api.vidu.com/ent/v2/credits', expect.objectContaining({ headers: { Authorization: 'Token test-key' } }));
    expect(await creditBalance('test-key')).toBeNull();
  });
  it('does not add the Token prefix twice', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ remains: [] }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await creditBalance('Token test-key')).toBe(0);
    expect(fetchMock).toHaveBeenCalledWith('https://api.vidu.com/ent/v2/credits', expect.objectContaining({ headers: { Authorization: 'Token test-key' } }));
  });
});
