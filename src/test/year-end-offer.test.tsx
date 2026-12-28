import { describe, expect, it } from 'vitest';
import { canReceiveYearEnd, YEAR_END_BONUS_POINTS, YEAR_END_CAMPAIGN, yearEndActive } from '@/lib/weechat/year-end-offer';
import { sendTemplateEmail } from '@/lib/email-templates/send-email';

const now = Date.parse('2026-12-25T00:00:00Z');
const account = { email: 'member@example.com', email_confirmed_at: '2026-12-20T00:00:00Z' };
describe('Offre de fin d’année', () => {
  it('annonce désormais trois minutes de mode visuel', () => { expect(YEAR_END_BONUS_POINTS).toBe(360); });
  it('inclut le 31 décembre et ferme au 1er janvier UTC', () => {
    expect(yearEndActive(Date.parse('2026-12-31T23:59:59Z'))).toBe(true);
    expect(yearEndActive(Date.parse('2027-01-01T00:00:00Z'))).toBe(false);
    expect(yearEndActive(Date.parse('2026-12-23T00:00:00Z'))).toBe(false);
  });
  it('accepte les inscrits confirmés, sans exiger un abandon', () => { expect(canReceiveYearEnd(account, false, false, now)).toBe(true); });
  it('part comme un nouvel envoi, distinct de la première offre déjà reçue', () => { expect(YEAR_END_CAMPAIGN).not.toBe('year-end-2026'); });
  it('exclut les désinscrits', () => { expect(canReceiveYearEnd(account, true, false, now)).toBe(false); });
  it('exclut un envoi déjà réservé ou effectué', () => { expect(canReceiveYearEnd(account, false, true, now)).toBe(false); });
  it('exclut les comptes suspendus', () => { expect(canReceiveYearEnd({ ...account, banned_until: '2027-01-01T00:00:00Z' }, false, false, now)).toBe(false); });
  it('exclut les comptes non confirmés', () => { expect(canReceiveYearEnd({ email: account.email }, false, false, now)).toBe(false); });
  it('ne passe jamais par les e-mails de l’application', async () => { await expect(sendTemplateEmail('year-end-offer', account.email)).rejects.toThrow('Marketing template'); });
});