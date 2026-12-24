// Marketing drafts only. No trigger or delivery until the real-call video is approved.
import { Button, Link, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';
import { EmailFrame, TELEGRAM_URL, emailLocale, styles } from './email-kit';
import { WHATSAPP_CHANNEL_URL } from '../weechat/contact';
import { CAMERA_STREAM_DAYS } from '../weechat/stream-pass';
import { CAMERA_STUDIO_BONUS_SECONDS } from '../weechat/studio-hours';

const CAMERA_URL = 'https://www.weechat.online/credits#camera';
interface Props { locale?: string; name?: string; realCallReady?: boolean; unsubscribeUrl?: string }
type Step = '1h' | '24h' | '72h';
const COPY = {
  fr: {
    '1h': { subject: 'Votre caméra Weechat : regardez avant de décider', title: 'Voyez ce que vous pouvez faire avec Weechat', intro: 'Vous avez commencé l’activation de Weechat Camera sans la terminer. Prenez le temps de regarder la démonstration avant de décider : vous n’avez pas besoin de nous croire sur parole.', outro: 'Si vous souhaitez continuer, vous retrouverez l’activation sur la même page. Aucun abonnement ni renouvellement automatique.' },
    '24h': { subject: 'Une question avant d’activer Weechat Camera ?', title: 'Levons vos doutes, simplement', intro: 'Est-ce le fonctionnement du logiciel, le paiement ou la configuration qui vous a fait hésiter ? Regardez la démonstration et écrivez-nous sur WhatsApp : dites-nous ce qui vous bloque, nous vous guiderons.', outro: 'Weechat fonctionne sur un PC Windows 10 ou 11. Il accompagne vos applications d’appel : vous lancez vous-même votre appel et choisissez Weechat Camera comme caméra.' },
    '72h': { subject: 'Un dernier message pour votre caméra Weechat', title: 'Votre décision, à votre rythme', intro: 'C’est notre dernier rappel concernant cette activation non finalisée. Vous pouvez revoir la démonstration, poser une question ou simplement revenir plus tard, quand vous serez prêt.', outro: 'Aucune urgence, aucune obligation. Nous ne vous enverrons plus de rappel pour cette tentative d’activation.' },
  },
  en: {
    '1h': { subject: 'Your Weechat camera: watch before you decide', title: 'See what you can do with Weechat', intro: 'You started activating Weechat Camera but did not finish. Take a moment to watch the demonstration before deciding: you do not have to take our word for it.', outro: 'If you want to continue, activation is on the same page. No subscription or automatic renewal.' },
    '24h': { subject: 'A question before activating Weechat Camera?', title: 'Let’s clear up your doubts', intro: 'Was it the software, payment or setup that made you hesitate? Watch the demonstration and message us on WhatsApp: tell us what is blocking you and we will guide you.', outro: 'Weechat runs on a Windows 10 or 11 PC. It works alongside your calling apps: you start the call yourself and select Weechat Camera as your camera.' },
    '72h': { subject: 'One last message about your Weechat camera', title: 'Your decision, at your own pace', intro: 'This is our last reminder about this unfinished activation. You can watch the demonstration again, ask a question or come back later when you are ready.', outro: 'No rush, no obligation. We will not send you another reminder for this activation attempt.' },
  },
} as const;

function CameraRecovery({ step, locale, name, realCallReady = false, unsubscribeUrl }: Props & { step: Step }) {
  const l = emailLocale(locale); const fr = l === 'fr'; const c = COPY[l][step];
  return <EmailFrame locale={l} name={name} preview={c.subject} title={c.title}>
    <Text style={styles.text}>{c.intro}</Text>
    <Text style={styles.text}>{realCallReady
      ? (fr ? 'La vidéo vous montre le déroulement d’un vrai appel WhatsApp avec Swap Live. Regardez la préparation dans le logiciel, puis le résultat pendant l’appel.' : 'The video shows a real WhatsApp call with Swap Live. Watch the setup in the software, then the result during the call.')
      : (fr ? 'La démonstration de 3 min 35 montre le choix de l’avatar, les réglages et le démarrage de Swap Live, avec les explications du présentateur.' : 'The 3 min 35 demonstration shows avatar selection, settings and starting Swap Live, with the presenter’s explanations.')}</Text>
    <Button href={CAMERA_URL} style={styles.button}>{fr ? 'Voir les démonstrations avant d’activer' : 'Watch demonstrations before activating'}</Button>
    {step !== '72h' && <>
      <Text style={styles.text}>{fr ? 'Ce que comprend l’activation :' : 'What activation includes:'}<br />
        {fr ? '• La licence Weechat Camera à vie.' : '• A lifetime Weechat Camera licence.'}<br />
        {fr ? `• 2 mois (${CAMERA_STREAM_DAYS} jours) de diffusion sur les réseaux : rediffusion et direct caméra, selon les accès de votre plateforme.` : `• 2 months (${CAMERA_STREAM_DAYS} days) of social broadcasting: replay and camera live, subject to your platform’s access requirements.`}<br />
        {fr ? `• ${CAMERA_STUDIO_BONUS_SECONDS / 3600} heures de vidéos en boucle dans Weechat Camera, valables 1 an.` : `• ${CAMERA_STUDIO_BONUS_SECONDS / 3600} hours of looping videos in Weechat Camera, valid for 1 year.`}</Text>
      <Text style={styles.note}>{fr ? 'La licence n’inclut pas d’appels Swap Live gratuits. Les appels avec avatar nécessitent un pack de points séparé.' : 'The licence does not include free Swap Live calls. Avatar calls require a separate points pack.'}</Text>
    </>}
    <Text style={styles.text}>{c.outro}</Text>
    <Text style={styles.text}>{fr ? 'D’autres démonstrations et guides :' : 'More demonstrations and guides:'}<br />
      <Link href={TELEGRAM_URL} style={styles.link}>{fr ? 'Rejoindre le canal Telegram' : 'Join the Telegram channel'}</Link><br />
      <Link href={WHATSAPP_CHANNEL_URL} style={styles.link}>{fr ? 'Rejoindre la chaîne WhatsApp' : 'Join the WhatsApp channel'}</Link></Text>
    {unsubscribeUrl ? <Text style={styles.note}><Link href={unsubscribeUrl} style={styles.link}>{fr ? 'Ne plus recevoir ces relances' : 'Unsubscribe from these reminders'}</Link></Text>
      : <Text style={styles.note}>{fr ? 'APERÇU UNIQUEMENT — Envoi désactivé. Le lien personnel de désinscription sera ajouté avant tout envoi.' : 'PREVIEW ONLY — Sending disabled. A personal unsubscribe link must be added before sending.'}</Text>}
  </EmailFrame>;
}

function entry(step: Step, label: string): TemplateEntry {
  return {
    component: (props: Props) => <CameraRecovery {...props} step={step} />,
    subject: data => COPY[emailLocale(data['locale'])][step].subject,
    displayName: `Relance caméra · ${label} · marketing (aperçu uniquement)`,
    previewData: { locale: 'fr', name: 'Awa', realCallReady: false },
  };
}
export const cameraRecovery1h = entry('1h', '1 heure');
export const cameraRecovery24h = entry('24h', '24 heures');
export const cameraRecovery72h = entry('72h', '72 heures · dernier rappel');