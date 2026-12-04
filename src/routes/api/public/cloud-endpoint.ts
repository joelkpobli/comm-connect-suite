import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { DEFAULT_POD_ID, createPod, podRunState, podUrl, stopPod, terminatePod, wakePod } from '@/lib/weechat/runpod.server';
import { releaseSession, requestSession, type PoolDeps, type PoolRpc } from '@/lib/weechat/gpu-pool.server';
import { desktopBlockCost } from '@/lib/weechat/desktop-billing';

// GET (public, read-only): default gateway address for old Windows builds, no user data.
// POST (signed-in Weechat users only): asks the pool for a video line, or releases it.
// Nothing is debited here: billing starts in desktop-charge once the call really runs.
const pods = () => (process.env['RUNPOD_POD_ID'] || DEFAULT_POD_ID).split(',').map(s => s.trim()).filter(Boolean);
const gatewayUrl = () => (process.env['WEECHAT_CLOUD_URL'] || podUrl(pods()[0] ?? DEFAULT_POD_ID)).replace(/\/+$/, '');
const noStore = { 'Cache-Control': 'no-store' };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: noStore });
const Body = z.object({ sessionId: z.string().uuid().optional(), action: z.enum(['start', 'release']).optional() });

// The provider's proxy answers 403 to default script user agents, so the check names itself.
async function health(url: string) {
  try {
    const r = await fetch(`${url.replace(/\/+$/, '')}/health`, { signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'Weechat/1.0' } });
    return r.ok && ((await r.json()) as { ok?: boolean }).ok === true;
  } catch { return false; }
}

export const Route = createFileRoute('/api/public/cloud-endpoint')({
  server: {
    handlers: {
      GET: async () => json({ url: gatewayUrl() }),
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!token) return json({ error: 'unauthorized' }, 401);
        const parsed = Body.safeParse(await request.json().catch(() => ({})));
        if (!parsed.success) return json({ error: 'bad_request' }, 400);
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return json({ error: 'unauthorized' }, 401);
        const user = data.user;
        const key = process.env['RUNPOD_API_KEY'];
        if (!key) return json({ url: gatewayUrl(), status: 'ready', phase: 'ready' });
        const rpc = ((name, args) => (supabaseAdmin as unknown as { rpc: PoolRpc }).rpc(name, args)) as PoolRpc;
        const deps: PoolDeps = {
          rpc, health, fixedPods: pods(), urlFor: id => podUrl(id),
          cloud: {
            wake: id => wakePod(key, id), state: id => podRunState(key, id), stop: id => stopPod(key, id), terminate: id => terminatePod(key, id),
            create: idleSeconds => createPod(key, {
              idleSeconds, networkVolumeId: process.env['RUNPOD_NETWORK_VOLUME_ID'] || 'ouyq13l7cg',
              image: process.env['RUNPOD_WORKER_IMAGE'] || 'runpod/pytorch:2.1.0-cu1281-torch280-ubuntu2404',
              supabaseUrl: process.env['SUPABASE_URL'] ?? '', supabaseKey: process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY'] ?? '',
            }),
          },
        };
        if (parsed.data.action === 'release') {
          await releaseSession(deps, user.id, parsed.data.sessionId ?? null);
          return json({ ok: true });
        }
        if (!user.app_metadata?.['camera_license']) return json({ error: 'license_required' }, 403);
        await rpc('expire_balances', { p_user_id: user.id });
        const bal = await rpc('gpu_credit_balance', { p_user_id: user.id });
        if (bal.error || Number(bal.data ?? 0) < desktopBlockCost('swap_live')) return json({ error: bal.error ? 'failed' : 'insufficient' }, bal.error ? 500 : 402);
        // Builds without a session id still get one line each, tracked by their billing heartbeat.
        const sessionId = parsed.data.sessionId ?? crypto.randomUUID();
        const reply = await requestSession(deps, user.id, sessionId);
        return json({ ...reply, url: reply.url ?? gatewayUrl(), sessionId });
      },
    },
  },
});
