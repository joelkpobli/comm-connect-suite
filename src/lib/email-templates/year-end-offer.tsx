import { Button, Img, Link, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
import { DASHBOARD_URL, DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles, whatsappMessage } from './email-kit';
import { WHATSAPP_CHANNEL_URL } from '../weechat/contact';

interface Props { locale?: string; name?: string; unsubscribeUrl?: string }
const SITE = 'https://www.weechat.online';
const SUBJECT = {
  fr: 'Offre de fin d’année : 2 minutes d’appel vidéo avec avatar offertes',
  en: 'Year-end offer: 2 free minutes of avatar video calls',
};

export function YearEndOffer({ locale, name, unsubscribeUrl }: Props) {
  const l = emailLocale(locale), fr = l === 'fr';
  return <EmailFrame locale={l} name={name} preview={fr ? 'Activez votre accès avant le 31 décembre et profitez de votre bonus.' : 'Activate your access by December 31 and enjoy your bonus.'} title={fr ? 'Terminez l’année avec Weechat' : 'End the year with Weechat'} banner={<Section style={{ backgroundColor: '#070B12', borderRadius: '10px', borderBottom: '4px solid #19B5FE', padding: '14px 18px' }}><Img src={`${SITE}/icon-192.png`} width="36" height="36" alt="" style={{ display: 'inline-block', verticalAlign: 'middle' }} /><span style={{ color: '#ffffff', fontSize: '22px', fontWeight: 700, marginLeft: '12px' }}>Weechat</span></Section>}>
    <Text style={styles.text}>{fr ? 'Merci pour votre inscription sur Weechat. Pour bien terminer l’année, nous offrons 2 minutes d’appel vidéo avec avatar réaliste à tous les membres qui activent leur accès payant entre maintenant et le 31 décembre 2026 inclus.' : 'Thank you for signing up to Weechat. To end the year, we are offering 2 minutes of realistic-avatar video calls to members who activate their paid access between now and December 31, 2026 inclusive.'}</Text>
    <Text style={styles.text}>{fr ? 'Utilisez votre avatar pour vos appels sur WhatsApp, Telegram et d’autres applications sur ordinateur, selon leur compatibilité avec la caméra virtuelle.' : 'Use your avatar for calls on WhatsApp, Telegram and other desktop apps, subject to their virtual-camera compatibility.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Votre accès comprend :' : 'Your access includes:'}</strong><br />
      {fr ? '• Une licence à vie, sans abonnement.' : '• A lifetime licence, with no subscription.'}<br />
      {fr ? '• 2 minutes d’appel vidéo avec avatar offertes dans le mode visuel.' : '• 2 free minutes of avatar video calls in visual mode.'}<br />
      {fr ? '• 2 mois offerts de diffusion en direct sur vos réseaux, selon les accès de votre plateforme.' : '• 2 free months of social live broadcasting, subject to your platform’s access rules.'}<br />
      {fr ? '• 72 heures de diffusion vidéo en boucle, valables 1 an.' : '• 72 hours of looping video broadcasts, valid for 1 year.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Comment en profiter ?' : 'How to claim the offer'}</strong><br />
      {fr ? '1. Connectez-vous et activez votre accès payant avant la fin du 31 décembre (UTC).' : '1. Sign in and activate your paid access by the end of December 31 (UTC).'}<br />
      {fr ? '2. Installez Weechat sur votre PC Windows 10 ou 11, 64 bits.' : '2. Install Weechat on your 64-bit Windows 10 or 11 PC.'}<br />
      {fr ? '3. Contactez-nous sur WhatsApp après l’activation : notre équipe ajoutera manuellement les 2 minutes à votre compte après vérification, une seule fois.' : '3. Contact us on WhatsApp after activation: our team will manually add the 2 minutes to your account after verification, once only.'}</Text>
    <Button href={`${SITE}/credits#camera`} style={styles.button}>{fr ? 'Profiter de l’offre Weechat' : 'Claim the Weechat offer'}</Button>
    <Text style={styles.note}>{fr ? 'Ce bonus concerne le mode visuel avec votre son d’origine ; il n’inclut pas le mode avec voix transformée et traduction. Les appels supplémentaires nécessitent un pack de points.' : 'This bonus covers visual mode with your original audio; it does not include transformed voice and translation mode. Additional calls require a points pack.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Voyez Weechat en action avant de vous lancer' : 'See Weechat in action before you start'}</strong><br /><Link href={`${SITE}/telecharger`} style={styles.link}>{fr ? 'Regarder les deux démonstrations et télécharger le logiciel' : 'Watch both demonstrations and download the software'}</Link></Text>
    <Link href={WHATSAPP_CHANNEL_URL} style={styles.choice}>{fr ? 'Rejoindre la chaîne WhatsApp : inscription, configuration et appels' : 'Join the WhatsApp channel: sign-up, setup and calls'}</Link>
    <Link href={TELEGRAM_URL} style={styles.choice}>{fr ? 'Voir les démonstrations sur Telegram' : 'See demonstrations on Telegram'}</Link>
    <Text style={styles.text}>{fr ? 'Qu’est-ce qui vous bloque : le paiement, l’installation ou la configuration ? Nous vous accompagnons étape par étape.' : 'What is blocking you: payment, installation or setup? We will guide you step by step.'}</Text>
    <Link href={whatsappMessage(fr ? 'Bonjour Weechat, je souhaite profiter de l’offre de fin d’année et être accompagné. ' : 'Hello Weechat, I would like to claim the year-end offer and get step-by-step help. ')} style={styles.choice}>{fr ? 'Contacter l’équipe sur WhatsApp' : 'Contact the team on WhatsApp'}</Link>
    <Text style={styles.text}><Link href={DOWNLOAD_URL} style={styles.link}>{fr ? 'Télécharger Weechat' : 'Download Weechat'}</Link> · <Link href={DASHBOARD_URL} style={styles.link}>{fr ? 'Mon tableau de bord' : 'My dashboard'}</Link></Text>
    <Text style={styles.note}>JK Software Services LLC · 30 N Gould St, Ste R, Sheridan, WY 82801, USA</Text>
    {unsubscribeUrl ? <Text style={styles.note}><Link href={unsubscribeUrl} style={styles.link}>{fr ? 'Ne plus recevoir ces e-mails' : 'Unsubscribe from these emails'}</Link></Text> : <Text style={styles.note}>{fr ? 'Aperçu : le lien personnel de désinscription apparaîtra dans l’e-mail envoyé.' : 'Preview: the personal unsubscribe link will appear in the sent email.'}</Text>}
  </EmailFrame>;
}

export const template: TemplateEntry = { component: YearEndOffer, subject: props => SUBJECT[emailLocale(props['locale'])], displayName: 'Offre de fin d’année · marketing', previewData: { locale: 'fr', name: 'Awa' } };