import { describe, expect, it } from 'vitest';
import { createOnAccounts, viduKeys } from '@/lib/weechat/vidu-accounts.server';
import type { CreateResult, LiveTicket } from '@/lib/weechat/vidu.server';

const live = { liveId: 'l1' } as LiveTicket;
const empty: CreateResult = { ok: false, error: 'provider_balance' };

describe('three provider accounts used in order', () => {
  it('reads API 1, 2, 3 in order and keeps the place of a missing one', () => {
    expect(viduKeys({ VIDU_API_KEY: 'a', VIDU_API_KEY_3: 'c' })).toEqual(['a', '', 'c']);
  });

  it('stays on the first account while it has credits', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return { ok: true, live }; });
    expect(tried).toEqual(['a']);
    expect(out.account).toBe(1);
  });

  it('passes to the second, then the third, when credits run out', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return k === 'c' ? { ok: true, live } : empty; });
    expect(tried).toEqual(['a', 'b', 'c']);
    expect(out).toEqual({ result: { ok: true, live }, account: 3 });
  });

  it('does not change account for a refusal that is not about credits', async () => {
    const tried: string[] = [];
    const out = await createOnAccounts(['a', 'b', 'c'], async (k) => { tried.push(k); return { ok: false, error: 'avatar' }; });
    expect(tried).toEqual(['a']);
    expect(out.result).toEqual({ ok: false, error: 'avatar' });
  });

  it('reports exhausted credits when all three are empty', async () => {
    const out = await createOnAccounts(['a', 'b', 'c'], async () => empty);
    expect(out.result).toEqual(empty);
  });
});
