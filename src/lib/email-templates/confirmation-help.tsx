import React from 'react';
import { Button, Text } from '@react-email/components';
import { EmailFrame, emailLocale, styles } from './email-kit';
import { CONFIRMATION_PAGE, confirmationCopy } from '../weechat/confirmation-reminder';
import type { TemplateEntry } from './registry';

const ConfirmationHelp = ({ name = '', locale: value = 'fr' }: { name?: string; locale?: string }) => {
  const locale = emailLocale(value), c = confirmationCopy(name, locale);
  return <EmailFrame locale={locale} name={name} preview={c.subject} title={c.subject}>
    {c.paragraphs.map(p => <Text key={p} style={styles.text}>{p}</Text>)}
    <Button href={CONFIRMATION_PAGE} style={styles.button}>{locale === 'en' ? 'Open the sign-in page' : 'Ouvrir la page de connexion'}</Button>
  </EmailFrame>;
};
export const template = {
  component: ConfirmationHelp,
  subject: (d: Record<string, unknown>) => confirmationCopy('', emailLocale(d['locale'])).subject,
  displayName: 'Aide à la confirmation du compte',
  previewData: { name: 'Awa', locale: 'fr' },
} satisfies TemplateEntry;
