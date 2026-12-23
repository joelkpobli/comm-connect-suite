import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commissionXOF, discountedXOF, earnsCommission, normalizeCode, REFERRAL_PROMO } from '@/lib/weechat/affiliate';
import { recordCommission, referralDiscountApplies } from '@/lib/weechat/affiliate.server';
import { findItem } from '@/lib/weechat/catalog';

vi.mock('@/lib/weechat/payment-log.server', () => ({ logCheckout: vi.fn() }));

type Row = Record<string, unknown>;
/** Minimal in-memory stand-in for the tables the affiliate rules read and write. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    const rows = (tables[name] ??= []);
    const query = (filters: [string, unknown][], like: [string, string][]) => {
      const match = () => rows.filter(r => filters.every(([k, v]) => r[k] === v) && like.every(([k, p]) => String(r[k]).startsWith(p.replace('%', ''))));
      const q = {
        eq: (k: string, v: unknown) => query([...filters, [k, v]], like),
        like: (k: string, p: string) => query(filters, [...like, [k, p]]),
        maybeSingle: async () => ({ data: match()[0] ?? null, error: null }),
        then: (ok: (v: { count: number; data: Row[]; error: null }) => unknown) => Promise.resolve({ count: match().length, data: match(), error: null }).then(ok),
      };
      return q;
    };
    return {
      select: () => query([], []),
      insert: async (row: Row) => {
        if (name === 'affiliate_commissions' && rows.some(r => r['referred_user_id'] === row['referred_user_id'] || r['reference'] === row['reference'])) return { error: { code: '23505', message: 'duplicate' } };
        rows.push(row); return { error: null };
      },
    };
  };
  return { from } as never;
}
const referred = () => ({ referrals: [{ referred_user_id: 'buyer', affiliate_user_id: 'partner' }], affiliates: [{ user_id: 'partner', status: 'approved' }] } as Record<string, Row[]>);
const starter = findItem('starter')!, camera = findItem('camera-license')!;

describe('affiliate rules', () => {
  it('pays 20 % of what the buyer paid and gives the referral 5 % off', () => {
    expect(discountedXOF(12900)).toBe(12255);
    expect(commissionXOF(12255)).toBe(2451);
    expect(discountedXOF(3900)).toBe(3705);
  });

  it('never pays or discounts the camera licence', async () => {
    expect(earnsCommission('camera-license')).toBe(false);
    const t = referred(); const db = fakeDb(t);
    expect(await referralDiscountApplies(db, 'buyer', 'camera-license')).toBe(false);
    await recordCommission(db, camera, 'buyer', 'sebpay:cam', 10000);
    expect(t['affiliate_commissions'] ?? []).toHaveLength(0);
    // The buyer stays attached: their first pack afterwards still pays the partner.
    await recordCommission(db, starter, 'buyer', 'sebpay:1', 12255);
    expect(t['affiliate_commissions']).toHaveLength(1);
  });

  it('pays once per referred buyer, on the first pack only', async () => {
    const t = referred(); const db = fakeDb(t);
    await recordCommission(db, starter, 'buyer', 'sebpay:1', 12255);
    await recordCommission(db, starter, 'buyer', 'sebpay:1', 12255);
    await recordCommission(db, findItem('standard')!, 'buyer', 'sebpay:2', 31900);
    expect(t['affiliate_commissions']).toEqual([expect.objectContaining({ affiliate_user_id: 'partner', referred_user_id: 'buyer', commission_xof: 2451, reference: 'sebpay:1' })]);
    expect(await referralDiscountApplies(db, 'buyer', 'standard')).toBe(false);
  });

  it('pays nothing for a buyer who already had a pack, a visitor without a partner, or a partner not approved', async () => {
    const bought: Record<string, Row[]> = { ...referred(), credit_transactions: [{ user_id: 'buyer', kind: 'purchase' }] };
    await recordCommission(fakeDb(bought), starter, 'buyer', 'sebpay:9', 12900);
    expect(bought['affiliate_commissions'] ?? []).toHaveLength(0);
    const direct: Record<string, Row[]> = {};
    await recordCommission(fakeDb(direct), starter, 'buyer', 'sebpay:9', 12900);
    expect(direct['affiliate_commissions'] ?? []).toHaveLength(0);
    const pending: Record<string, Row[]> = { ...referred(), affiliates: [{ user_id: 'partner', status: 'pending' }] };
    await recordCommission(fakeDb(pending), starter, 'buyer', 'sebpay:9', 12900);
    expect(pending['affiliate_commissions'] ?? []).toHaveLength(0);
    expect(await referralDiscountApplies(fakeDb(pending), 'buyer', 'starter')).toBe(false);
  });

  it('accepts only well-formed partner codes', () => {
    expect(normalizeCode(' abc23x ')).toBe('ABC23X');
    expect(normalizeCode('a b')).toBeNull();
    expect(normalizeCode("x' or 1=1")).toBeNull();
  });
});

const { rpc, state } = vi.hoisted(() => ({ rpc: vi.fn(), state: { tables: {} as Record<string, Record<string, unknown>[]> } }));
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: { rpc, from: (n: string) => (fakeDb(state.tables) as unknown as { from: (n: string) => unknown }).from(n), auth: { admin: { getUserById: vi.fn().mockResolvedValue({ data: { user: { app_metadata: {} } }, error: null }) } } },
}));

describe('referral price at Mobile Money checkout', () => {
  beforeEach(() => {
    vi.unstubAllGlobals(); vi.clearAllMocks(); state.tables = referred();
    rpc.mockResolvedValue({ error: null, data: false });
    vi.stubEnv('SEBPAY_PUBLIC_KEY', 'pk_live_x'); vi.stubEnv('SEBPAY_SECRET_KEY', 'sk_live_x');
  });
  const session = (over: Record<string, unknown>) => new Response(JSON.stringify({ id: 'cs_1', status: 'completed', transaction_status: 'approved', amount: 12255, currency: 'XOF', metadata: { user_id: 'buyer', item_id: 'starter', promo: REFERRAL_PROMO }, ...over }));

  it('charges a referred first pack 5 % less and the camera licence in full', async () => {
    const { createSebpayCheckout } = await import('@/lib/weechat/sebpay.server');
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ id: 'cs_1', checkout_url: 'u' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await createSebpayCheckout('starter', 'buyer', 'https://x');
    await createSebpayCheckout('camera-license', 'buyer', 'https://x');
    await createSebpayCheckout('starter', 'someone-else', 'https://x');
    const sent = fetchMock.mock.calls.map(c => JSON.parse(String((c[1] as RequestInit).body)) as { amount: number; metadata: Record<string, string> });
    expect(sent.map(b => b.amount)).toEqual([12255, 10000, 12900]);
    expect(sent.map(b => b.metadata['promo'])).toEqual([REFERRAL_PROMO, undefined, undefined]);
  });

  it('credits the reduced payment, records the commission, and refuses the reduced amount without the mark', async () => {
    const { fulfillSebpaySession } = await import('@/lib/weechat/sebpay.server');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => session({ metadata: { user_id: 'buyer', item_id: 'starter' } })));
    expect((await fulfillSebpaySession('cs_1')).status).toBe('failed');
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => session({})));
    expect((await fulfillSebpaySession('cs_1')).status).toBe('completed');
    expect(rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_user_id: 'buyer', p_amount: 2400, p_reference: 'sebpay:cs_1' }));
    expect(state.tables['affiliate_commissions']).toEqual([expect.objectContaining({ affiliate_user_id: 'partner', commission_xof: 2451 })]);
  });
});
