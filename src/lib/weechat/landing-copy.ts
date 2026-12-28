import { SWAP_POINTS_PER_SECOND, SWAP_VOICE_AVAILABLE, SWAP_VOICE_POINTS_PER_SECOND } from './usage-meter';
import { AI_TASK_PRICES } from './ai-pricing';
import { CAMERA_SWAP_GIFT_MINUTES, VOICE_TRIAL_SECONDS } from './gifts';
import { VOICE_MESSAGE_SECONDS } from './voice-message';
// Landing page content (fr/en). Faces are real Unsplash photographs (Unsplash License, free commercial use, adults).
// Hero clips are short excerpts from the owner's own facEvo demo recordings (user-provided material).
export const landingFaces = [
  { id: 'f1', src: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&h=1100&q=80', label: 'Léa · FR' },
  { id: 'f2', src: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&h=1100&q=80', label: 'Marco · ES' },
  { id: 'f3', src: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=900&h=1100&q=80', label: 'Awa · EN' },
  { id: 'f4', src: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&h=1100&q=80', label: 'Jonas · DE' },
  { id: 'f5', src: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&h=1100&q=80', label: 'Sofia · PT' },
];

// --- Pricing model: points (pts), never call minutes as a currency. ---
export type Currency = 'XOF' | 'EUR' | 'USD';
export type PlanPrice = Record<Currency, string>;
export type Plan = {
  id: string;
  name: string;
  badge?: string;
  popular?: boolean;
  price: PlanPrice;
  points?: number;
  audioMin?: number;
  bonusAudioMin?: number;
  validity: number; // days
  lines: { fr: string[]; en: string[] };
};

// Call time a pack gives in each Swap Live mode, derived from its points so the two can never disagree.
const span = (points: number, perSecond: number) => { const m = Math.floor(points / perSecond / 60); const h = Math.floor(m / 60); return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`; };
const liveLines = (points: number) => ({
  fr: [`Swap Live Visuel : ${span(points, SWAP_POINTS_PER_SECOND)}`, ...(SWAP_VOICE_AVAILABLE ? [`Swap Live Voix & Traduction : ${span(points, SWAP_VOICE_POINTS_PER_SECOND)}`] : [])],
  en: [`Swap Live Visual: ${span(points, SWAP_POINTS_PER_SECOND)}`, ...(SWAP_VOICE_AVAILABLE ? [`Swap Live Voice & Translation: ${span(points, SWAP_VOICE_POINTS_PER_SECOND)}`] : [])],
});
const pack = (p: Omit<Plan, 'lines'> & { points: number }, fr: string[], en: string[]): Plan => { const l = liveLines(p.points); return { ...p, lines: { fr: [...l.fr, ...fr], en: [...l.en, ...en] } }; };

export const swapPlans: Plan[] = [
  pack({ id: 'decouverte', name: 'Pack Découverte', badge: 'Offre découverte', price: { XOF: '2 900', EUR: '4,40', USD: '4,90' }, points: 720, validity: 7 },
    ['Support WhatsApp standard', 'Valable 7 jours'], ['Standard WhatsApp support', 'Valid 7 days']),
  pack({ id: 'starter', name: 'Starter', price: { XOF: '9 600', EUR: '14,65', USD: '16' }, points: 2400, validity: 30 },
    ['Support WhatsApp standard', 'Valable 30 jours'], ['Standard WhatsApp support', 'Valid 30 days']),
  pack({ id: 'standard', name: 'Standard', popular: true, price: { XOF: '24 000', EUR: '36,60', USD: '40' }, points: 6000, bonusAudioMin: 30, validity: 90 },
    [`Transformation vidéo : ${span(6000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus : Traduction 30 min', 'Support prioritaire', 'Valable 90 jours'],
    [`Video transformation: ${span(6000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus: 30 min translation', 'Priority support', 'Valid 90 days']),
  pack({ id: 'premium', name: 'Premium', price: { XOF: '48 000', EUR: '73,20', USD: '80' }, points: 12000, bonusAudioMin: 60, validity: 365 },
    [`Transformation vidéo : ${span(12000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus : Traduction 1 h', 'Caméra virtuelle à vie incluse', 'Support prioritaire 7j/7', 'Valable 365 jours'],
    [`Video transformation: ${span(12000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus: 1 h translation', 'Lifetime virtual camera included', 'Priority support 7 days a week', 'Valid 365 days']),
  pack({ id: 'ultimate', name: 'Ultimate', price: { XOF: '96 000', EUR: '146,40', USD: '160' }, points: 24000, bonusAudioMin: 120, validity: 365 },
    [`Transformation vidéo : ${span(24000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus : Traduction 2 h', 'Caméra virtuelle à vie incluse', 'Support très prioritaire 24h/24, 7j/7', 'Valable 365 jours'],
    [`Video transformation: ${span(24000, AI_TASK_PRICES.characterSwapPerSecond)}`, 'Bonus: 2 h translation', 'Lifetime virtual camera included', 'Top priority support 24/7', 'Valid 365 days']),
];

// Voice messages draw on the same audio balance: one message counts VOICE_MESSAGE_SECONDS.
const messages = (minutes: number) => Math.floor(minutes * 60 / VOICE_MESSAGE_SECONDS).toLocaleString('fr-FR').replace(/\s/g, ' ');
const audio = (p: Omit<Plan, 'lines'> & { audioMin: number }, fr: string[], en: string[]): Plan => ({ ...p, lines: {
  fr: [`${p.audioMin >= 60 ? `${p.audioMin / 60} h` : `${p.audioMin} min`} de traduction vocale`, `ou jusqu’à ${messages(p.audioMin)} messages vocaux`, 'Appels traduits dans les deux sens', 'Plus de 50 langues', ...fr],
  en: [`${p.audioMin >= 60 ? `${p.audioMin / 60} h` : `${p.audioMin} min`} of voice translation`, `or up to ${messages(p.audioMin)} voice messages`, 'Calls translated both ways', '50+ languages', ...en],
} });
export const audioPlans: Plan[] = [
  audio({ id: 'audio-flash', name: 'Audio Découverte', price: { XOF: '3 900', EUR: '5,95', USD: '6,50' }, audioMin: 30, validity: 30 }, ['Valable 30 jours'], ['Valid 30 days']),
  audio({ id: 'audio-pro', name: 'Audio Pro', popular: true, price: { XOF: '14 900', EUR: '22,70', USD: '24,90' }, audioMin: 120, validity: 30 }, ['Valable 30 jours'], ['Valid 30 days']),
  audio({ id: 'audio-marathon', name: 'Audio Marathon', price: { XOF: '34 900', EUR: '53,20', USD: '58,20' }, audioMin: 300, validity: 60 }, ['Support prioritaire', 'Valable 60 jours'], ['Priority support', 'Valid 60 days']),
];

// Support level per Swap Live pack (higher value packs get faster support).
export const supportTier: Record<string, { fr: string; en: string }> = {
  decouverte: { fr: 'Standard', en: 'Standard' }, starter: { fr: 'Standard', en: 'Standard' },
  standard: { fr: 'Prioritaire', en: 'Priority' }, premium: { fr: 'Prioritaire 7j/7', en: 'Priority 7/7' }, ultimate: { fr: 'Très prioritaire 24/7', en: 'Top priority 24/7' },
};

export const consumption = { live: SWAP_POINTS_PER_SECOND, voice: SWAP_VOICE_POINTS_PER_SECOND }; // pts per second
// Studio points per second of video: Case 1 streams a ready video, Case 2 transforms it (costs more).
export const studioRates = { cas1: 1, cas2: AI_TASK_PRICES.characterSwapPerSecond };
// Weechat Camera: one-time lifetime licence (FCFA), included in Premium and Ultimate.
// formerPricesXOF: a checkout opened before a price change is still paid at the old amount and must be delivered.
export const cameraLicense = { priceXOF: 5999, price: { XOF: '5 999', EUR: '9,15', USD: '10,00' }, formerPricesXOF: [10000], includedIn: ['premium', 'ultimate'] };

// Mobile Money coverage: 24 African countries (ISO 3166 code for the official flag + name).
export const momoCountries: [string, string][] = [
  ['ci', 'Côte d’Ivoire'], ['sn', 'Sénégal'], ['bj', 'Bénin'], ['tg', 'Togo'], ['ml', 'Mali'],
  ['bf', 'Burkina Faso'], ['ne', 'Niger'], ['gn', 'Guinée'], ['gw', 'Guinée-Bissau'], ['gh', 'Ghana'],
  ['ng', 'Nigeria'], ['sl', 'Sierra Leone'], ['cm', 'Cameroun'], ['cg', 'Congo-Brazzaville'], ['cd', 'Congo-Kinshasa'],
  ['ga', 'Gabon'], ['ke', 'Kenya'], ['rw', 'Rwanda'], ['ug', 'Ouganda'], ['tz', 'Tanzanie'],
  ['zm', 'Zambie'], ['mw', 'Malawi'], ['mz', 'Mozambique'], ['td', 'Tchad'],
];
export const momoOperators = ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Airtel Money'];

type L = 'fr' | 'en';
const fr = {
  heroTitle: ['Maîtrisez votre présence vidéo', 'et communiquez sans barrière de langue.'],
  heroText: 'Traduisez vos échanges vocaux en direct dans plus de 50 langues et personnalisez votre apparence lors de vos réunions, appels et diffusions.',
  start: 'Commencer', pricing: 'Voir les tarifs', login: 'Connexion',
  heroNote: 'Paiement sécurisé Mobile Money et carte · points sans abonnement',
  liveTag: 'LIVE', langTag: 'FR → EN',
  bandEyebrow: 'Pensé pour vos appels et lives', bandTitle: 'Transformez. Traduisez. Sur vos plateformes.',
  specs: ['Plus de 50 langues', 'Compatible WhatsApp, TikTok, Instagram', 'Pas d’enregistrement Weechat', 'Connexion sécurisée'],
  bandNote: '',
  audTitle: 'À qui s’adresse Weechat ?', audience: [['Créateurs et streamers', 'Animez vos lives TikTok, Instagram et Facebook avec un avatar, sans montrer votre visage.'], ['Commerciaux et consultants', 'Échangez avec vos clients étrangers dans leur langue, en appel vidéo.'], ['Télétravail et vie privée', 'Participez à vos réunions sans exposer votre visage ni votre intérieur.'], ['Service client multilingue', 'Répondez à vos clients du monde entier dans leur langue maternelle.']],
  howTitle: 'Comment ça marche', howText: 'Trois étapes pour commencer avec Weechat.',
  steps: [['Choisissez votre mode', 'Swap Live, traduction vocale ou les deux.'], ['Configurez en quelques secondes', 'Avatar, webcam, voix et langues selon le mode choisi.'], ['Passez en direct', 'Parlez dans votre langue, votre interlocuteur entend la sienne.']],
  featTitle: 'Tout ce que Weechat fait en direct',
  tabs: ['Swap Live', 'Traduction en direct', 'Weechat Streaming', 'Message Vocal et photo parlante'],
  panels: [
    { title: 'Votre avatar en direct, avec ou sans voix traduite.', text: `Dans le logiciel Windows : Visuel à ${SWAP_POINTS_PER_SECOND} points/s, ou Voix & Traduction à ${SWAP_VOICE_POINTS_PER_SECOND} points/s. Choisissez un avatar ou importez votre photo, puis sélectionnez « Weechat Camera » dans votre application d’appel.`, points: [`${CAMERA_SWAP_GIFT_MINUTES} min offertes à l’activation de la caméra`, 'Aperçu privé de votre webcam avant le direct', 'Sans carte graphique : calcul en ligne'], status: 'Logiciel Windows' },
    { title: 'Parlez votre langue, l’autre entend la sienne.', text: 'Appels et lives traduits dans les deux sens, avec la voix et les sous-titres. Plus de 50 langues.', points: ['Traduction comptée dans les deux sens', 'Voix traduite et sous-titres en direct', 'Temps décompté à la seconde'], status: 'Navigateur et logiciel Windows' },
    { title: 'Vos lives TikTok, YouTube, Facebook et plus.', text: 'Passez en direct avec votre avatar, votre caméra, votre écran ou une vidéo enregistrée. Pour vos appels WhatsApp ou Telegram, la diffusion en boucle montre une vidéo à la place de votre webcam.', points: ['Guide pas à pas pour chaque plateforme', 'Plusieurs réseaux à la fois', `Sans points (avatar en direct : ${SWAP_POINTS_PER_SECOND} points/s)`], status: 'Logiciel Windows' },
    { title: 'Des messages avec une autre voix, des photos qui parlent.', text: `Changez votre voix ou transformez un texte en message audio (${VOICE_MESSAGE_SECONDS} s maximum). Ou faites parler une photo avec votre voix ou votre texte.`, points: ['Message Vocal : sur votre solde audio', `Photo parlante : ${AI_TASK_PRICES.talkingPhotoPerSecond} points par seconde`, `Transformation vidéo dans le logiciel : ${AI_TASK_PRICES.characterSwapPerSecond} points par seconde`], status: 'Sur le site' },
  ],
  studioDemo: { video: 'Ma vidéo.mp4', photo: 'Photo du visage', result: 'Vidéo avatar.mp4', loop: 'Lecture en boucle', cam: 'Weechat Camera', mic: 'Micro virtuel', processing: 'Transformation…' },
  bubbles: ['Bonjour, vous m’entendez bien ?', 'Hello, can you hear me clearly?'],
  try: 'Lire le guide de cette fonction',
  ctas: ['Essayer Swap Live', 'Essayer la traduction', 'Découvrir Weechat Streaming', 'Créer un message vocal'],
  featured: 'En vedette',
  guide: 'Guide',
  secEyebrow: 'Confidentialité', secTitle: 'Vos visages restent les vôtres.',
  sec: [['Aucun profil biométrique', 'Le moteur Windows extrait des caractéristiques faciales en mémoire pour le swap ; aucun profil biométrique n’est enregistré par le site.'], ['Transferts sécurisés', 'Les échanges avec les services passent par notre serveur, sans clé exposée.'], ['Zéro conservation', 'Weechat n’enregistre pas le flux. La voix traduite n’est jamais conservée.'], ['Médias privés', 'Vos photos importées restent dans votre navigateur.']],
  respTitle: 'Un outil neutre, un usage responsable', respText: 'L’usurpation d’identité, l’escroquerie et les deepfakes non consentis sont interdits. Les contenus générés doivent être signalés comme tels. Réservé aux 18 ans et plus.',
  payTitle: 'Payez avec vos moyens habituels, dans 24 pays africains et à l’international.',
  payText: 'Rechargez vos points par Mobile Money, Visa ou Mastercard.',
  momoTitle: 'Paiements mobiles en Afrique', momoText: 'Rechargez vos points directement depuis votre compte Mobile Money. La devise locale est convertie automatiquement en FCFA.',
  momoOperators: 'Principaux opérateurs', momoCountries: 'Pays couverts (24)', momoNote: 'Conversion automatique vers le FCFA',
  cardTitle: 'International & diaspora', cardText: 'Payez avec votre carte Visa ou Mastercard, où que vous soyez. Conversion automatique vers le FCFA.',
  cardNetworks: 'Réseaux de paiement acceptés', cardNote: 'Devises internationales prises en charge',
  priceEyebrow: 'Paiement à l’utilisation', priceTitle: 'Tarification simple et transparente', priceText: 'Vous ne payez que ce que vous consommez. Sans abonnement, sans frais cachés.',
  priceModeHint: 'Choisissez votre usage : points, audio ou Weechat Streaming.',
  modeSwap: 'Swap Live', modeAudio: 'Audio', showPricesIn: 'Afficher les prix en :',
  swapTitle: 'Swap Live', swapSub: 'Transformez votre visage et votre apparence en temps réel.',
  audioTitle: 'Traduction audio', audioSub: 'Parlez. On traduit votre voix en temps réel.',
  points: 'points', bonusLabel: 'Bonus inclus', choose: 'Choisir', popular: 'Meilleur choix', days: 'jours',
  consumptionNote: `Swap Live Visuel ${SWAP_POINTS_PER_SECOND} pts/s · Voix & Traduction ${SWAP_VOICE_POINTS_PER_SECOND} pts/s · Photo parlante ${AI_TASK_PRICES.talkingPhotoPerSecond} pts/s · Transformation vidéo ${AI_TASK_PRICES.characterSwapPerSecond} pts/s (logiciel Windows). Le Pass Weechat Streaming ne consomme pas de points (un avatar en direct, oui).`,
  camTitle: 'Licence Weechat Camera', camSub: 'Paiement unique · à vie', camLines: ['Weechat apparaît comme caméra dans WhatsApp, Facebook Live, TikTok, Google Meet, Zoom', `${CAMERA_SWAP_GIFT_MINUTES} min de Swap Live offertes à l’activation`, 'Aucune expiration', 'Incluse dans Premium et Ultimate'], camNote: '',
  priceDisclaimer: 'Paiement unique par pack, sans abonnement.',
  faqTitle: 'Foire aux questions',
  faq: [
    ['Comment fonctionnent les points ?', `Vous achetez des points prépayés, consommés à la seconde : ${SWAP_POINTS_PER_SECOND} pour Swap Live Visuel, ${SWAP_VOICE_POINTS_PER_SECOND} pour Voix & Traduction, ${AI_TASK_PRICES.talkingPhotoPerSecond} pour la photo parlante, ${AI_TASK_PRICES.characterSwapPerSecond} pour la transformation vidéo. Les points ne correspondent pas à des minutes d’appel.`],
    ['Comment utiliser Weechat sur WhatsApp, Zoom ou Discord ?', 'Weechat se présente comme une caméra et un micro virtuels que vous sélectionnez dans votre application d’appel.'],
    ['Faut-il un ordinateur puissant ou une carte graphique (GPU) ?', 'Non. Le Swap Live est calculé en ligne : une carte graphique n’est pas nécessaire. Il faut une connexion Internet stable ; la fluidité dépend de votre connexion.'],
    ['Puis-je utiliser Weechat sur mon téléphone ?', 'La traduction, Message Vocal et la photo parlante fonctionnent dans le navigateur du téléphone. Swap Live et Weechat Streaming demandent un PC Windows.'],
    ['Est-ce que Weechat est disponible sur Mac ?', 'Le module caméra virtuelle vise d’abord Windows. Une version Mac est à l’étude, sans date confirmée.'],
    ['Que se passe-t-il si je n’ai plus de points en plein live ?', 'Le live s’arrête proprement à la fin de vos points. Rechargez en quelques secondes par Mobile Money ou carte pour continuer.'],
    ['Est-ce que l’application conserve mes vidéos ou mes visages ?', 'Non. Aucun enregistrement audio ou vidéo n’est conservé, et vos photos importées restent dans votre navigateur.'],
    ['Puis-je utiliser Weechat pour usurper l’identité de quelqu’un ?', 'Non. L’usurpation d’identité, l’escroquerie et les deepfakes non consentis sont strictement interdits et entraînent la suspension du compte.'],
    ['Suis-je responsable des contenus que je crée ?', 'Oui. Vous devez signaler les contenus générés comme tels et respecter les lois en vigueur dans votre pays.'],
  ],
  helpTitle: 'Besoin d’aide pour installer ?', helpText: 'L’installation ou la caméra virtuelle vous résiste ? Écrivez-nous, on vous accompagne pas à pas.', helpCta: 'Nous contacter',
  finalTitle: 'Lancez votre premier essai aujourd’hui.', finalText: `Créez votre compte et essayez Message Vocal : ${VOICE_TRIAL_SECONDS} secondes offertes.`, signup: 'Créer mon compte', haveAccount: 'J’ai déjà un compte',
  footerLegal: 'Conditions d’utilisation', footerPrivacy: 'Confidentialité', footerResp: 'Usage responsable · 18+',
};
const en: typeof fr = {
  heroTitle: ['Master your video presence', 'and communicate without language barriers.'],
  heroText: 'Translate your voice conversations live in over 50 languages and personalise your appearance in meetings, calls and broadcasts.',
  start: 'Get started', pricing: 'See pricing', login: 'Sign in',
  heroNote: 'Secure Mobile Money and card payment · points, no subscription',
  liveTag: 'LIVE', langTag: 'FR → EN',
  bandEyebrow: 'Built for calls and lives', bandTitle: 'Transform. Translate. On your platforms.',
  specs: ['50+ languages', 'Works with WhatsApp, TikTok, Instagram', 'No Weechat recording', 'Secure connection'],
  bandNote: '',
  audTitle: 'Who is Weechat for?', audience: [['Creators and streamers', 'Host TikTok, Instagram and Facebook lives with an avatar, without showing your face.'], ['Sales and consultants', 'Talk to foreign clients in their language on video calls.'], ['Remote work and privacy', 'Join meetings without exposing your face or your home.'], ['Multilingual support', 'Answer customers worldwide in their native language.']],
  howTitle: 'How it works', howText: 'Three steps to get started with Weechat.',
  steps: [['Pick your mode', 'Swap Live, voice translation or both.'], ['Set up in seconds', 'Avatar, webcam, voice and languages for your chosen mode.'], ['Go live', 'Speak your language, your contact hears theirs.']],
  featTitle: 'Everything Weechat does live',
  tabs: ['Swap Live', 'Live translation', 'Weechat Streaming', 'Voice messages and talking photo'],
  panels: [
    { title: 'Your live avatar, with or without translated speech.', text: `In the Windows app: Visual at ${SWAP_POINTS_PER_SECOND} points/s, or Voice & Translation at ${SWAP_VOICE_POINTS_PER_SECOND} points/s. Pick an avatar or import your photo, then select “Weechat Camera” in your calling app.`, points: [`${CAMERA_SWAP_GIFT_MINUTES} free minutes when you activate the camera`, 'Private webcam preview before going live', 'No graphics card: computed online'], status: 'Windows app' },
    { title: 'Speak your language, they hear theirs.', text: 'Calls and lives translated both ways, with voice and subtitles. More than 50 languages.', points: ['Two-way translation', 'Live translated voice and subtitles', 'Time counted by the second'], status: 'Browser and Windows app' },
    { title: 'Your TikTok, YouTube, Facebook lives and more.', text: 'Go live with your avatar, your camera, your screen or a recorded video. For WhatsApp or Telegram calls, the loop broadcast shows a video instead of your webcam.', points: ['Step-by-step guide for each platform', 'Several networks at once', `No points (live avatar: ${SWAP_POINTS_PER_SECOND} points/s)`], status: 'Windows app' },
    { title: 'Messages in another voice, photos that talk.', text: `Change your voice or turn text into an audio message (${VOICE_MESSAGE_SECONDS} s max). Or make a photo speak with your voice or your text.`, points: ['Voice messages: from your audio balance', `Talking photo: ${AI_TASK_PRICES.talkingPhotoPerSecond} points per second`, `Video transformation in the app: ${AI_TASK_PRICES.characterSwapPerSecond} points per second`], status: 'On the website' },
  ],
  studioDemo: { video: 'My video.mp4', photo: 'Face photo', result: 'Avatar video.mp4', loop: 'Loop playback', cam: 'Weechat Camera', mic: 'Virtual mic', processing: 'Transforming…' },
  bubbles: ['Bonjour, vous m’entendez bien ?', 'Hello, can you hear me clearly?'],
  try: 'Read this feature guide',
  ctas: ['Try Swap Live', 'Try translation', 'Discover Weechat Streaming', 'Create a voice message'],
  featured: 'Featured',
  guide: 'Guide',
  secEyebrow: 'Privacy', secTitle: 'Your faces stay yours.',
  sec: [['No biometric profile', 'The Windows engine extracts facial features in memory for swapping; the website stores no biometric profile.'], ['Secure transfers', 'Service calls go through our server, no key exposed.'], ['Zero retention', 'Weechat does not record streams. Translated speech is never kept.'], ['Private media', 'Uploaded photos stay in your browser.']],
  respTitle: 'A neutral tool, used responsibly', respText: 'Impersonation, fraud and non-consensual deepfakes are forbidden. Generated content must be disclosed. 18+ only.',
  payTitle: 'Pay the way you already do, in 24 African countries and worldwide.',
  payText: 'Top up your points with Mobile Money, Visa or Mastercard.',
  momoTitle: 'Mobile payments in Africa', momoText: 'Top up your points directly from your Mobile Money account. Local currency is automatically converted to FCFA.',
  momoOperators: 'Main operators', momoCountries: 'Covered countries (24)', momoNote: 'Automatic conversion to FCFA',
  cardTitle: 'International & diaspora', cardText: 'Pay with your Visa or Mastercard, wherever you are. Automatic conversion to FCFA.',
  cardNetworks: 'Accepted payment networks', cardNote: 'International currencies supported',
  priceEyebrow: 'Pay as you go', priceTitle: 'Simple, transparent pricing', priceText: 'You only pay for what you use. No subscription, no hidden fees.',
  priceModeHint: 'Pick your use: points, audio or Weechat Streaming.',
  modeSwap: 'Swap Live', modeAudio: 'Audio', showPricesIn: 'Show prices in:',
  swapTitle: 'Swap Live', swapSub: 'Transform your face and appearance in real time.',
  audioTitle: 'Audio translation', audioSub: 'Speak. We translate your voice in real time.',
  points: 'points', bonusLabel: 'Included bonus', choose: 'Choose', popular: 'Best choice', days: 'days',
  consumptionNote: `Swap Live Visual ${SWAP_POINTS_PER_SECOND} pts/s · Voice & Translation ${SWAP_VOICE_POINTS_PER_SECOND} pts/s · Talking photo ${AI_TASK_PRICES.talkingPhotoPerSecond} pts/s · Video transformation ${AI_TASK_PRICES.characterSwapPerSecond} pts/s (Windows app). The Weechat Streaming pass uses no points (a live avatar does).`,
  camTitle: 'Weechat Camera licence', camSub: 'One-time payment · lifetime', camLines: ['Weechat appears as a camera in WhatsApp, Facebook Live, TikTok, Google Meet, Zoom', `${CAMERA_SWAP_GIFT_MINUTES} min of Swap Live included on activation`, 'No expiry', 'Included in Premium and Ultimate'], camNote: '',
  priceDisclaimer: 'One-time payment per pack, no commitment.',
  faqTitle: 'Frequently asked questions',
  faq: [
    ['How do points work?', `You buy prepaid points used by the second: ${SWAP_POINTS_PER_SECOND} for Swap Live Visual, ${SWAP_VOICE_POINTS_PER_SECOND} for Voice & Translation, ${AI_TASK_PRICES.talkingPhotoPerSecond} for a talking photo, ${AI_TASK_PRICES.characterSwapPerSecond} for video transformation. Points are not call minutes.`],
    ['How do I use Weechat on WhatsApp, Zoom or Discord?', 'Weechat appears as a virtual camera and microphone that you select in your calling app.'],
    ['Do I need a powerful computer or a GPU?', 'No. Swap Live is computed online, so no graphics card is needed. You need a stable Internet connection; smoothness depends on your connection.'],
    ['Can I use Weechat on my phone?', 'Translation, voice messages and talking photo work in a phone browser. Swap Live and Weechat Streaming need a Windows PC.'],
    ['Is Weechat available on Mac?', 'The virtual camera module targets Windows first. A Mac version is under consideration, with no confirmed date.'],
    ['What happens if I run out of points during a live?', 'The live stops cleanly when your points run out. Top up in seconds by Mobile Money or card to continue.'],
    ['Does the app keep my videos or my faces?', 'No. No audio or video recording is kept, and your uploaded photos stay in your browser.'],
    ['Can I use Weechat to impersonate someone?', 'No. Impersonation, fraud and non-consensual deepfakes are strictly forbidden and lead to account suspension.'],
    ['Am I responsible for the content I create?', 'Yes. You must disclose generated content as such and comply with the laws of your country.'],
  ],
  helpTitle: 'Need help installing?', helpText: 'Struggling with setup or the virtual camera? Write to us, we’ll guide you step by step.', helpCta: 'Contact us',
  finalTitle: 'Start your first trial today.', finalText: `Create your account and try Voice message: ${VOICE_TRIAL_SECONDS} free seconds.`, signup: 'Create my account', haveAccount: 'I already have an account',
  footerLegal: 'Terms of use', footerPrivacy: 'Privacy', footerResp: 'Responsible use · 18+',
};
export const landingCopy = (l: L) => (l === 'en' ? en : fr);
export const EUR_TO_XOF = 655.957; // fixed official parity

// Plan line presentation: each line gets an icon kind; bonuses and validity are shown apart.
export type LineKind = 'live' | 'photo' | 'translate' | 'vcam' | 'languages' | 'speed' | 'support' | 'points' | 'validity';
export function classifyLine(line: string): { kind: LineKind; bonus: boolean } {
  const l = line.toLowerCase();
  const bonus = l.startsWith('bonus') || l.includes('virtuelle') || l.includes('virtual camera') || l.includes('prioritaire') || l.includes('priority');
  const kind: LineKind = l.includes('valable') || l.includes('valid') ? 'validity'
    : l.includes('virtuel') || l.includes('virtual') ? 'vcam'
    : l.includes('studio') ? 'live'
    : l.includes('photo') ? 'photo'
    : l.includes('point') ? 'points'
    : l.startsWith('live') || l.startsWith('swap live') || l.includes('en direct') || l.includes('live face') ? 'live'
    : l.includes('langue') || l.includes('language') ? 'languages'
    : l.includes('rapide') || l.includes('fast') ? 'speed'
    : l.includes('support') ? 'support'
    : 'translate';
  return { kind, bonus };
}
