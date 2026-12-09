import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route } from '@/routes/api/public/desktop-charge';

const { rpc, user, live } = vi.hoisted(() => ({ rpc: vi.fn(), user: vi.fn(), live: { mode: 'visual' } }));
const from = () => ({ select: () => ({ eq: () => ({ is: () => ({ order: () => ({ limit: async () => ({ data: [{ mode: live.mode }], error: null }) }) }) }) }) });
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc, from, auth: { getUser: user } } }));
vi.mock('@/lib/weechat/low-balance.server', () => ({ maybeSendLowBalance: vi.fn() }));
const route = Route as unknown as { server: { handlers: { POST: (a: { request: Request }) => Promise<Response> } } };
const sid = '00000000-0000-4000-8000-000000000001';
const post = () => route.server.handlers.POST({ request: new Request('https://www.weechat.online/api/public/desktop-charge', { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify({ service: 'swap_live', sessionId: sid, block: 3 }) }) });
let refused = false;
beforeEach(() => {
  vi.clearAllMocks(); refused = false; live.mode = 'visual';
  user.mockResolvedValue({ data: { user: { id: 'owner', email: 'o@example.com', app_metadata: { camera_license: true } } }, error: null });
  rpc.mockImplementation(async (name: string) => {
    if (name === 'post_credit_operation') return { data: null, error: refused ? { message: 'Insufficient credits' } : null };
    return { data: name === 'gpu_credit_balance' ? 480 : null, error: null };
  });
});
describe('Swap Live block charge from the Windows app', () => {
  it('debits 20 points for a 10-second block under a reference unique to that block, and marks the call as paid', async () => {
    const r = await post();
    expect(await r.json()).toEqual({ ok: true, balance: 480, cost: 20, mode: 'visual', license: true });
    expect(rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_user_id: 'owner', p_amount: -20, p_reference: `desktop:swap_live:owner:${sid}:3` }));
    expect(rpc).toHaveBeenCalledWith('vidu_paid', { p_user_id: 'owner', p_seconds: 10 });
  });
  it('debits 50 points per block (5 points per second) when the call was opened with the translated voice', async () => {
    live.mode = 'voice';
    const r = await post();
    expect(await r.json()).toEqual({ ok: true, balance: 480, cost: 50, mode: 'voice', license: true });
    expect(rpc).toHaveBeenCalledWith('post_credit_operation', expect.objectContaining({ p_amount: -50 }));
  });
  it('does not mark the call as paid when the balance is exhausted', async () => {
    refused = true;
    const r = await post();
    expect(r.status).toBe(402);
    expect(await r.json()).toMatchObject({ ok: false, error: 'insufficient' });
    expect(rpc.mock.calls.some(c => c[0] === 'vidu_paid')).toBe(false);
  });
});
