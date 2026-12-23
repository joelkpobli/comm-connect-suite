import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route } from '@/routes/api/public/cloud-endpoint';

const { rpc, user, start, release } = vi.hoisted(() => ({ rpc: vi.fn(), user: vi.fn(), start: vi.fn(), release: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc, auth: { getUser: user } } }));
vi.mock('@/lib/weechat/vidu.server', () => ({ startLive: start, releaseLive: release }));
vi.mock('@/lib/weechat/vidu-deps.server', () => ({ liveDeps: () => ({}) }));
const route = Route as unknown as { server: { handlers: { POST: (a: { request: Request }) => Promise<Response> } } };
const sid = '00000000-0000-4000-8000-000000000001';
const avatar = 'A'.repeat(2000);
const call = { sessionId: sid, engine: 'vidu', avatar };
const post = (body: unknown, auth = 'Bearer t') => route.server.handlers.POST({ request: new Request('https://www.weechat.online/api/public/cloud-endpoint', { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
const live = { liveId: 'L', connId: 'c', clientSecret: 's', renderUid: 'r', rtc: { appId: 'a', channelId: 'ch', userId: 'u', token: 't', expiresAt: 1 } };
let balance = 500; let admin = true;
beforeEach(() => {
  vi.clearAllMocks(); balance = 500; admin = true; process.env['VIDU_API_KEY'] = 'test';
  user.mockResolvedValue({ data: { user: { id: 'owner', app_metadata: { camera_license: true } } }, error: null });
  rpc.mockImplementation(async (name: string) => ({ data: name === 'gpu_credit_balance' ? balance : name === 'has_role' ? admin : null, error: null }));
  start.mockResolvedValue({ status: 'ready', live });
});
describe('Swap Live session request', () => {
  it('never opens a session when the video provider is not configured', async () => {
    delete process.env['VIDU_API_KEY'];
    delete process.env['VIDU_API_KEY_2'];
    delete process.env['VIDU_API_KEY_3'];
    const r = await post(call);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'not_configured', status: 'unavailable' });
    expect(start).not.toHaveBeenCalled();
  });
  it('refuses callers who are not signed in', async () => {
    user.mockResolvedValue({ data: { user: null }, error: { message: 'bad' } });
    expect((await post(call)).status).toBe(401);
    expect(start).not.toHaveBeenCalled();
  });
  it('requires the camera licence before any session is opened', async () => {
    user.mockResolvedValue({ data: { user: { id: 'owner', app_metadata: {} } }, error: null });
    expect((await post(call)).status).toBe(403);
    expect(start).not.toHaveBeenCalled();
  });
  it('does not open a session for a balance below one 10-second block (20 points)', async () => {
    balance = 19;
    const r = await post(call);
    expect(r.status).toBe(402);
    expect(await r.json()).toEqual({ error: 'insufficient' });
    expect(start).not.toHaveBeenCalled();
  });
  it('opens the session of a funded licensed user with their portrait and debits nothing', async () => {
    balance = 20;
    const body = await (await post(call)).json();
    expect(body).toEqual({ status: 'ready', engine: 'vidu', mode: 'visual', scene: 'avatar', outfit: false, sessionId: sid, live });
    expect(start).toHaveBeenCalledWith(expect.anything(), 'owner', sid, `data:image/jpeg;base64,${avatar}`, 'visual', 'avatar');
    expect(rpc.mock.calls.some(c => c[0] === 'post_credit_operation')).toBe(false);
  });
  it('requires one 10-second block at 5 points per second (50 points) to open a call with the translated voice', async () => {
    balance = 49;
    expect((await post({ ...call, mode: 'voice' })).status).toBe(402);
    expect(start).not.toHaveBeenCalled();
    balance = 50;
    expect(await (await post({ ...call, mode: 'voice' })).json()).toMatchObject({ status: 'ready', mode: 'voice' });
    expect(start).toHaveBeenCalledWith(expect.anything(), 'owner', sid, expect.any(String), 'voice', 'avatar');
  });
  it('opens the voice mode to an ordinary funded account, not only to the owner', async () => {
    admin = false;
    expect(await (await post({ ...call, mode: 'voice' })).json()).toMatchObject({ status: 'ready', mode: 'voice' });
    expect(start).toHaveBeenCalledWith(expect.anything(), 'owner', sid, expect.any(String), 'voice', 'avatar');
  });
  it('passes the chosen Full HD resolution and library background without any debit', async () => {
    const background = 'B'.repeat(2000);
    const response = await post({ ...call, resolution: '1080p', scene: 'library', background });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ resolution: '1080p', scene: 'library', background: true });
    expect(start).toHaveBeenCalledWith(expect.anything(), 'owner', sid, `data:image/jpeg;base64,${avatar}`, 'visual', 'library', undefined, '1080p', `data:image/jpeg;base64,${background}`);
    expect(rpc.mock.calls.some(c => c[0] === 'post_credit_operation')).toBe(false);
  });
  it('refuses incompatible or missing references and unsupported resolutions before opening anything', async () => {
    const background = 'B'.repeat(2000);
    for (const body of [
      { ...call, scene: 'library' }, { ...call, background },
      { ...call, scene: 'library', background, outfit: avatar },
      { ...call, resolution: '4k' }, { ...call, scene: 'library', background: 'invalid' },
    ]) expect((await post(body)).status).toBeGreaterThanOrEqual(400);
    expect(start).not.toHaveBeenCalled();
  });
  it('passes on the outfit picture chosen before the call, and refuses one that is not a picture or is too heavy', async () => {
    const outfit = 'B'.repeat(2000);
    expect(await (await post({ ...call, outfit })).json()).toMatchObject({ status: 'ready', outfit: true });
    expect(start).toHaveBeenLastCalledWith(expect.anything(), 'owner', sid, `data:image/jpeg;base64,${avatar}`, 'visual', 'avatar', `data:image/jpeg;base64,${outfit}`);
    start.mockClear();
    const bad = await post({ ...call, outfit: 'https://example.com/x.jpg'.repeat(60) });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toMatchObject({ error: 'outfit' });
    expect((await post({ ...call, outfit: 'B'.repeat(2 * 1024 * 1024 + 1) })).status).toBe(422);
    expect((await post({ ...call, scene: 'beach', outfit: 'x' })).status).toBe(400);
    expect(start).not.toHaveBeenCalled();
    // A picture refused by the video service names the outfit when one was sent, the avatar otherwise.
    start.mockResolvedValue({ status: 'refused', error: 'avatar' });
    expect(await (await post({ ...call, outfit })).json()).toMatchObject({ error: 'outfit' });
    expect(await (await post(call)).json()).toMatchObject({ error: 'avatar' });
  });
  it('passes on the décor ticked before the call, and refuses a value that is neither choice', async () => {
    expect(await (await post({ ...call, scene: 'room' })).json()).toMatchObject({ status: 'ready', scene: 'room' });
    expect(start).toHaveBeenLastCalledWith(expect.anything(), 'owner', sid, expect.any(String), 'visual', 'room');
    expect(await (await post({ ...call, scene: 'avatar' })).json()).toMatchObject({ status: 'ready', scene: 'avatar' });
    expect(start).toHaveBeenLastCalledWith(expect.anything(), 'owner', sid, expect.any(String), 'visual', 'avatar');
    start.mockClear();
    expect((await post({ ...call, scene: 'beach' })).status).toBe(400);
    expect(start).not.toHaveBeenCalled();
  });
  it('asks Windows builds made for the former video servers to update, without opening a session', async () => {
    for (const old of [{}, { sessionId: sid }, { sessionId: sid, action: 'start' }]) {
      const r = await post(old);
      expect(r.status).toBe(426);
      expect(await r.json()).toEqual({ error: 'update_required', status: 'unavailable' });
    }
    expect(start).not.toHaveBeenCalled();
  });
  it('tells the app when every line is busy', async () => {
    start.mockResolvedValue({ status: 'refused', error: 'busy' });
    const r = await post(call);
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: 'busy', status: 'unavailable' });
  });
  it('releases the session without a balance or licence check', async () => {
    balance = 0;
    expect(await (await post({ sessionId: sid, action: 'release' })).json()).toEqual({ ok: true });
    expect(release).toHaveBeenCalledWith(expect.anything(), 'owner');
  });
});
