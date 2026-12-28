import { describe, expect, it } from 'vitest';
import { toWhatsappNumber } from '@/lib/weechat/whatsapp-number';

describe('numéro WhatsApp au format international', () => {
  it('ajoute l’indicatif du pays choisi', () => {
    expect(toWhatsappNumber('CI', '05 04 98 95 23')).toBe('+2250504989523');
    expect(toWhatsappNumber('BJ', '01 97 00 00 00')).toBe('+2290197000000');
    expect(toWhatsappNumber('FR', '06 12 34 56 78')).toBe('+33612345678');
    expect(toWhatsappNumber('NG', '0803 123 4567')).toBe('+2348031234567');
  });
  it('n’ajoute pas deux fois un indicatif déjà saisi', () => {
    expect(toWhatsappNumber('CI', '+225 05 04 98 95 23')).toBe('+2250504989523');
    expect(toWhatsappNumber('FR', '00225 05 04 98 95 23')).toBe('+2250504989523');
    expect(toWhatsappNumber('SN', '221 77 123 45 67')).toBe('+221771234567');
  });
  it('refuse ce qui n’est pas un numéro', () => {
    for (const typed of ['', '12', 'abc', '07 00 abc', '+0 123 456 789']) expect(toWhatsappNumber('CI', typed)).toBeNull();
  });
});
