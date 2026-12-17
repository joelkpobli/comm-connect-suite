import type { User } from '@supabase/supabase-js';
import type { SendTemplateEmailOptions, SendTemplateEmailResult } from './send-email';

// Only confirmations after this rollout are eligible; never mail the existing user list.
export const WELCOME_ENABLED_FROM = '2026-12-17T23:15:00Z';
type WelcomeUser = Pick<User, 'id' | 'email' | 'email_confirmed_at' | 'app_metadata' | 'user_metadata'>;
interface Delivery {
  send: (template: string, recipient: string, options: SendTemplateEmailOptions) => Promise<SendTemplateEmailResult>;
  mark: (userId: string, outcome: 'sent' | 'recipient_suppressed') => Promise<void>;
}

export async function deliverWelcome(user: WelcomeUser, delivery: Delivery, locale: 'fr' | 'en' = 'fr') {
  const confirmedAt = Date.parse(user.email_confirmed_at ?? '');
  if (!user.email || !Number.isFinite(confirmedAt) || confirmedAt < Date.parse(WELCOME_ENABLED_FROM)) return { status: 'ineligible' } as const;
  if (user.app_metadata['weechat_welcome_v1']) return { status: 'already_processed' } as const;
  const rawName: unknown = user.user_metadata['display_name'] ?? user.user_metadata['full_name'];
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, 80) : '';
  const result = await delivery.send('welcome', user.email, {
    templateData: name ? { name, locale } : { locale },
    idempotencyKey: `welcome-v1-${user.id}`,
  });
  const outcome = result.sent ? 'sent' : 'recipient_suppressed';
  await delivery.mark(user.id, outcome);
  return { status: outcome };
}