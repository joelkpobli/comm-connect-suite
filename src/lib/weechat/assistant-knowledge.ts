// What the assistant knows about Weechat. Everything that can be read from the site's own
// definitions (packs, rates, FAQ, feature panels, affiliate rules) is read from them, so the
// assistant follows every change made to the site without being edited.
import { AFFILIATE_RATE_PCT, MIN_PAYOUT_XOF, PAYOUT_METHODS, REFERRAL_DISCOUNT_PCT } from './affiliate';
import { audioPlans, cameraLicense, landingCopy, momoOperators, swapPlans } from './landing-copy';
import { SWAP_POINTS_PER_SECOND, SWAP_VOICE_AVAILABLE, SWAP_VOICE_POINTS_PER_SECOND } from './usage-meter';
import { CAMERA_STREAM_DAYS } from './stream-pass';
import { CAMERA_SWAP_GIFT_MINUTES, VOICE_TRIAL_SECONDS } from './gifts';
import { AI_TASK_PRICES } from './ai-pricing';
import { VOICE_MESSAGE_SECONDS } from './voice-message';
import { studioBonusHours, studioPacks } from './studio-hours';
import { swapTips } from './swap-tips';
import { TELEGRAM_CHANNEL_URL, WHATSAPP_CHANNEL_URL, WHATSAPP_DISPLAY } from './contact';

const SITE = 'https://www.weechat.online';
const list = (rows: string[]) => rows.map(r => `- ${r}`).join('\n');

export function assistantKnowledge(): string {
  const c = landingCopy('fr');
  const tips = swapTips(true);
  return [
    '## Weechat en bref',
    'Weechat est un site (weechat.online) et un logiciel pour PC Windows. Il permet de paraître sous les traits d’un avatar pendant un appel vidéo ou un direct, de traduire sa voix en direct, et de diffuser des vidéos en direct sur les réseaux. Le site est en français et en anglais. Réservé aux 18 ans et plus.',
    '## Fonctions (texte du site)',
    list(c.tabs.map((tab, i) => { const p = c.panels[i]; return p ? `${tab} (${p.status}) : ${p.title} ${p.text} ${p.points.join(' ; ')}.` : tab; })),
    '## Swap Live : appel vidéo avec avatar',
    list([
      `Deux modes : Visuel (avatar seul, ${SWAP_POINTS_PER_SECOND} points par seconde)${SWAP_VOICE_AVAILABLE ? ` et Voix & Traduction (avatar + voix traduite, ${SWAP_VOICE_POINTS_PER_SECOND} points par seconde)` : ''}. Le mode se choisit avant l’appel.`,
      'Étapes : installer Weechat sur Windows, se connecter, ouvrir Swap Live, choisir l’avatar et la webcam, cliquer « Démarrer », puis choisir la caméra « Weechat Camera » dans l’application d’appel (WhatsApp Web dans Chrome ou Edge, Zoom, Teams, Google Meet, TikTok Live Studio).',
      'L’application WhatsApp installée sur le PC ne propose pas toujours Weechat Camera : conseiller WhatsApp Web dans Chrome ou Edge.',
      'Il faut des points et la licence Weechat Camera. Pas d’essai gratuit en appel vidéo : les démonstrations sont sur Telegram et WhatsApp.',
      'Le décor derrière l’avatar et la tenue se choisissent avant l’appel, pas pendant. Image en HD 720p ou Full HD 1080p.',
      `En mode Voix & Traduction, il faut VB-CABLE (gratuit, https://vb-audio.com/Cable/) : dans l’application d’appel, choisir le micro « CABLE Output ».`,
      `Conseils avant de démarrer : ${tips.tips.map(t => `${t.title} (${t.text})`).join(' ')}`,
      'Weechat Camera absente : vérifier la fin de l’installation, fermer et rouvrir l’application d’appel, redémarrer le PC. Image noire : démarrer Swap Live d’abord.',
      'L’utilisateur lance lui-même son appel dans son application habituelle : Weechat ne compose pas le numéro et ne remplace pas le réseau social.',
      'Telegram, WhatsApp, Zoom, Teams, Google Meet, Messenger, Instagram et TikTok : expliquer le choix de Weechat Camera sur PC uniquement si la version utilisée propose une caméra virtuelle. Ne jamais garantir toutes les versions ni les applications mobiles ; demander la version et proposer un ticket si nécessaire. La configuration décrite ne constitue pas un test réel sur chacun de ces réseaux.',
      'Configuration essentielle : licence et points, dernière version Windows, avatar et webcam, mode choisi avant démarrage, puis sélection de Weechat Camera dans l’application. En Visuel, garder le micro habituel ; en Voix & Traduction, choisir les langues et envoyer la sortie traduite vers CABLE Input, micro d’appel CABLE Output, écoute au casque.',
    ]),
    '## Traduction vocale (dans le navigateur)',
    list([
      `Page ${SITE}/traduction : choisir « Je parle » et « L’autre entend », autoriser le micro. Plus de 50 langues, voix traduite et sous-titres.`,
      'Elle utilise les minutes de traduction (packs Audio), pas les points. Aucune licence Weechat Camera nécessaire.',
      'Pour envoyer la voix traduite dans un appel sur PC : installer VB-CABLE, choisir « CABLE Input » comme sortie dans Weechat et « CABLE Output » comme micro dans l’application d’appel.',
    ]),
    '## Weechat Streaming et créations',
    list([
      'Weechat Streaming (logiciel Windows) : lives sur TikTok, YouTube, Facebook, Instagram, Twitch, Kick, LinkedIn, X, Telegram, Rumble, Trovo, DLive, Picarto, Vimeo, Dailymotion, OK.ru ou toute adresse RTMP. Sources : avatar (Swap Live), webcam, écran du PC ou vidéo enregistrée. Onglets Avatars, Décors, Tenues (import d’un vêtement possible, catalogue bientôt) et Effets (bientôt).',
      'Configurer : « Plateformes » → « Configurer » montre les étapes de chaque plateforme ; puis « Lancer le live ». Pour un avatar : « Activer la caméra », choisir l’avatar, « Appliquer la scène », puis « Lancer le live ».',
      'Diffusion en boucle : différente des lives, une vidéo remplace la webcam dans un appel WhatsApp, Telegram, Zoom ou Meet via Weechat Camera.',
      `Les lives et la boucle ne consomment pas de points ; un live avec avatar consomme les points du Swap Live. ${CAMERA_STREAM_DAYS} jours de direct offerts à l’activation de Weechat Camera, puis un Pass Weechat Streaming.`,
      'Il faut copier l’adresse de diffusion (rtmp://) et la clé de diffusion depuis la plateforme, puis les ajouter dans Weechat. La clé est personnelle.',
      'TikTok LIVE : avec une clé de diffusion, via Weechat Streaming ; sans clé, via TikTok LIVE Studio avec Weechat Camera. L’accès au LIVE et la clé dépendent du compte TikTok.',
      `Transformation vidéo (uniquement dans le logiciel Windows) : remplace la personne d’une vidéo de 15 secondes maximum par celle d’une photo, ${AI_TASK_PRICES.characterSwapPerSecond} points par seconde. La voix de la vidéo d’origine est conservée. Décor au choix : photo ou vidéo.`,
      `Photo parlante (sur le site, ${SITE}/swap-photo) : une photo parle avec votre texte ou votre propre voix importée ou enregistrée (16 s maximum), ${AI_TASK_PRICES.talkingPhotoPerSecond} points par seconde.`,
      `Message Vocal (sur le site, ${SITE}/message-vocal) : changer sa voix à partir d’un enregistrement ou d’un fichier, ou transformer un texte en voix, ${VOICE_MESSAGE_SECONDS} s maximum ; chaque message prend ${VOICE_MESSAGE_SECONDS} s du solde audio.`,
      `Activation de Weechat Camera : ${CAMERA_SWAP_GIFT_MINUTES} minutes de Swap Live Visuel offertes, une fois. Aucune minute audio offerte : seul Message Vocal a un essai gratuit de ${VOICE_TRIAL_SECONDS} secondes, une fois par compte, à écouter avant de payer.`,
      `Guides pas à pas : ${SITE}/telecharger`,
    ]),
    '## Prix (FCFA, sans abonnement)',
    'Packs de points :',
    list(swapPlans.map(p => `${p.name} : ${p.price.XOF} FCFA, ${p.points} points, ${p.lines.fr.join(' ; ')}${studioBonusHours[p.id] ? ` ; ${studioBonusHours[p.id]} h Studio offertes` : ''}.`)),
    'Packs Audio (traduction et messages vocaux) :',
    list(audioPlans.map(p => `${p.name} : ${p.price.XOF} FCFA, ${p.lines.fr.join(' ; ')}.`)),
    'Pass Weechat Streaming (lives et diffusion en boucle) :',
    list(studioPacks.map(p => `${p.name.fr} : ${p.amountXOF.toLocaleString('fr-FR')} FCFA.`)),
    `Licence Weechat Camera : ${cameraLicense.price.XOF} FCFA, paiement unique, à vie, incluse dans les packs Premium et Ultimate.`,
    `Paiement : Mobile Money (${momoOperators.join(', ')}) dans 24 pays africains, ou carte Visa / Mastercard. Achat sur ${SITE}/credits. Après paiement, les points ou minutes apparaissent dans le tableau de bord. Weechat n’est pas un portefeuille d’argent : un pack donne des points ou des minutes, pas un solde en FCFA.`,
    '## Programme d’affiliation',
    list([
      `${AFFILIATE_RATE_PCT} % de commission sur le premier pack acheté par chaque filleul, une seule fois par filleul. Rien sur ses achats suivants.`,
      'Aucune commission sur la licence Weechat Camera.',
      `Le filleul reçoit ${REFERRAL_DISCOUNT_PCT} % de réduction sur son premier pack au paiement Mobile Money (pas encore disponible pour la carte).`,
      'Nombre de filleuls illimité, programme sans limite de durée.',
      `Retrait à partir de ${MIN_PAYOUT_XOF.toLocaleString('fr-FR')} FCFA (${PAYOUT_METHODS.join(', ')}), frais d’envoi déduits du gain, paiement fait par l’équipe.`,
      `Ouvert à tous : présentation sur ${SITE}/affiliation. Il faut un compte Weechat (gratuit) ; le dossier se remplit ensuite dans le tableau de bord, rubrique « Espace affilié » (réseaux, communauté, coordonnées de retrait), et l’équipe le valide. Sans preuve de communauté, écrire sur WhatsApp.`,
      'Coordonnées de retrait demandées selon le moyen choisi : Mobile Money (pays, numéro avec indicatif, nom du titulaire), USDT (adresse du portefeuille et réseau TRC20, BEP20 ou ERC20), Wise (titulaire, e-mail Wise, pays, adresse). Après validation du dossier elles sont verrouillées : pour les changer, écrire à l’équipe sur WhatsApp.',
      'Le lien personnel, le code promo, les boutons de partage (WhatsApp, Facebook, LinkedIn, Telegram), les gains et les retraits se trouvent dans l’Espace affilié du tableau de bord, jamais sur la page publique.',
      'Chaque affilié reçoit un lien personnel et un code promo.',
    ]),
    '## Questions fréquentes (texte du site)',
    list((c.faq ?? []).filter(([q]) => q && !q.includes('points') && !q.includes('téléphone') && !q.includes('conserve')).map(([q, a]) => `${q} ${a}`)),
    '## Contact et démonstrations',
    list([
      `Aide humaine : WhatsApp ${WHATSAPP_DISPLAY}, ou un ticket laissé dans l’assistant.`,
      `Démonstrations vidéo : Telegram ${TELEGRAM_CHANNEL_URL} et chaîne WhatsApp ${WHATSAPP_CHANNEL_URL}.`,
      'Pour toute question de démonstration (Swap Live, appels vidéo, streaming ou boucle), fournir systématiquement les DEUX liens officiels Telegram et chaîne WhatsApp, au choix du visiteur. Ne pas imposer Telegram ni inventer des frais d’accès à ces canaux.',
      `Pages utiles : ${SITE}/telecharger (logiciel et guides), ${SITE}/credits (packs), ${SITE}/affiliation, ${SITE}/numeros-virtuels, ${SITE}/gagner-argent-en-ligne.`,
      'Usurpation d’identité, escroquerie et deepfakes non consentis sont interdits et entraînent la suspension du compte.',
    ]),
  ].join('\n');
}
