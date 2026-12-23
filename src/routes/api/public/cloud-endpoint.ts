import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { desktopBlockCost } from '@/lib/weechat/desktop-billing';
import { SWAP_VOICE_AVAILABLE } from '@/lib/weechat/usage-meter';
import { releaseLive, startLive } from '@/lib/weechat/vidu.server';
import { viduKeys } from '@/lib/weechat/vidu-accounts.server';
import { liveDeps } from '@/lib/weechat/vidu-deps.server';

// POST (signed-in Weechat users only): opens the caller's own Swap Live video session, or releases it.
// Nothing is debited here: billing starts in desktop-charge once the avatar picture really reaches the camera.
// The provider key stays on the server; the app only receives the short-lived credentials of its own call.
const noStore = { 'Cache-Control': 'no-store' };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: noStore });
const MAX_AVATAR = 4 * 1024 * 1024; // base64 characters of the JPEG portrait
const MAX_OUTFIT = 2 * 1024 * 1024; // base64 characters of the JPEG garment picture
const Body = z.object({
  sessionId: z.string().uuid().optional(),
  action: z.enum(['start', 'release']).optional(),
  engine: z.literal('vidu').optional(),
  // Chosen in the Windows app before the call and fixed for its whole duration; absent means the avatar-only mode.
  mode: z.enum(['visual', 'voice']).optional(),
  // Décor behind the avatar, chosen before the call; builds that do not send it get the avatar's own setting.
  scene: z.enum(['avatar', 'room', 'library']).optional(),
  resolution: z.enum(['720p', '1080p']).optional(),
  background: z.string().min(1000).max(MAX_OUTFIT).regex(/^[A-Za-z0-9+/=]+$/).optional(),
  avatar: z.string().min(1000).max(MAX_AVATAR).regex(/^[A-Za-z0-9+/=]+$/).optional(),
  // Garment picture the avatar wears for this call, chosen before starting; absent means the avatar's own clothes.
  outfit: z.string().min(1000).max(MAX_OUTFIT).regex(/^[A-Za-z0-9+/=]+$/).optional(),
});
const REFUSED: Record<string, number> = { insufficient: 402, busy: 429, avatar: 422, provider_balance: 503, failed: 502 };

export const Route = createFileRoute('/api/public/cloud-endpoint')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!token) return json({ error: 'unauthorized' }, 401);
        const parsed = Body.safeParse(await request.json().catch(() => ({})));
        if (!parsed.success) {
          // A request refused only for its outfit picture says so: the app then names the outfit, not the avatar or an outage.
          const backgroundOnly = parsed.error.issues.every(i => i.path[0] === 'background');
          if (backgroundOnly) return json({ error: 'background', status: 'unavailable' }, 422);
          const outfitOnly = parsed.error.issues.every(i => i.path[0] === 'outfit');
          return outfitOnly ? json({ error: 'outfit', status: 'unavailable' }, 422) : json({ error: 'bad_request' }, 400);
        }
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return json({ error: 'unauthorized' }, 401);
        const user = data.user;
        const keys = viduKeys();
        if (!keys.some(Boolean)) return json({ error: 'not_configured', status: 'unavailable' }, 503);
        const deps = liveDeps(keys, supabaseAdmin);
        if (parsed.data.action === 'release') {
          await releaseLive(deps, user.id);
          return json({ ok: true });
        }
        // Earlier Windows builds speak to video servers that no longer exist: they are told to update, nothing is opened.
        if (parsed.data.engine !== 'vidu' || !parsed.data.sessionId || !parsed.data.avatar) return json({ error: 'update_required', status: 'unavailable' }, 426);
        if (!user.app_metadata?.['camera_license']) return json({ error: 'license_required' }, 403);
        if (parsed.data.outfit && parsed.data.background) return json({ error: 'reference_limit', status: 'unavailable' }, 422);
        if ((parsed.data.scene === 'library') !== Boolean(parsed.data.background)) return json({ error: 'background', status: 'unavailable' }, 422);
        const mode = parsed.data.mode ?? 'visual';
        // When the voice mode is switched off, only the owner's admin account can open it: nobody else pays for it.
        if (mode === 'voice' && !SWAP_VOICE_AVAILABLE) {
          const role = await (supabaseAdmin as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }).rpc('has_role', { _user_id: user.id, _role: 'admin' });
          if (role.error || role.data !== true) return json({ error: 'voice_unavailable', status: 'unavailable' }, 403);
        }
        await supabaseAdmin.rpc('expire_balances', { p_user_id: user.id });
        const bal = await (supabaseAdmin as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }).rpc('gpu_credit_balance', { p_user_id: user.id });
        if (bal.error || Number(bal.data ?? 0) < desktopBlockCost('swap_live', mode)) return json({ error: bal.error ? 'failed' : 'insufficient' }, bal.error ? 500 : 402);
        const scene = parsed.data.scene ?? 'avatar';
        const portrait = `data:image/jpeg;base64,${parsed.data.avatar}`;
        const reply = parsed.data.resolution || parsed.data.background
          ? await startLive(deps, user.id, parsed.data.sessionId, portrait, mode, scene, parsed.data.outfit ? `data:image/jpeg;base64,${parsed.data.outfit}` : undefined, parsed.data.resolution ?? '720p', parsed.data.background ? `data:image/jpeg;base64,${parsed.data.background}` : undefined)
          : parsed.data.outfit
          ? await startLive(deps, user.id, parsed.data.sessionId, portrait, mode, scene, `data:image/jpeg;base64,${parsed.data.outfit}`)
          : await startLive(deps, user.id, parsed.data.sessionId, portrait, mode, scene);
        if (reply.status === 'refused') {
          // The provider does not say which of the two pictures it refused: with an outfit, the app is told so.
          const error = reply.error === 'avatar' && parsed.data.background ? 'background' : reply.error === 'avatar' && parsed.data.outfit ? 'outfit' : reply.error;
          return json({ error, status: 'unavailable' }, REFUSED[reply.error] ?? 502);
        }
        return json({ status: 'ready', engine: 'vidu', mode, scene, ...(parsed.data.resolution ? { resolution: parsed.data.resolution } : {}), ...(parsed.data.background ? { background: true } : {}), outfit: Boolean(parsed.data.outfit), sessionId: parsed.data.sessionId, live: reply.live });
      },
    },
  },
});
