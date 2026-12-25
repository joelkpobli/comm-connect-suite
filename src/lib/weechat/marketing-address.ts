import { isCompleteEmail } from './email-suggestion';

/** False for addresses that can never receive mail: incomplete ones and reserved test domains. */
export function isSendableAddress(email: string): boolean {
  return isCompleteEmail(email) && !/@(example\.(com|org|net)|test\.com)$/i.test(email.trim());
}

/** Resend refused this one recipient; other refusals (limit, key, domain) concern the whole send. */
export function isRecipientRefusal(status: number, detail: string): boolean {
  return status === 422 && /`to` field/i.test(detail);
}
