import type { User } from '@supabase/supabase-js';
import type { SendTemplateEmailOptions, SendTemplateEmailResult } from './send-email';
import { canRemind, CONFIRMATION_HELP_MARK, type ReminderLocale } from '../weechat/confirmation-reminder';

type Account = Pick<User, 'id' | 'email' | 'email_confirmed_at' | 'banned_until' | 'app_metadata'>;
export async function deliverConfirmationHelp(user: Account, name: string, locale: ReminderLocale, delivery: {
  send: (template: string, recipient: string, options: SendTemplateEmailOptions) => Promise<SendTemplateEmailResult>;
  mark: (outcome: 'sent' | 'recipient_suppressed') => Promise<void>;
}) {
  if (!canRemind(user)) return { ok: false, error: 'Ce compte est confirmé, suspendu ou sans adresse e-mail.' };
  if (user.app_metadata[CONFIRMATION_HELP_MARK]) return { ok: false, error: 'Cette aide a déjà été traitée. Consultez le suivi des e-mails.' };
  const result = await delivery.send('confirmation-help', user.email!, {
    templateData: { name, locale }, idempotencyKey: `confirmation-help-v1-${user.id}`,
  });
  const outcome = result.sent ? 'sent' : 'recipient_suppressed';
  await delivery.mark(outcome);
  return result.sent ? { ok: true } : { ok: false, error: 'Cette adresse ne peut pas recevoir cette aide (désinscription ou adresse bloquée).' };
}
