import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
/** The caller's own live broadcasting rights, judged with the server clock. */
export const getStreamPass = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('get_stream_pass');
  if (error) return { ready: false, replayUntil: null, liveUntil: null, replayActive: false, liveActive: false };
  const row = data[0];
  return { ready: true, replayUntil: row?.replay_until ?? null, liveUntil: row?.live_until ?? null, replayActive: row?.replay_active === true, liveActive: row?.live_active === true };
});
