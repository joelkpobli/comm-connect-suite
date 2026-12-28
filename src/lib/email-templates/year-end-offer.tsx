import { Button, Img, Link, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
import { DASHBOARD_URL, DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles, whatsappMessage } from './email-kit';
import { CAMERA_SWAP_GIFT_MINUTES } from '../weechat/gifts';
import { WHATSAPP_CHANNEL_URL } from '../weechat/contact';

interface Props { locale?: string; name?: string; unsubscribeUrl?: string }
const SITE = 'https://www.weechat.online';
const SUBJECT = {
  fr: 'Maintenance terminée : relancez Weechat pour découvrir les nouveautés',
  en: 'Maintenance complete: restart Weechat to see what is new',
};

export function YearEndOffer({ locale, name, unsubscribeUrl }: Props) {
  const l = emailLocale(locale), fr = l === 'fr';
  return <EmailFrame locale={l} name={name} preview={fr ? 'Fermez puis rouvrez Weechat. L’offre de fin d’année continue jusqu’au 31 décembre.' : 'Close and reopen Weechat. The year-end offer runs until December 31.'} title={fr ? 'Terminez l’année avec Weechat' : 'End the year with Weechat'} banner={<Section style={{ backgroundColor: '#070B12', borderRadius: '10px', borderBottom: '4px solid #19B5FE', padding: '14px 18px' }}><Img src={`${SITE}/icon-192.png`} width="36" height="36" alt="" style={{ display: 'inline-block', verticalAlign: 'middle' }} /><span style={{ color: '#ffffff', fontSize: '22px', fontWeight: 700, marginLeft: '12px' }}>Weechat</span></Section>}>
    <Text style={styles.text}><strong>{fr ? 'Notre maintenance est terminée.' : 'Our maintenance is complete.'}</strong><br />
      {fr ? 'Si Weechat est déjà installé, fermez-le complètement puis rouvrez-le : la mise à jour s’installe toute seule.' : 'If Weechat is already installed, close it completely and reopen it: the update installs itself.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Les nouveautés :' : 'What is new:'}</strong><br />
      {fr ? '• Des tenues prêtes à choisir : pulls, maillots, tenues africaines, vestes et tenues chic.' : '• Ready-made outfits: sweaters, jerseys, African outfits, jackets and formal wear.'}<br />
      {fr ? '• « Mes avatars » : vos photos importées restent à portée de main.' : '• “My avatars”: your imported photos stay one click away.'}<br />
      {fr ? '• Weechat Streaming pour vos directs sur les réseaux.' : '• Weechat Streaming for your social lives.'}<br />
      {fr ? '• Des écrans plus aérés et plus faciles à suivre.' : '• Roomier screens that are easier to follow.'}</Text>
    <Text style={styles.text}>{fr ? `Merci pour votre inscription sur Weechat. Pour bien terminer l’année, nous offrons ${CAMERA_SWAP_GIFT_MINUTES} minutes d’appel vidéo avec avatar réaliste à tous les membres qui activent leur accès payant.` : `Thank you for signing up to Weechat. To end the year, we are offering ${CAMERA_SWAP_GIFT_MINUTES} minutes of realistic-avatar video calls to members who activate their paid access.`}</Text>
    <Text style={styles.text}>{fr ? 'Utilisez votre avatar pour vos appels sur WhatsApp, Telegram et d’autres applications sur ordinateur, selon leur compatibilité avec la caméra virtuelle.' : 'Use your avatar for calls on WhatsApp, Telegram and other desktop apps, subject to their virtual-camera compatibility.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Votre accès comprend :' : 'Your access includes:'}</strong><br />
      {fr ? '• Une licence à vie, sans abonnement.' : '• A lifetime licence, with no subscription.'}<br />
      {fr ? `• ${CAMERA_SWAP_GIFT_MINUTES} minutes d’appel vidéo avec avatar offertes dans le mode visuel.` : `• ${CAMERA_SWAP_GIFT_MINUTES} free minutes of avatar video calls in visual mode.`}<br />
      {fr ? '• 2 mois offerts de diffusion en direct sur vos réseaux, selon les accès de votre plateforme.' : '• 2 free months of social live broadcasting, subject to your platform’s access rules.'}<br />
      {fr ? '• 72 heures de diffusion vidéo en boucle, valables 1 an.' : '• 72 hours of looping video broadcasts, valid for 1 year.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Comment en profiter ?' : 'How to claim the offer'}</strong><br />
      {fr ? '1. Connectez-vous et activez votre accès payant.' : '1. Sign in and activate your paid access.'}<br />
      {fr ? '2. Installez Weechat sur votre PC Windows 10 ou 11, 64 bits.' : '2. Install Weechat on your 64-bit Windows 10 or 11 PC.'}<br />
      {fr ? `3. Vos ${CAMERA_SWAP_GIFT_MINUTES} minutes sont ajoutées automatiquement à votre compte, une seule fois.` : `3. Your ${CAMERA_SWAP_GIFT_MINUTES} minutes are added to your account automatically, once only.`}</Text>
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

export const template: TemplateEntry = { component: YearEndOffer, subject: props => SUBJECT[emailLocale(props['locale'])], displayName: 'Mise à jour et offre de fin d’année · marketing', previewData: { locale: 'fr', name: 'Awa' } };