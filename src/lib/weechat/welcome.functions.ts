import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// No browser-supplied recipient, user ID or template: only the verified caller.
export const sendAccountWelcome = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.auth.getUser();
    if (error || !data.user || data.user.id !== context.userId) throw new Error('Unauthorized');
    const { deliverWelcome } = await import('../email-templates/welcome-delivery.server');
    const { sendTemplateEmail } = await import('../email-templates/send-email');
    try {
      // The member's saved interface language decides the language of the message.
      const { data: profile } = await context.supabase.from('profiles').select('ui_locale').eq('id', context.userId).maybeSingle();
      return await deliverWelcome(data.user, {
        send: sendTemplateEmail,
        mark: async (userId, outcome) => {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
            app_metadata: { weechat_welcome_v1: outcome },
          });
          if (updateError) throw new Error('Welcome delivery status could not be saved');
        },
      }, profile?.ui_locale === 'en' ? 'en' : 'fr');
    } catch {
      // A failed welcome must never block account access. A later visit can retry
      // with the same provider idempotency key; do not bypass suppression.
      console.error('[welcome] Account welcome failed');
      return { status: 'unavailable' } as const;
    }
  });