import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { BLOCK_SECONDS, MAX_SESSION_BLOCKS, type SwapMode } from '@/lib/weechat/usage-meter';
import { desktopBlockCost, type DesktopService } from '@/lib/weechat/desktop-billing';
import { studioClient, studioReady } from '@/lib/weechat/studio-hours';

// Windows app billing. The caller proves its identity with its own Supabase access
// token; amounts are fixed here, never sent by the app. Each block has a unique reference.
const Body = z.object({
  service: z.enum(['swap_live', 'studio_diffusion']),
  sessionId: z.string().uuid(),
  block: z.number().int().min(0).max(MAX_SESSION_BLOCKS),
});

const json = (d: unknown, status = 200) => Response.json(d, { status });

export const Route = createFileRoute('/api/public/desktop-charge')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
        let input: z.infer<typeof Body>;
        try { input = Body.parse(await request.json()); } catch { return json({ ok: false, error: 'bad_request' }, 400); }
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data: u, error: ue } = await supabaseAdmin.auth.getUser(token);
        if (ue || !u.user) return json({ ok: false, error: 'unauthorized' }, 401);
        const user = u.user;
        const license = Boolean(user.app_metadata?.['camera_license']);
        if (!license) return json({ ok: false, error: 'license_required', license: false }, 403);
        const service = input.service as DesktopService;
        if (service === 'studio_diffusion') {
          if (!(await studioReady(supabaseAdmin))) return json({ ok: false, error: 'failed', wallet: 'studio', license }, 503);
          const r = await studioClient(supabaseAdmin).rpc('post_studio_operation', {
            p_user_id: user.id, p_seconds: -BLOCK_SECONDS,
            p_reference: `desktop:studio:${user.id}:${input.sessionId}:${input.block}`,
            p_reason: 'Studio Diffusion — bloc de 10 secondes', p_days: 0,
          });
          if (r.error) return json({ ok: false, error: /insufficient/i.test(r.error.message) ? 'insufficient' : 'failed', balance: 0, wallet: 'studio', license }, 402);
          return json({ ok: true, balance: Number(r.data ?? 0), wallet: 'studio', cost: BLOCK_SECONDS, license });
        }
        // The rate follows the mode recorded when the call was opened, never a value sent with the charge.
        const open = await (supabaseAdmin as unknown as { from(t: string): { select(c: string): { eq(c: string, v: string): { is(c: string, v: null): { order(c: string, o: { ascending: boolean }): { limit(n: number): PromiseLike<{ data: { mode?: string | null }[] | null }> } } } } } })
          .from('vidu_lives').select('mode').eq('user_id', user.id).is('ended_at', null).order('created_at', { ascending: false }).limit(1);
        const mode: SwapMode = open.data?.[0]?.mode === 'voice' ? 'voice' : 'visual';
        const cost = desktopBlockCost(service, mode);
        const from = input.block * BLOCK_SECONDS;
        const label = mode === 'voice' ? 'Swap Live Voix & Traduction (Windows)' : 'Swap Live (Windows)';
        await supabaseAdmin.rpc('expire_balances', { p_user_id: user.id });
        const { error } = await supabaseAdmin.rpc('post_credit_operation', {
          p_user_id: user.id, p_amount: -cost, p_kind: 'usage',
          p_reason: `${label} — ${from}-${from + BLOCK_SECONDS} s`,
          p_reference: `desktop:${service}:${user.id}:${input.sessionId}:${input.block}`,
        });
        // Same server-side total as the one that admits a call, so the low-balance warning cannot drift from it.
        const total = await (supabaseAdmin as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ data: unknown }> }).rpc('gpu_credit_balance', { p_user_id: user.id });
        const balance = Number(total.data ?? 0);
        const { maybeSendLowBalance } = await import('@/lib/weechat/low-balance.server');
        await maybeSendLowBalance('swap_live', user.id, balance, user.email);
        // A paid block proves the call is alive: the safety pass ends a call that stops paying.
        if (!error && service === 'swap_live') {
          const beat = await (supabaseAdmin as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ error: { message: string } | null }> }).rpc('vidu_paid', { p_user_id: user.id, p_seconds: BLOCK_SECONDS });
          if (beat.error) console.error('vidu_paid', beat.error.message);
        }
        if (error) {
          const insufficient = /insufficient/i.test(error.message);
          if (!insufficient) console.error('desktop-charge', error.message);
          return json({ ok: false, error: insufficient ? 'insufficient' : 'failed', balance, license }, insufficient ? 402 : 500);
        }
        return json({ ok: true, balance, cost, mode, license });
      },
    },
  },
});
