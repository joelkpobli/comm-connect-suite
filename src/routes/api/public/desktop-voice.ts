import { createFileRoute } from '@tanstack/react-router';

// POST (signed-in Weechat users only): access to the translated voice of the caller's own Swap Live call.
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
        const reply = await openVoice(voiceDeps(key, supabaseAdmin), data.user.id);
        return json(reply, reply.ok ? 200 : reply.error === 'not_in_call' ? 409 : 502);
      },
    },
  },
});
