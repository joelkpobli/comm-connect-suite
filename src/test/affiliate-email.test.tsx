import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { template } from '@/lib/email-templates/affiliate-invitation';
import { sendTemplateEmail } from '@/lib/email-templates/send-email';
describe('Invitation affiliation', () => {
  it('explique la commission unique et les frais dans les deux langues', () => {
    const fr = renderToStaticMarkup(createElement(template.component, { locale: 'fr' }));
    const en = renderToStaticMarkup(createElement(template.component, { locale: 'en' }));
    expect(fr).toContain('une seule fois par personne'); expect(fr).toContain('frais d’envoi déduits');
    expect(en).toContain('once per person'); expect(en).toContain('transfer fees deducted');
    expect(fr).toContain('https://www.weechat.online/affiliation'); expect(en).toContain('https://t.me/weechat3');
  });
  it('ne peut pas partir via le service d’e-mails de l’application', async () => {
    await expect(sendTemplateEmail('affiliate-invitation', 'test@example.com')).rejects.toThrow('Marketing template');
  });
});
