import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route } from '@/routes/api/public/cloud-endpoint';

const { rpc, user, request, release } = vi.hoisted(() => ({ rpc: vi.fn(), user: vi.fn(), request: vi.fn(), release: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc, auth: { getUser: user } } }));
vi.mock('@/lib/weechat/gpu-pool.server', () => ({ requestSession: request, releaseSession: release }));
const route = Route as unknown as { server: { handlers: { POST: (a: { request: Request }) => Promise<Response> } } };
const sid = '00000000-0000-4000-8000-000000000001';
const post = (body: unknown, auth = 'Bearer t') => route.server.handlers.POST({ request: new Request('https://www.weechat.online/api/public/cloud-endpoint', { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
let balance = 500;
beforeEach(() => {
  vi.clearAllMocks(); balance = 500; process.env['RUNPOD_API_KEY'] = 'test';
  user.mockResolvedValue({ data: { user: { id: 'owner', app_metadata: { camera_license: true } } }, error: null });
  rpc.mockImplementation(async (name: string) => ({ data: name === 'gpu_credit_balance' ? balance : null, error: null }));
  request.mockResolvedValue({ status: 'queued', phase: 'queued', url: null, position: 1 });
});
describe('Swap Live line request', () => {
  it('never reports a video line ready when RunPod is not configured', async () => {
    delete process.env['RUNPOD_API_KEY'];
    const r = await post({ sessionId: sid });
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'not_configured', status: 'unavailable' });
    expect(request).not.toHaveBeenCalled();
  });
  it('refuses callers who are not signed in', async () => {
    user.mockResolvedValue({ data: { user: null }, error: { message: 'bad' } });
    expect((await post({ sessionId: sid })).status).toBe(401);
    expect(request).not.toHaveBeenCalled();
  });
  it('requires the camera licence before any server is started', async () => {
    user.mockResolvedValue({ data: { user: { id: 'owner', app_metadata: {} } }, error: null });
    expect((await post({ sessionId: sid })).status).toBe(403);
    expect(request).not.toHaveBeenCalled();
  });
  it('does not start a server for a balance below one 10-second block (20 points)', async () => {
    balance = 19;
    const r = await post({ sessionId: sid });
    expect(r.status).toBe(402);
    expect(await r.json()).toEqual({ error: 'insufficient' });
    expect(request).not.toHaveBeenCalled();
  });
  it('admits a funded licensed user and debits nothing while waiting', async () => {
    balance = 20;
    const body = await (await post({ sessionId: sid })).json();
    expect(body).toMatchObject({ status: 'queued', position: 1, sessionId: sid });
    expect(typeof body.url).toBe('string');
    expect(request).toHaveBeenCalledWith(expect.anything(), 'owner', sid);
    expect(rpc.mock.calls.some(c => c[0] === 'post_credit_operation')).toBe(false);
  });
  it('asks older Windows builds that send no session id to update, without starting a server', async () => {
    const r = await post({});
    expect(r.status).toBe(426);
    expect(await r.json()).toEqual({ error: 'update_required', status: 'unavailable' });
    expect(request).not.toHaveBeenCalled();
  });
  it('releases the line without a balance or licence check', async () => {
    balance = 0;
    expect(await (await post({ sessionId: sid, action: 'release' })).json()).toEqual({ ok: true });
    expect(release).toHaveBeenCalledWith(expect.anything(), 'owner', sid);
  });
});
