import { createFileRoute } from '@tanstack/react-router';
import { sweepPool, type PoolRpc } from '@/lib/weechat/gpu-pool.server';
import { poolDeps } from '@/lib/weechat/gpu-pool-deps.server';

// Safety sweep called by the database scheduler while a video server is on: it switches off
// servers left without a call (app closed abruptly, no other user passing by).
// The caller proves itself with the pool's own token, checked inside the database; no user data is returned.
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });

export const Route = createFileRoute('/api/public/gpu-sweep')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: 'unauthorized' }, 401);
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const rpc = ((name, args) => (supabaseAdmin as unknown as { rpc: PoolRpc }).rpc(name, args)) as PoolRpc;
        const ok = await rpc('gpu_sweep_token_ok', { p_token: token });
        if (ok.error || ok.data !== true) return json({ error: 'unauthorized' }, 401);
        const key = process.env['RUNPOD_API_KEY'];
        if (!key) return json({ error: 'not_configured' }, 503);
        return json({ ok: true, ...(await sweepPool(poolDeps(key, rpc))) });
      },
    },
  },
});
