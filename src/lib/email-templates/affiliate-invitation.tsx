// Marketing template: preview only. Never send this promotional invitation with
// the app-email sender or add it to the non-promotional welcome message.
import { Button, Link, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
import { EmailFrame, TELEGRAM_URL, emailLocale, styles } from './email-kit';
import { AFFILIATE_RATE_PCT, MIN_PAYOUT_XOF, REFERRAL_DISCOUNT_PCT, fcfa } from '../weechat/affiliate';
interface Props { locale?: string; name?: string }
function AffiliateInvitation({ locale, name }: Props) {
  const l = emailLocale(locale); const fr = l === 'fr';
  return <EmailFrame locale={l} name={name} preview={fr ? 'Recommandez Weechat : une commission sur le premier pack de chaque filleul.' : 'Recommend Weechat: a commission on the first pack of each referral.'} title={fr ? `Recommandez Weechat. Gagnez ${AFFILIATE_RATE_PCT} %.` : `Recommend Weechat. Earn ${AFFILIATE_RATE_PCT}%.`}>
    <Text style={styles.text}>{fr ? 'Vous avez rejoint Weechat. Vous avez une communauté, des collègues ou des proches à qui le logiciel pourrait être utile ? Notre programme d’affiliation vous permet de gagner en le recommandant.' : 'You have joined Weechat. Do you have a community, colleagues or friends who could benefit from the software? Our affiliate programme lets you earn by recommending it.'}</Text>
    <Text style={styles.text}>{fr ? `${AFFILIATE_RATE_PCT} % de commission sur le premier pack de chaque filleul, une seule fois par personne. Nombre de filleuls illimité et partenariat sans date d’expiration. Aucune commission sur la licence caméra, ni sur les achats suivants.` : `${AFFILIATE_RATE_PCT}% commission on each referral’s first pack, once per person. Unlimited referrals and no end date for the partnership. No commission on the camera licence or subsequent purchases.`}</Text>
    <Text style={styles.text}>{fr ? `Votre filleul bénéficie de ${REFERRAL_DISCOUNT_PCT} % de réduction sur son premier pack au paiement Mobile Money. Retrait sur demande dès ${fcfa(MIN_PAYOUT_XOF)}, frais d’envoi déduits du gain. Le paiement est traité par l’équipe.` : `Your referral gets ${REFERRAL_DISCOUNT_PCT}% off their first pack when paying with Mobile Money. Request a payout from ${fcfa(MIN_PAYOUT_XOF, 'en')}, with transfer fees deducted from your earnings. Payments are handled by the team.`}</Text>
    <Text style={styles.text}>{fr ? 'Déposez votre dossier avec vos réseaux et votre communauté. L’équipe étudie votre candidature ; après validation, vous recevez votre lien personnel et votre code. Sans preuve de communauté ? Contactez-nous sur WhatsApp pour expliquer votre cas.' : 'Apply with your social channels and community details. The team reviews your application; once approved, you receive your personal link and code. No proof of community? Contact us on WhatsApp to explain your situation.'}</Text>
    <Button href="https://www.weechat.online/affiliation" style={styles.button}>{fr ? 'Découvrir le programme et candidater' : 'Explore the programme and apply'}</Button>
    <Text style={styles.text}><Link href={TELEGRAM_URL} style={styles.link}>{fr ? 'Voir les démonstrations sur Telegram' : 'Watch demonstrations on Telegram'}</Link></Text>
    <Text style={styles.note}>{fr ? 'Les gains dépendent des premiers achats de vos filleuls. Aucun revenu n’est garanti.' : 'Earnings depend on your referrals’ first purchases. No income is guaranteed.'}</Text>
  </EmailFrame>;
}
export const template = {
  component: AffiliateInvitation,
  subject: (d: Record<string, unknown>) => emailLocale(d['locale']) === 'fr' ? `Gagnez ${AFFILIATE_RATE_PCT} % avec le programme d’affiliation Weechat` : `Earn ${AFFILIATE_RATE_PCT}% with the Weechat affiliate programme`,
  displayName: 'Invitation affiliation · marketing (aperçu uniquement)',
  previewData: { locale: 'fr', name: 'Awa' },
} satisfies TemplateEntry;
