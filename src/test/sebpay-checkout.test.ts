import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSebpayCheckout, fulfillSebpaySession, verifySebpaySignature } from '@/lib/weechat/sebpay.server';
import { findItem } from '@/lib/weechat/catalog';

const { rpc, journal } = vi.hoisted(() => ({ rpc: vi.fn(), journal: vi.fn() }));
vi.mock('@/lib/weechat/payment-log.server', () => ({ logCheckout: journal }));
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: { rpc, auth: { admin: { getUserById: vi.fn().mockResolvedValue({ data: { user: { app_metadata: { camera_license: true } } }, error: null }) } } },
}));
const session = (over: Record<string, unknown>) => new Response(JSON.stringify({ id: 'cs_1', status: 'completed', transaction_status: 'approved', amount: 24000, currency: 'XOF', metadata: { user_id: 'owner', item_id: 'standard' }, ...over }));

beforeEach(() => {
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null, data: false });
  vi.stubEnv('SEBPAY_PUBLIC_KEY', 'pk_live_x'); vi.stubEnv('SEBPAY_SECRET_KEY', 'sk_live_x');
});

describe('SebPay Mobile Money', () => {
  it('creates a session at the server catalogue price in FCFA with owner metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'cs_1', checkout_url: 'https://pay.sebpay.bj/cs_1' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await createSebpayCheckout('standard', 'owner', 'https://www.weechat.online')).toEqual({ url: 'https://pay.sebpay.bj/cs_1', sessionId: 'cs_1' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://newapi.sebpay.bj/api/v1/checkout/sessions');
    expect(JSON.parse(String(init.body))).toMatchObject({ amount: findItem('standard')?.amountXOF, currency: 'XOF', metadata: { user_id: 'owner', item_id: 'standard' }, callback_url: 'https://www.weechat.online/api/public/sebpay-webhook', redirect_url: 'https://www.weechat.online/paiement-retour' });
  });

  it('uses the sandbox server for test keys', async () => {
    vi.stubEnv('SEBPAY_PUBLIC_KEY', 'pk_test_x');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'cs_1', checkout_url: 'u' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await createSebpayCheckout('starter', 'owner', 'https://x');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.sandbox.sebpay.bj/api/v1/checkout/sessions');
  });

  it('credits an approved session once with the sebpay reference', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(session({})));
    expect(await fulfillSebpaySession('cs_1', 'owner')).toMatchObject({ status: 'completed', itemId: 'standard' });
    expect(rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_user_id: 'owner', p_reference: 'sebpay:cs_1' }));
  });

  it.each([
    ['pending payment', { transaction_status: 'pending', status: 'open' }, 'pending'],
    ['wrong amount', { amount: 100 }, 'failed'],
    ['wrong currency', { currency: 'EUR' }, 'failed'],
  ] as const)('does not credit a %s', async (_, over, status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(session(over)));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await fulfillSebpaySession('cs_1', 'owner')).status).toBe(status);
    expect(rpc).not.toHaveBeenCalledWith('post_credit_operation', expect.anything());
  });

  it("refuses to reveal another user's session", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(session({})));
    expect(await fulfillSebpaySession('cs_1', 'intruder')).toEqual({ status: 'failed' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('accepts the official signature, rotation, and refuses legacy, altered or expired signatures', async () => {
    vi.stubEnv('SEBPAY_WEBHOOK_SECRET', 'whsec_test');
    const body = '{"checkout_session_id":"cs_1","status":"approved"}';
    const t = String(Math.floor(Date.now() / 1000));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('whsec_test'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)))).map(b => b.toString(16).padStart(2, '0')).join('');
    const header = `t=${t},v1=${sig}`;
    expect(await verifySebpaySignature(body, header)).toBe(true);
    expect(await verifySebpaySignature(body, `t=${t},v1=${'0'.repeat(64)},v1=${sig}`)).toBe(true);
    expect(await verifySebpaySignature(body + ' ', header)).toBe(false);
    expect(await verifySebpaySignature(body, header, (Number(t) + 301) * 1000)).toBe(false);
    expect(await verifySebpaySignature(body, sig)).toBe(false);
    expect(await verifySebpaySignature(body, null)).toBe(false);
    vi.stubEnv('SEBPAY_WEBHOOK_SECRET', '');
    expect(await verifySebpaySignature(body, header)).toBe(false);
  });

  it('delivers Audio Découverte only once when webhook, return and founder recheck overlap', async () => {
    const ledger = new Map<string, number>();
    rpc.mockImplementation(async (fn: string, args: { p_reference?: string; p_seconds?: number }) => {
      if (fn === 'post_audio_operation' && args.p_reference && !ledger.has(args.p_reference)) ledger.set(args.p_reference, args.p_seconds ?? 0);
      return { data: false, error: null };
    });
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => session({ amount: 3900, metadata: { user_id: 'owner', item_id: 'audio-flash' } })));
    const results = await Promise.all([fulfillSebpaySession('cs_1'), fulfillSebpaySession('cs_1', 'owner'), fulfillSebpaySession('cs_1')]);
    expect(results.every(r => r.status === 'completed')).toBe(true);
    expect([...ledger.values()]).toEqual([1800]);
    expect(journal).toHaveBeenCalledWith(expect.objectContaining({ status: 'paid', itemId: 'audio-flash', amountXOF: 3900 }));
    expect(rpc).toHaveBeenCalledWith('apply_purchase_validity', { p_user_id: 'owner', p_target: 'audio', p_days: 30, p_reference: 'sebpay:cs_1' });
  });

  it('never marks paid when the audio credit or validity fails', async () => {
    rpc.mockImplementation(async (fn: string) => ({ error: fn === 'post_audio_operation' ? { message: 'unavailable' } : null, data: false }));
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => session({ amount: 3900, metadata: { user_id: 'owner', item_id: 'audio-flash' } })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(fulfillSebpaySession('cs_1')).rejects.toThrow();
    expect(journal).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'paid' }));
    rpc.mockImplementation(async (fn: string) => ({ error: fn === 'apply_purchase_validity' ? { message: 'unavailable' } : null, data: false }));
    await expect(fulfillSebpaySession('cs_1')).rejects.toThrow('Validity');
    expect(journal).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'paid' }));
  });
});
