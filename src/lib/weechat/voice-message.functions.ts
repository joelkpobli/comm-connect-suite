import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { voiceMessageInput } from './voice-message';

export const getVoiceChoices = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { listVoices } = await import('./voice-message.server');
  return listVoices(supabaseAdmin, context.userId, process.env['PALABRA_API_KEY']);
});

/** Whether the caller pays with audio time, or still has the free trial. */
export const getVoiceAccess = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { voiceAccess } = await import('./voice-message.server');
  return voiceAccess(supabaseAdmin, context.userId);
});

export const makeVoiceMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => voiceMessageInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { createVoiceMessage } = await import('./voice-message.server');
    return createVoiceMessage(data, { admin: supabaseAdmin, userId: context.userId, requestId: crypto.randomUUID(), keys: { palabra: process.env['PALABRA_API_KEY'], deepgram: process.env['DEEPGRAM_API_KEY'] } });
  });
