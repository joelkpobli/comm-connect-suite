import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { SAMPLE_LANGS } from '@/lib/weechat/voice-clone.server';

// POST (signed-in Weechat users only): the caller's own imported voice — declare it, read its state, delete it.
// The audio sample goes straight from the Windows app to the voice provider; Weechat never receives or stores it.
const noStore = { 'Cache-Control': 'no-store' };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: noStore });
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('import'), type: z.enum(['wav', 'mp3', 'm4a', 'flac']), lang: z.enum(SAMPLE_LANGS) }),
  z.object({ action: z.literal('status') }),
  z.object({ action: z.literal('catalogue') }),
  z.object({ action: z.literal('delete') }),
]);

export const Route = createFileRoute('/api/public/desktop-voice-clone')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
        const parsed = Body.safeParse(await request.json().catch(() => ({})));
        if (!parsed.success) return json({ ok: false, error: 'bad_request' }, 400);
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return json({ ok: false, error: 'unauthorized' }, 401);
        const key = process.env['PALABRA_API_KEY'];
        if (!key) return json({ ok: false, error: 'not_configured' }, 503);
        const { cloneDeps, importVoice, removeVoice, voiceStatus } = await import('@/lib/weechat/voice-clone.server');
        const deps = cloneDeps(key, supabaseAdmin);
        const body = parsed.data;
        if (body.action === 'catalogue') {
          const { listVoices } = await import('@/lib/weechat/voice-message.server');
          const { default: previews } = await import('@/lib/weechat/voice-previews.json');
          return json({ ok: true, voices: await listVoices(supabaseAdmin, data.user.id, key), previews });
        }
        // A database lease serializes voice changes across requests and servers. No deleting someone else's
        // old voice or replacing one's own voice while another request is still changing these shared places.
        const lease = crypto.randomUUID();
        const locked = await supabaseAdmin.rpc('voice_import_acquire', { p_token: lease });
        if (locked.error || locked.data !== true) return json({ ok: false, error: 'busy' }, 429);
        try {
          if (body.action === 'status') return json({ ok: true, status: await voiceStatus(deps, data.user.id) });
          if (body.action === 'delete') { const ok = await removeVoice(deps, data.user.id); return json(ok ? { ok } : { ok, error: 'failed' }, ok ? 200 : 502); }
          if (!data.user.app_metadata?.['camera_license']) return json({ ok: false, error: 'license_required' }, 403);
          const reply = await importVoice(deps, data.user.id, { type: body.type, lang: body.lang });
          return json(reply, reply.ok ? 200 : reply.error === 'full' ? 409 : 502);
        } finally {
          await supabaseAdmin.rpc('voice_import_release', { p_token: lease });
        }
      },
    },
  },
});
