import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { DEFAULT_POD_ID, podUrl } from '@/lib/weechat/runpod.server';
import { releaseSession, requestSession, type PoolRpc } from '@/lib/weechat/gpu-pool.server';
import { fixedPods as pods, poolDeps } from '@/lib/weechat/gpu-pool-deps.server';
import { desktopBlockCost } from '@/lib/weechat/desktop-billing';

// GET (public, read-only): default gateway address for old Windows builds, no user data.
// POST (signed-in Weechat users only): asks the pool for a video line, or releases it.
// Nothing is debited here: billing starts in desktop-charge once the call really runs.
const gatewayUrl = () => (process.env['WEECHAT_CLOUD_URL'] || podUrl(pods()[0] ?? DEFAULT_POD_ID)).replace(/\/+$/, '');
const noStore = { 'Cache-Control': 'no-store' };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: noStore });
const Body = z.object({ sessionId: z.string().uuid().optional(), action: z.enum(['start', 'release']).optional() });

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
        if (!key) return json({ error: 'not_configured', status: 'unavailable' }, 503);
        const rpc = ((name, args) => (supabaseAdmin as unknown as { rpc: PoolRpc }).rpc(name, args)) as PoolRpc;
        const deps = poolDeps(key, rpc);
        if (parsed.data.action === 'release') {
          await releaseSession(deps, user.id, parsed.data.sessionId ?? null);
          return json({ ok: true });
        }
        // Builds that send no session id ask once and never poll again: their call can never be served, so no
        // server is started (it would be paid for nothing) and the app is told to update.
        if (!parsed.data.sessionId) return json({ error: 'update_required', status: 'unavailable' }, 426);
        if (!user.app_metadata?.['camera_license']) return json({ error: 'license_required' }, 403);
        await rpc('expire_balances', { p_user_id: user.id });
        const bal = await rpc('gpu_credit_balance', { p_user_id: user.id });
        if (bal.error || Number(bal.data ?? 0) < desktopBlockCost('swap_live')) return json({ error: bal.error ? 'failed' : 'insufficient' }, bal.error ? 500 : 402);
        const sessionId = parsed.data.sessionId;
        const reply = await requestSession(deps, user.id, sessionId);
        return json({ ...reply, url: reply.url ?? gatewayUrl(), sessionId });
      },
    },
  },
});
