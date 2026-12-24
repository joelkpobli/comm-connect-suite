// Delivery of camera reminders through the owner's Resend account (server only).
import { createElement } from 'react';
import { render } from '@react-email/render';
import { cameraRecovery1h, cameraRecovery24h, cameraRecovery72h } from '../email-templates/camera-recovery';
import { RECOVERY_FROM, type RecoveryStep } from './camera-recovery';

const TEMPLATES = { '1h': cameraRecovery1h, '24h': cameraRecovery24h, '72h': cameraRecovery72h };

export async function renderRecovery(step: RecoveryStep, props: { locale: 'fr' | 'en'; name: string; unsubscribeUrl?: string }) {
  const template = TEMPLATES[step];
  const element = createElement(template.component, props);
  return {
    subject: typeof template.subject === 'function' ? template.subject(props) : template.subject,
    html: await render(element),
    text: await render(element, { plainText: true }),
  };
}

export type RecoveryMail = { to: string; subject: string; html: string; text: string; unsubscribe: string };
/** refused: Resend answered that nothing was sent. unknown: it may have left, so it is never resent. */
export type SendOutcome = { kind: 'sent'; id: string } | { kind: 'refused'; status: number; detail: string } | { kind: 'unknown' };

export async function sendViaResend(mail: RecoveryMail, idempotencyKey: string, fetcher: typeof fetch = fetch): Promise<SendOutcome> {
  const gateway = process.env['LOVABLE_API_KEY'];
  // RESEND_API_KEY_1 is the connection that holds the verified mail.weechat.online domain.
  const resend = process.env['RESEND_API_KEY_1'];
  if (!gateway || !resend) return { kind: 'refused', status: 0, detail: 'Connexion Resend non configurée' };
  try {
    const response = await fetcher('https://connector-gateway.lovable.dev/resend/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gateway}`, 'X-Connection-Api-Key': resend, 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({
        from: RECOVERY_FROM, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text,
        headers: { 'List-Unsubscribe': `<${mail.unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      console.error(`Resend request failed [${response.status}]: ${detail}`);
      return response.status >= 500 ? { kind: 'unknown' } : { kind: 'refused', status: response.status, detail };
    }
    const body = await response.json() as { id?: string };
    return body.id ? { kind: 'sent', id: body.id } : { kind: 'unknown' };
  } catch (error) {
    console.error('Resend request not confirmed', error instanceof Error ? error.message : error);
    return { kind: 'unknown' };
  }
}

export type RecoveryLedger = {
  /** Claims the step for this person; false when it was already claimed. */
  reserve: () => Promise<boolean>;
  confirm: (providerId: string) => Promise<void>;
  release: () => Promise<void>;
};

export async function deliverRecovery(ledger: RecoveryLedger, send: () => Promise<SendOutcome>) {
  if (!await ledger.reserve()) return { kind: 'duplicate' as const };
  const outcome = await send();
  if (outcome.kind === 'sent') await ledger.confirm(outcome.id);
  if (outcome.kind === 'refused') await ledger.release();
  return outcome;
}
