import { createFileRoute } from '@tanstack/react-router';

// POST (signed-in Weechat users only): access to the translated voice of the caller's own Swap Live call.
// Body { kind: 'captions' } asks instead for the subtitles of what the other person says, under the same conditions.
// It is refused unless that call is open in the voice mode and currently paid; nothing is debited here,
// the call's blocks are charged by desktop-charge at the voice rate.
const noStore = { 'Cache-Control': 'no-store' };
const json = (d: unknown, status = 200) => Response.json(d, { status, headers: noStore });

export const Route = createFileRoute('/api/public/desktop-voice')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return json({ ok: false, error: 'unauthorized' }, 401);
        const key = process.env['PALABRA_API_KEY'];
        if (!key) return json({ ok: false, error: 'not_configured' }, 503);
        const { openVoice, voiceDeps } = await import('@/lib/weechat/voice-live.server');
        const body = (await request.json().catch(() => null)) as { kind?: unknown } | null;
        const reply = await openVoice(voiceDeps(key, supabaseAdmin), data.user.id, body?.kind === 'captions' ? 'captions' : 'voice');
        return json(reply, reply.ok ? 200 : reply.error === 'not_in_call' ? 409 : 502);
      },
    },
  },
});
