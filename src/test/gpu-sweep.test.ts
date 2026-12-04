import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route } from '@/routes/api/public/gpu-sweep';

const { rpc, sweep } = vi.hoisted(() => ({ rpc: vi.fn(), sweep: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc } }));
vi.mock('@/lib/weechat/gpu-pool.server', () => ({ sweepPool: sweep }));
const route = Route as unknown as { server: { handlers: { POST: (a: { request: Request }) => Promise<Response> } } };
const good = 'a'.repeat(64);
const post = (token?: string) => route.server.handlers.POST({ request: new Request('https://www.weechat.online/api/public/gpu-sweep', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {} }) });

beforeEach(() => {
  vi.clearAllMocks(); process.env['RUNPOD_API_KEY'] = 'test';
  rpc.mockImplementation(async (_n: string, a: { p_token?: string }) => ({ data: a?.p_token === good, error: null }));
  sweep.mockResolvedValue({ stopped: 1, orphans: 0 });
});
describe('Swap Live safety sweep endpoint', () => {
  it('refuses a caller without the pool token', async () => {
    expect((await post()).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    expect(sweep).not.toHaveBeenCalled();
  });
  it('refuses a wrong token', async () => {
    expect((await post('b'.repeat(64))).status).toBe(401);
    expect(sweep).not.toHaveBeenCalled();
  });
  it('runs the sweep for the scheduler', async () => {
    const r = await post(good);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, stopped: 1, orphans: 0 });
  });
});
