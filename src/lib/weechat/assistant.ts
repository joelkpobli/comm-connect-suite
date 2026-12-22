// Browser-safe rules and ready-made answers of the Weechat assistant.
// Ready-made answers cost nothing: they never reach the AI provider.
import { z } from 'zod';
import { AFFILIATE_RATE_PCT, MIN_PAYOUT_XOF, REFERRAL_DISCOUNT_PCT, fcfa } from './affiliate';
import { cameraLicense } from './landing-copy';
import { CAMERA_STREAM_DAYS } from './stream-pass';
import { TELEGRAM_CHANNEL_URL, WHATSAPP_CHANNEL_URL } from './contact';

export type AssistantLocale = 'fr' | 'en';
export const ASSISTANT_NAME: Record<AssistantLocale, string> = { fr: 'Assistant Weechat', en: 'Weechat Assistant' };

/** Limits that protect the owner's AI key. */
export const MAX_QUESTION_CHARS = 500;
export const HISTORY_MESSAGES = 6;
export const DAILY_QUESTIONS_PER_VISITOR = 20;
export const DAILY_QUESTIONS_TOTAL = 1500;
export const DAILY_TICKETS_PER_VISITOR = 5;

/** The AI ends its reply with this mark when a person must take over. */
export const TICKET_MARK = '[TICKET]';
export function splitReply(raw: string): { text: string; escalate: boolean } {
  const escalate = raw.includes(TICKET_MARK);
  return { text: raw.split(TICKET_MARK).join('').trim(), escalate };
}

const turn = z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(1500) });
export const askSchema = z.object({ locale: z.enum(['fr', 'en']), messages: z.array(turn).min(1).max(12) })
  .refine(v => { const last = v.messages[v.messages.length - 1]; return last?.role === 'user' && last.text.length <= MAX_QUESTION_CHARS; }, 'question');
export type AskInput = z.infer<typeof askSchema>;

export const ticketSchema = z.object({
  locale: z.enum(['fr', 'en']),
  contact: z.string().trim().min(3).max(255),
  message: z.string().trim().min(5).max(2000),
  page: z.string().max(200).optional(),
  transcript: z.array(turn).max(8).optional(),
  website: z.string().max(0).optional(),
});

export type QuickAnswer = { id: string; q: string; a: string; link?: { to: '/affiliation' | '/telecharger' | '/credits' | '/traduction'; label: string } | { href: string; label: string } };

export function quickAnswers(locale: AssistantLocale): QuickAnswer[] {
  const cam = `${cameraLicense.price.XOF} FCFA`;
  return locale === 'fr' ? [
    { id: 'call', q: 'Faire un appel vidéo avec un avatar', a: `1. Installez Weechat sur votre PC Windows et connectez-vous.\n2. Ouvrez « Swap Live », choisissez votre avatar et votre webcam, puis cliquez sur « Démarrer ».\n3. Dans votre application d'appel (WhatsApp Web dans Chrome ou Edge, Zoom, Teams, TikTok Live Studio), ouvrez les réglages vidéo et choisissez la caméra « Weechat Camera ».\n\nIl faut des points et la licence Weechat Camera (${cam}, payée une seule fois). Avant de démarrer : lumière de face, caméra à hauteur des yeux, connexion stable.`, link: { to: '/telecharger', label: 'Télécharger et voir le guide' } },
    { id: 'voice', q: 'Parler et être entendu dans une autre langue', a: `Deux façons :\n• Traduction vocale dans le navigateur : ouvrez « Traduction », choisissez la langue que vous parlez et celle que l'autre entend, puis autorisez le micro. Elle utilise vos minutes de traduction.\n• Swap Live « Voix & Traduction » dans le logiciel Windows : l'avatar et la voix traduite ensemble.\n\nPour envoyer la voix traduite dans un appel sur PC, installez VB-CABLE (gratuit) : choisissez « CABLE Input » comme sortie dans Weechat et le micro « CABLE Output » dans votre application d'appel. Vous continuez à écouter votre interlocuteur dans votre casque.`, link: { to: '/traduction', label: 'Ouvrir la traduction' } },
    { id: 'stream', q: 'Diffuser une vidéo en boucle ou un direct', a: `Dans le logiciel Windows :\n• Rediffusion en direct : une vidéo déjà enregistrée passe en continu sur YouTube, Facebook, TikTok ou Twitch, et recommence seule à la fin.\n• Direct caméra : votre caméra ou l'écran du PC part en direct avec votre micro.\n• Studio Diffusion Vidéo : une vidéo passe en boucle dans « Weechat Camera », pendant un appel par exemple.\n\nLes deux diffusions en direct ne consomment pas de points : ${CAMERA_STREAM_DAYS / 30} mois sont offerts à l'activation de Weechat Camera, puis un pass de 7 jours, 30 jours ou 1 an.`, link: { to: '/telecharger', label: 'Voir les guides de diffusion' } },
    { id: 'pay', q: 'Points, packs et paiement', a: `Weechat fonctionne sans abonnement : vous achetez un pack, puis vous consommez.\n• Packs de points : pour Swap Live et le Studio.\n• Packs Audio : des minutes de traduction vocale.\n• Licence Weechat Camera : ${cam}, une seule fois, à vie (incluse dans Premium et Ultimate).\n\nPaiement par Mobile Money (Wave, Orange Money, MTN MoMo, Moov Money, Airtel Money) ou carte Visa / Mastercard. Après le paiement, vos points ou vos minutes apparaissent dans votre tableau de bord.`, link: { to: '/credits', label: 'Voir les packs' } },
    { id: 'affiliate', q: `Gagner ${AFFILIATE_RATE_PCT} % avec l'affiliation`, a: `Recommandez Weechat et gagnez ${AFFILIATE_RATE_PCT} % sur le premier pack acheté par chaque personne que vous amenez. Votre filleul reçoit ${REFERRAL_DISCOUNT_PCT} % de réduction sur ce premier pack au paiement Mobile Money.\n• Le gain est versé une seule fois par filleul ; le nombre de filleuls est illimité.\n• Aucune commission sur la licence Weechat Camera.\n• Retrait par Mobile Money dès ${fcfa(MIN_PAYOUT_XOF)}, frais d'envoi déduits du gain.\n• Vous déposez un dossier, validé par notre équipe.`, link: { to: '/affiliation', label: 'Déposer mon dossier' } },
    { id: 'camera', q: 'Weechat Camera n’apparaît pas', a: `1. Vérifiez que l'installation de Weechat s'est terminée sans erreur.\n2. Fermez complètement votre application d'appel, puis rouvrez-la.\n3. Redémarrez le PC si la caméra n'est toujours pas proposée.\n4. Sur WhatsApp, utilisez WhatsApp Web dans Chrome ou Edge : l'application WhatsApp du PC ne propose pas toujours Weechat Camera.\n\nImage noire ? Démarrez d'abord Swap Live dans Weechat.`, link: { to: '/telecharger', label: 'Voir l’aide à l’installation' } },
    { id: 'demo', q: 'Voir des démonstrations', a: `Nos démonstrations réelles (avatar pendant un appel, diffusion d'une vidéo, direct sur les réseaux) sont publiées sur notre canal Telegram et notre chaîne WhatsApp.\n\nIl n'y a pas d'essai gratuit en appel vidéo : regardez d'abord le résultat, puis commencez avec le pack de votre choix.`, link: { href: TELEGRAM_CHANNEL_URL, label: 'Ouvrir le canal Telegram' } },
  ] : [
    { id: 'call', q: 'Make a video call with an avatar', a: `1. Install Weechat on your Windows PC and sign in.\n2. Open “Swap Live”, choose your avatar and your webcam, then click “Start”.\n3. In your calling app (WhatsApp Web in Chrome or Edge, Zoom, Teams, TikTok Live Studio), open the video settings and pick the “Weechat Camera” camera.\n\nYou need points and the Weechat Camera licence (${cam}, paid once). Before you start: light from the front, camera at eye level, stable connection.`, link: { to: '/telecharger', label: 'Download and read the guide' } },
    { id: 'voice', q: 'Speak and be heard in another language', a: `Two ways:\n• Voice translation in the browser: open “Translation”, choose the language you speak and the one the other person hears, then allow the microphone. It uses your translation minutes.\n• Swap Live “Voice & Translation” in the Windows software: the avatar and the translated voice together.\n\nTo send the translated voice into a call on a PC, install VB-CABLE (free): choose “CABLE Input” as the output in Weechat and the “CABLE Output” microphone in your calling app. Keep listening to the other person through your headphones.`, link: { to: '/traduction', label: 'Open translation' } },
    { id: 'stream', q: 'Loop a video or go live', a: `In the Windows software:\n• Live replay: a recorded video plays non-stop on YouTube, Facebook, TikTok or Twitch and restarts by itself at the end.\n• Camera live: your camera or your PC screen goes live with your microphone.\n• Studio Video Broadcast: a video loops inside “Weechat Camera”, during a call for example.\n\nBoth live broadcasts use no points: ${CAMERA_STREAM_DAYS / 30} months are offered when Weechat Camera is activated, then a 7-day, 30-day or 1-year pass.`, link: { to: '/telecharger', label: 'Read the broadcast guides' } },
    { id: 'pay', q: 'Points, packs and payment', a: `Weechat has no subscription: you buy a pack, then you use it.\n• Points packs: for Swap Live and the Studio.\n• Audio packs: minutes of voice translation.\n• Weechat Camera licence: ${cam}, once, for life (included in Premium and Ultimate).\n\nPay by Mobile Money (Wave, Orange Money, MTN MoMo, Moov Money, Airtel Money) or Visa / Mastercard. After payment, your points or minutes appear on your dashboard.`, link: { to: '/credits', label: 'See the packs' } },
    { id: 'affiliate', q: `Earn ${AFFILIATE_RATE_PCT}% with the affiliate programme`, a: `Recommend Weechat and earn ${AFFILIATE_RATE_PCT}% on the first pack bought by each person you bring. Your referral gets ${REFERRAL_DISCOUNT_PCT}% off that first pack when paying with Mobile Money.\n• The commission is paid once per referral; the number of referrals is unlimited.\n• No commission on the Weechat Camera licence.\n• Mobile Money payout from ${fcfa(MIN_PAYOUT_XOF, 'en')}, transfer fees deducted from the earnings.\n• You submit an application, approved by our team.`, link: { to: '/affiliation', label: 'Apply now' } },
    { id: 'camera', q: 'Weechat Camera does not show up', a: `1. Check that the Weechat setup finished without errors.\n2. Fully close your calling app, then reopen it.\n3. Restart the PC if the camera is still not offered.\n4. On WhatsApp, use WhatsApp Web in Chrome or Edge: the WhatsApp app for PC does not always offer Weechat Camera.\n\nBlack image? Start Swap Live in Weechat first.`, link: { to: '/telecharger', label: 'Read the setup help' } },
    { id: 'demo', q: 'Watch demonstrations', a: `Our real demonstrations (an avatar during a call, a video broadcast, a live on social networks) are published on our Telegram channel and our WhatsApp channel.\n\nThere is no free trial for video calls: see the result first, then start with the pack of your choice.`, link: { href: TELEGRAM_CHANNEL_URL, label: 'Open the Telegram channel' } },
  ];
}
export const DEMO_CHANNELS = { telegram: TELEGRAM_CHANNEL_URL, whatsapp: WHATSAPP_CHANNEL_URL };
