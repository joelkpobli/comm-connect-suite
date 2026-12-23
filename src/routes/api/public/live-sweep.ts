import { createFileRoute } from '@tanstack/react-router';
import { sweepLives } from '@/lib/weechat/vidu.server';
import { viduKeys } from '@/lib/weechat/vidu-accounts.server';
import { liveDeps } from '@/lib/weechat/vidu-deps.server';

// Safety pass called by the database scheduler while a Swap Live call is open: it ends calls that stopped
// paying (app closed abruptly, modified app) and settles finished ones against the provider's bill.
// The caller proves itself with a token checked inside the database; no user data is returned.
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });

export const Route = createFileRoute('/api/public/live-sweep')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: 'unauthorized' }, 401);
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const ok = await (supabaseAdmin as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }).rpc('gpu_sweep_token_ok', { p_token: token });
        if (ok.error || ok.data !== true) return json({ error: 'unauthorized' }, 401);
        const keys = viduKeys();
        if (!keys.some(Boolean)) return json({ error: 'not_configured' }, 503);
        return json({ ok: true, ...(await sweepLives(liveDeps(keys, supabaseAdmin))) });
      },
    },
  },
});
