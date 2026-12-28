// Marketing e-mails: sent only from the Founder space through Resend, each with a personal unsubscribe link.
import { Button, Img, Link, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
import { DASHBOARD_URL, DOWNLOAD_URL, EmailFrame, TELEGRAM_URL, emailLocale, styles, whatsappMessage } from './email-kit';
import { CAMERA_SWAP_GIFT_MINUTES } from '../weechat/gifts';
import { WHATSAPP_CHANNEL_URL } from '../weechat/contact';
import { CAMERA_STREAM_DAYS } from '../weechat/stream-pass';
import { CAMERA_STUDIO_BONUS_SECONDS } from '../weechat/studio-hours';
import setupThumb from '../../assets/demos/weechat-guide-vignette.jpg.asset.json';
import setupVideo from '../../assets/demos/weechat-guide-nettete-4k.mp4.asset.json';
import liveThumb from '../../assets/demos/weechat-direct-vignette.jpg.asset.json';
import liveVideo from '../../assets/demos/weechat-direct-1080.mp4.asset.json';

// E-mail clients need absolute addresses.
const SITE = 'https://www.weechat.online';
const CAMERA_URL = `${SITE}/credits#camera`;

interface Props { locale?: string; name?: string; unsubscribeUrl?: string }
type Step = '1h' | '24h' | '72h';

const COPY = {
  fr: {
    '1h': { subject: 'Merci pour votre inscription : voyez Weechat en action', title: 'Merci de nous avoir rejoints', intro: 'Merci pour votre inscription sur Weechat. Vous avez commencé l’activation de Weechat Camera sans la terminer. Avant de décider, regardez le logiciel fonctionner.' },
    '24h': { subject: 'Qu’est-ce qui vous a bloqué ? Nous vous accompagnons', title: 'Dites-nous ce qui vous bloque', intro: 'Merci encore pour votre inscription. Le paiement, l’installation, la configuration ou un doute sur le résultat ? Dites-le-nous : nous vous accompagnons étape par étape jusqu’à votre premier appel.' },
    '72h': { subject: 'Dernier rappel pour votre caméra Weechat', title: 'Quand vous serez prêt', intro: 'Merci pour votre inscription. C’est notre dernier message au sujet de cette activation : revoyez les démonstrations et revenez à votre rythme.' },
  },
  en: {
    '1h': { subject: 'Thank you for signing up: see Weechat in action', title: 'Thank you for joining us', intro: 'Thank you for signing up to Weechat. You started activating Weechat Camera but did not finish. Before you decide, watch the software working.' },
    '24h': { subject: 'What stopped you? We will guide you', title: 'Tell us what is blocking you', intro: 'Thank you again for signing up. Payment, installation, setup or doubts about the result? Tell us: we will guide you step by step to your first call.' },
    '72h': { subject: 'A last reminder about your Weechat camera', title: 'Whenever you are ready', intro: 'Thank you for signing up. This is our last message about this activation: watch the demonstrations again and come back at your own pace.' },
  },
} as const;

const banner = (
  <Section style={{ backgroundColor: '#070B12', borderRadius: '10px', borderBottom: '4px solid #19B5FE', padding: '14px 18px' }}>
    <Img src={`${SITE}/icon-192.png`} width="36" height="36" alt="" style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '8px' }} />
    <span style={{ color: '#ffffff', fontSize: '22px', fontWeight: 700, verticalAlign: 'middle', marginLeft: '12px' }}>Weechat</span>
  </Section>
);

function Video({ href, image, title }: { href: string; image: string; title: string }) {
  return <Section style={{ margin: '16px 0' }}>
    <Link href={href}><Img src={image} width="512" alt={title} style={{ width: '100%', height: 'auto', borderRadius: '10px', border: '1px solid #cbd5e1' }} /></Link>
    <Text style={{ margin: '8px 0 0' }}><Link href={href} style={styles.link}>▶ {title}</Link></Text>
  </Section>;
}

function CameraRecovery({ step, locale, name, unsubscribeUrl }: Props & { step: Step }) {
  const l = emailLocale(locale); const fr = l === 'fr'; const c = COPY[l][step];
  return <EmailFrame locale={l} name={name} preview={c.subject} title={c.title} banner={banner}>
    <Text style={styles.text}>{c.intro}</Text>
    <Video href={`${SITE}${setupVideo.url}`} image={`${SITE}${setupThumb.url}`} title={fr ? '1. Préparer Swap Live dans le logiciel (3 min 35)' : '1. Set up Swap Live in the software (3 min 35)'} />
    <Video href={`${SITE}${liveVideo.url}`} image={`${SITE}${liveThumb.url}`} title={fr ? '2. L’avatar suit les mouvements en direct (2 min 13)' : '2. The avatar follows movements live (2 min 13)'} />
    <Text style={styles.text}><strong>{fr ? 'Avec l’activation de Weechat Camera :' : 'With Weechat Camera activation:'}</strong><br />
      {fr ? '• La licence caméra à vie, sans abonnement.' : '• A lifetime camera licence, with no subscription.'}<br />
      {fr ? `• ${CAMERA_SWAP_GIFT_MINUTES} minutes d’appel vidéo avec avatar offertes (mode visuel).` : `• ${CAMERA_SWAP_GIFT_MINUTES} free minutes of avatar video calls (visual mode).`}<br />
      {fr ? `• 2 mois offerts (${CAMERA_STREAM_DAYS} jours) de lives sur vos réseaux : Weechat Streaming avec une vidéo, votre caméra ou votre écran, selon les accès de votre plateforme.` : `• 2 months free (${CAMERA_STREAM_DAYS} days) of social lives: replay a video as a live or go live with your camera, subject to your platform’s access rules.`}<br />
      {fr ? `• La diffusion en boucle : ${CAMERA_STUDIO_BONUS_SECONDS / 3600} heures de vidéos dans Weechat Camera, valables 1 an.` : `• Looping videos: ${CAMERA_STUDIO_BONUS_SECONDS / 3600} hours in Weechat Camera, valid for 1 year.`}</Text>
    <Button href={CAMERA_URL} style={styles.button}>{fr ? 'Activer Weechat Camera' : 'Activate Weechat Camera'}</Button>
    <Text style={styles.note}>{fr ? 'Sur PC Windows 10 ou 11. Les appels avec avatar utilisent le solde de points du compte. Les éventuels bonus promotionnels sont attribués séparément, selon les conditions de l’offre.' : 'For Windows 10 or 11 PCs. Avatar calls use the account’s points balance. Any promotional bonuses are granted separately under the offer’s terms.'}</Text>
    <Text style={styles.text}><strong>{fr ? 'Qu’est-ce qui vous a arrêté ?' : 'What stopped you?'}</strong></Text>
    <Link href={whatsappMessage(fr ? 'Bonjour Weechat, je souhaite être accompagné pour activer Weechat Camera. Ce qui me bloque : ' : 'Hello Weechat, I would like help activating Weechat Camera. What is blocking me: ')} style={styles.choice}>{fr ? 'Me faire accompagner sur WhatsApp, étape par étape' : 'Get step-by-step help on WhatsApp'}</Link>
    <Text style={styles.text}><strong>{fr ? 'Rejoignez la communauté Weechat' : 'Join the Weechat community'}</strong><br />{fr ? 'Pour apprendre l’inscription, la configuration et les appels :' : 'To learn sign-up, setup and calls:'}</Text>
    <Link href={WHATSAPP_CHANNEL_URL} style={styles.choice}>{fr ? 'Rejoindre la chaîne WhatsApp' : 'Join the WhatsApp channel'}</Link>
    <Link href={TELEGRAM_URL} style={styles.choice}>{fr ? 'Rejoindre le canal Telegram' : 'Join the Telegram channel'}</Link>
    <Text style={styles.text}><Link href={DOWNLOAD_URL} style={styles.link}>{fr ? 'Télécharger le logiciel' : 'Download the software'}</Link> · <Link href={DASHBOARD_URL} style={styles.link}>{fr ? 'Mon tableau de bord' : 'My dashboard'}</Link></Text>
    <Text style={styles.note}>{fr ? 'Vous recevez cet e-mail parce que vous avez commencé l’activation de Weechat Camera.' : 'You receive this e-mail because you started activating Weechat Camera.'}<br />JK Software Services LLC · 30 N Gould St, Ste R, Sheridan, WY 82801, USA</Text>
    {unsubscribeUrl ? <Text style={styles.note}><Link href={unsubscribeUrl} style={styles.link}>{fr ? 'Ne plus recevoir ces e-mails' : 'Unsubscribe from these e-mails'}</Link></Text>
      : <Text style={styles.note}>{fr ? 'Aperçu : le lien personnel de désinscription apparaît ici dans l’e-mail envoyé.' : 'Preview: the personal unsubscribe link appears here in the sent e-mail.'}</Text>}
  </EmailFrame>;
}

function entry(step: Step, label: string): TemplateEntry {
  return {
    component: (props: Props) => <CameraRecovery {...props} step={step} />,
    subject: data => COPY[emailLocale(data['locale'])][step].subject,
    displayName: `Relance caméra · ${label} · marketing`,
    previewData: { locale: 'fr', name: 'Awa' },
  };
}
export const cameraRecovery1h = entry('1h', '1 heure');
export const cameraRecovery24h = entry('24h', '24 heures');
export const cameraRecovery72h = entry('72h', '72 heures · dernier rappel');
