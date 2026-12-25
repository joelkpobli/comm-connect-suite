import { describe, expect, it } from 'vitest';
import { isRecipientRefusal, isSendableAddress } from '@/lib/weechat/marketing-address';
import { suggestEmailCorrection } from '@/lib/weechat/email-suggestion';

describe('Adresses des envois', () => {
  it('refuse une adresse incomplète ou de test', () => {
    expect(isSendableAddress('name@gmail')).toBe(false);
    expect(isSendableAddress('rls-a-1@example.com')).toBe(false);
    expect(isSendableAddress('name@gmail.com')).toBe(true);
    expect(isSendableAddress('a1b2@privaterelay.appleid.com')).toBe(true);
  });
  it('n’ignore que le refus d’un destinataire, pas une limite ou une panne de l’expéditeur', () => {
    expect(isRecipientRefusal(422, 'Invalid `to` field.')).toBe(true);
    expect(isRecipientRefusal(429, 'daily_quota_exceeded')).toBe(false);
    expect(isRecipientRefusal(422, 'Invalid `from` field.')).toBe(false);
    expect(isRecipientRefusal(403, 'domain is not verified')).toBe(false);
  });
  it('propose la fin manquante', () => {
    expect(suggestEmailCorrection('name@gmail')).toBe('name@gmail.com');
  });
});
