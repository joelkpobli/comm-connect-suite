import { whatsappMessage } from '../email-templates/email-kit';

export const CONFIRMATION_PAGE = 'https://www.weechat.online/connexion';
export const CONFIRMATION_HELP_MARK = 'weechat_confirmation_help_v1';
export type ReminderLocale = 'fr' | 'en';
export function confirmationCopy(name: string, locale: ReminderLocale) {
  const greeting = locale === 'en' ? 'Hello' : 'Bonjour';
  const subject = locale === 'en' ? 'Complete your Weechat account confirmation' : 'Finalisez la confirmation de votre compte Weechat';
  const paragraphs = locale === 'en' ? [
    'You signed up for Weechat, but your email address has not yet been confirmed.',
    'Open the confirmation email and click its link. Please also check your Spam or Promotions folder.',
    'If the link has expired or you cannot find the email, open the sign-in page, enter the email address used to register, and click “Resend confirmation email”.',
  ] : [
    'Vous vous êtes inscrit sur Weechat, mais votre adresse e-mail n’a pas encore été confirmée.',
    'Ouvrez l’e-mail de confirmation et cliquez sur son lien. Vérifiez aussi vos dossiers Spams ou Promotions.',
    'Si le lien a expiré ou si vous ne retrouvez pas l’e-mail, ouvrez la page de connexion, saisissez l’adresse utilisée à l’inscription, puis cliquez sur « Renvoyer l’e-mail de confirmation ».',
  ];
  const helpUrl = whatsappMessage(locale === 'en' ? 'Hello Weechat, I need help confirming my account.' : 'Bonjour Weechat, j’ai besoin d’aide pour confirmer mon compte.');
  const hello = `${greeting}${name.trim() ? ` ${name.trim()}` : ''},`;
  const help = locale === 'en' ? 'Need help? Contact us on WhatsApp:' : 'Besoin d’aide ? Contactez-nous sur WhatsApp :';
  const bye = locale === 'en' ? 'The Weechat team' : 'L’équipe Weechat';
  return { subject, paragraphs, hello, helpUrl, text: [hello, ...paragraphs, CONFIRMATION_PAGE, help, helpUrl, bye].join('\n\n') };
}
export function canRemind(user: { email?: string; email_confirmed_at?: string; banned_until?: string }, now = Date.now()) {
  return Boolean(user.email && !user.email_confirmed_at && !(user.banned_until && Date.parse(user.banned_until) > now));
}
