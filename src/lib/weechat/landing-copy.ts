import { SWAP_POINTS_PER_SECOND, SWAP_VOICE_AVAILABLE, SWAP_VOICE_POINTS_PER_SECOND } from './usage-meter';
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
// Consumption rules (presentation): Swap Live 2 pts/s · Restyle 2 pts/s · Photo 2 pts/photo.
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
  aiTokens?: number;
  bonusAiTokens?: number;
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
  pack({ id: 'decouverte', name: 'Pack Découverte', badge: 'Offre découverte', price: { XOF: '3 900', EUR: '5,95', USD: '6,50' }, points: 720, validity: 7 },
    ['Support WhatsApp standard', 'Valable 7 jours'], ['Standard WhatsApp support', 'Valid 7 days']),
  pack({ id: 'starter', name: 'Starter', price: { XOF: '12 900', EUR: '19,70', USD: '21,50' }, points: 2400, bonusAiTokens: 100, validity: 30 },
    [`Studio Diffusion Vidéo : ${span(2400, 1)}`, 'Support WhatsApp standard', 'Bonus : 100 jetons IA', 'Valable 30 jours'],
    [`Studio Video Broadcast: ${span(2400, 1)}`, 'Standard WhatsApp support', 'Bonus: 100 AI tokens', 'Valid 30 days']),
  pack({ id: 'standard', name: 'Standard', popular: true, price: { XOF: '31 900', EUR: '48,60', USD: '53' }, points: 6000, bonusAudioMin: 30, bonusAiTokens: 200, validity: 90 },
    [`Studio Diffusion Vidéo : ${span(6000, 1)}`, `Studio Transformation Avatar : ${span(6000, 5)}`, 'Bonus : Traduction 30 min', 'Bonus : 200 jetons IA', 'Support prioritaire', 'Valable 90 jours'],
    [`Studio Video Broadcast: ${span(6000, 1)}`, `Studio Avatar Transformation: ${span(6000, 5)}`, 'Bonus: 30 min translation', 'Bonus: 200 AI tokens', 'Priority support', 'Valid 90 days']),
  pack({ id: 'premium', name: 'Premium', price: { XOF: '62 900', EUR: '96', USD: '104,50' }, points: 12000, bonusAudioMin: 60, bonusAiTokens: 450, validity: 365 },
    [`Studio Diffusion Vidéo : ${span(12000, 1)}`, `Studio Transformation Avatar : ${span(12000, 5)}`, 'Bonus : Traduction 1 h', 'Bonus : 450 jetons IA', 'Caméra virtuelle à vie incluse', 'Support prioritaire 7j/7', 'Valable 365 jours'],
    [`Studio Video Broadcast: ${span(12000, 1)}`, `Studio Avatar Transformation: ${span(12000, 5)}`, 'Bonus: 1 h translation', 'Bonus: 450 AI tokens', 'Lifetime virtual camera included', 'Priority support 7 days a week', 'Valid 365 days']),
  pack({ id: 'ultimate', name: 'Ultimate', price: { XOF: '124 900', EUR: '190', USD: '207,50' }, points: 24000, bonusAudioMin: 120, bonusAiTokens: 1000, validity: 365 },
    [`Studio Diffusion Vidéo : ${span(24000, 1)}`, `Studio Transformation Avatar : ${span(24000, 5)}`, 'Bonus : Traduction 2 h', 'Bonus : 1 000 jetons IA', 'Caméra virtuelle à vie incluse', 'Support très prioritaire 24h/24, 7j/7', 'Valable 365 jours'],
    [`Studio Video Broadcast: ${span(24000, 1)}`, `Studio Avatar Transformation: ${span(24000, 5)}`, 'Bonus: 2 h translation', 'Bonus: 1,000 AI tokens', 'Lifetime virtual camera included', 'Top priority support 24/7', 'Valid 365 days']),
];

export const audioPlans: Plan[] = [
  {
    id: 'audio-flash', name: 'Audio Flash', price: { XOF: '4 999', EUR: '7,60', USD: '8,30' }, audioMin: 10, validity: 30,
    lines: { fr: ['10 min de traduction vocale', 'Plus de 50 langues', 'Sens de traduction au choix', 'Valable 30 jours'], en: ['10 min of voice translation', '50+ languages', 'Choose translation direction', 'Valid 30 days'] },
  },
  {
    id: 'audio-pro', name: 'Audio Pro', popular: true, price: { XOF: '22 900', EUR: '35', USD: '38' }, audioMin: 60, validity: 30,
    lines: { fr: ['1 h de traduction vocale', 'Plus de 50 langues', 'Sens de traduction au choix', 'Voix traduite et sous-titres', 'Valable 30 jours'], en: ['1 h of voice translation', '50+ languages', 'Choose translation direction', 'Translated speech and subtitles', 'Valid 30 days'] },
  },
  {
    id: 'audio-marathon', name: 'Audio Marathon', price: { XOF: '39 900', EUR: '61', USD: '66' }, audioMin: 120, validity: 60,
    lines: { fr: ['2 h de traduction vocale', 'Plus de 50 langues', 'Sens de traduction au choix', 'Voix traduite et sous-titres', 'Support prioritaire', 'Valable 60 jours'], en: ['2 h of voice translation', '50+ languages', 'Choose translation direction', 'Translated speech and subtitles', 'Priority support', 'Valid 60 days'] },
  },
];

// AI token packs (Studio IA: Swap Photo 2, image 5, talking photo 6/s). Separate wallet, not usable for Live or audio.
const tk = (n: number) => ({ fr: [`${n / 2} Swap Photos`, `ou ${Math.floor(n / 5)} images IA`, `ou ${Math.floor(n / 6)} s de photo parlante`, 'Valable 365 jours'], en: [`${n / 2} Swap Photos`, `or ${Math.floor(n / 5)} AI images`, `or ${Math.floor(n / 6)} s of talking photo`, 'Valid 365 days'] });
export const tokenPlans: Plan[] = [
  { id: 'tokens-100', name: 'Mini IA', price: { XOF: '1 000', EUR: '1,50', USD: '1,70' }, aiTokens: 100, validity: 365, lines: tk(100) },
  { id: 'tokens-260', name: 'Créateur IA', price: { XOF: '2 500', EUR: '3,80', USD: '4,20' }, aiTokens: 260, validity: 365, lines: tk(260) },
  { id: 'tokens-550', name: 'Studio IA', popular: true, price: { XOF: '5 000', EUR: '7,60', USD: '8,30' }, aiTokens: 550, validity: 365, lines: tk(550) },
  { id: 'tokens-1200', name: 'Pro IA', price: { XOF: '10 000', EUR: '15,25', USD: '16,70' }, aiTokens: 1200, validity: 365, lines: tk(1200) },
];

// Support level per Swap Live pack (higher value packs get faster support).
export const supportTier: Record<string, { fr: string; en: string }> = {
  decouverte: { fr: 'Standard', en: 'Standard' }, starter: { fr: 'Standard', en: 'Standard' },
  standard: { fr: 'Prioritaire', en: 'Priority' }, premium: { fr: 'Prioritaire 7j/7', en: 'Priority 7/7' }, ultimate: { fr: 'Très prioritaire 24/7', en: 'Top priority 24/7' },
};

export const consumption = { live: 2, restyle: 2, photo: 2 }; // pts per second / per photo
// Studio points per second of video: Case 1 streams a ready video, Case 2 transforms it (costs more).
export const studioRates = { cas1: 1, cas2: 5 };
// Weechat Camera: one-time lifetime licence (FCFA), included in Premium and Ultimate.
export const cameraLicense = { priceXOF: 10000, price: { XOF: '10 000', EUR: '15,25', USD: '16,70' }, includedIn: ['premium', 'ultimate'] };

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
  tabs: ['Swap Live', 'Traduction en temps réel', 'Studio Diffusion Vidéo', 'Rediffusion en direct', 'Direct caméra et écran', 'Studio Transformation Avatar', 'Restyle Live'],
  panels: [
    { title: 'Votre avatar en direct, avec ou sans voix traduite.', text: 'Deux écrans dans le logiciel Windows : Visuel à 2 points/s, ou Voix & Traduction à 5 points/s. Choisissez un avatar du catalogue ou importez votre photo. L’image apparaît au choix ; son animation commence après le démarrage du direct.', points: ['Langues et voix proposée ou importée dans le mode Voix', 'Aperçu webcam privé avant le direct', 'Calcul en ligne · caméra virtuelle Windows'], status: 'Application Windows' },
    { title: 'Parlez dans votre langue. Weechat traduit pour votre interlocuteur.', text: 'Pendant un appel WhatsApp, Instagram ou un live TikTok, vous parlez français : votre interlocuteur entend votre message dans sa langue, avec les sous-titres.', points: ['Plus de 50 langues disponibles', 'Voix traduite et sous-titres en direct', 'Minutes de traduction décomptées à la seconde'], status: 'Dans le navigateur' },
    { title: 'Diffusez une vidéo prête comme si c’était votre webcam.', text: 'Choisissez une vidéo MP4 : Weechat la lit en boucle dans « Weechat Camera », avec son propre son. Idéal pour un live TikTok ou une présentation.', points: ['Écran dédié avec aperçu du fichier', 'Portrait ou paysage dans la caméra horizontale', 'Heures Studio dédiées · son via le micro virtuel'], status: 'Application Windows · Studio' },
    { title: 'Rediffusion en direct : votre vidéo enregistrée passe comme un direct.', text: 'Choisissez une vidéo déjà enregistrée : culte, émission, formation, présentation. Weechat l’envoie en continu sur vos pages et la relance toute seule à la fin. Vos spectateurs voient la mention « en direct » de la plateforme.', points: ['YouTube, Facebook, TikTok, Twitch et d’autres, plusieurs à la fois', 'Paysage ou portrait, 720p ou 1080p', 'Sans points · 2 mois offerts à l’activation de Weechat Camera'], status: 'Application Windows · Diffusion en direct' },
    { title: 'Direct caméra et écran : ce qui se passe maintenant, en direct.', text: 'Filmez un événement avec votre caméra, ou montrez l’écran de votre PC, avec votre micro. Weechat l’envoie en temps réel sur vos pages, sans autre logiciel à installer.', points: ['Votre caméra ou l’écran du PC, avec ou sans micro', 'Plusieurs réseaux à la fois', 'Sans points · 2 mois offerts à l’activation de Weechat Camera'], status: 'Application Windows · Diffusion en direct' },
    { title: 'Créez une vidéo avatar à partir de votre vidéo et d’une photo.', text: 'Importez une vidéo de 15 secondes maximum et une photo autorisée. La transformation du personnage coûte 5 points/s, en 480p. Le résultat MP4 peut ensuite être diffusé en boucle. Un premier rendu réel reste à valider.', points: ['Photo et vidéo dans un écran dédié', 'Estimation avant envoi · prix vérifié par le serveur', 'MP4 enregistré sur votre Bureau'], status: 'Windows · validation du rendu en cours' },
    { title: 'Restyle Live : changez le style de votre image.', text: 'Appliquez des filtres à votre webcam en direct : noir et blanc, couleurs vives, contraste.', points: ['Filtres appliqués en direct', 'Traitement sur votre appareil', 'Sans consommation de points'], status: 'Dans le navigateur' },
  ],
  studioDemo: { video: 'Ma vidéo.mp4', photo: 'Photo du visage', result: 'Vidéo avatar.mp4', loop: 'Lecture en boucle', cam: 'Weechat Camera', mic: 'Micro virtuel', processing: 'Transformation…' },
  bubbles: ['Bonjour, vous m’entendez bien ?', 'Hello, can you hear me clearly?'],
  try: 'Lire le guide de cette fonction',
  ctas: ['Essayer Swap Live', 'Essayer la traduction', 'Télécharger le Studio', 'Lancer une rediffusion', 'Passer en direct', 'Créer ma vidéo avatar', 'Essayer Restyle'],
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
  priceModeHint: 'Choisissez votre usage : points vidéo, minutes de traduction ou jetons IA.',
  modeSwap: 'Swap Live', modeAudio: 'Audio', modeTokens: 'Jetons IA', tokensTitle: 'Jetons IA', tokensSub: 'Pour le Studio IA : Swap Photo, images IA et photo parlante. Ne servent pas au Live ni à la traduction.', showPricesIn: 'Afficher les prix en :',
  swapTitle: 'Swap Live', swapSub: 'Transformez votre visage et votre apparence en temps réel.',
  audioTitle: 'Traduction audio', audioSub: 'Parlez. On traduit votre voix en temps réel.',
  points: 'points', bonusLabel: 'Bonus inclus', choose: 'Choisir', popular: 'Meilleur choix', days: 'jours',
  consumptionNote: 'Consommation : Swap Live Visuel 2 pts/s · Swap Live Voix & Traduction 5 pts/s · Studio Diffusion Vidéo (diffuser en direct une vidéo prête) 1 pt/s · Studio Transformation Avatar (l’IA remplace le visage de votre vidéo par celui d’une photo) 5 pts/s. Les points d’un pack servent à toutes ces fonctions.',
  camTitle: 'Licence Weechat Camera', camSub: 'Paiement unique · à vie', camLines: ['Weechat apparaît comme caméra dans WhatsApp, Facebook Live, TikTok, Google Meet, Zoom', 'Aucune expiration', 'Incluse dans Premium et Ultimate'], camNote: '',
  priceDisclaimer: 'Paiement unique par pack, sans abonnement.',
  faqTitle: 'Foire aux questions',
  faq: [
    ['Comment fonctionnent les points ?', 'Vous achetez des points prépayés, consommés selon vos actions : 2 points par seconde de Swap Live Visuel ou de Restyle, 5 points par seconde de Swap Live Voix & Traduction, 2 points par photo. Les points ne correspondent pas à des minutes d’appel.'],
    ['Comment utiliser Weechat sur WhatsApp, Zoom ou Discord ?', 'Weechat se présente comme une caméra et un micro virtuels que vous sélectionnez dans votre application d’appel.'],
    ['Faut-il un ordinateur puissant ou une carte graphique (GPU) ?', 'Non. Le Swap Live est calculé en ligne : une carte graphique n’est pas nécessaire. Il faut une connexion Internet stable ; la fluidité dépend de votre connexion.'],
    ['Puis-je utiliser Weechat sur mon téléphone ?', 'Le Studio fonctionne dans le navigateur mobile pour les essais.'],
    ['Est-ce que Weechat est disponible sur Mac ?', 'Le module caméra virtuelle vise d’abord Windows. Une version Mac est à l’étude, sans date confirmée.'],
    ['Que se passe-t-il si je n’ai plus de points en plein live ?', 'Le live s’arrête proprement à la fin de vos points. Rechargez en quelques secondes par Mobile Money ou carte pour continuer.'],
    ['Est-ce que l’application conserve mes vidéos ou mes visages ?', 'Non. Aucun enregistrement audio ou vidéo n’est conservé, et vos photos importées restent dans votre navigateur.'],
    ['Puis-je utiliser Weechat pour usurper l’identité de quelqu’un ?', 'Non. L’usurpation d’identité, l’escroquerie et les deepfakes non consentis sont strictement interdits et entraînent la suspension du compte.'],
    ['Suis-je responsable des contenus que je crée ?', 'Oui. Vous devez signaler les contenus générés comme tels et respecter les lois en vigueur dans votre pays.'],
  ],
  helpTitle: 'Besoin d’aide pour installer ?', helpText: 'L’installation ou la caméra virtuelle vous résiste ? Écrivez-nous, on vous accompagne pas à pas.', helpCta: 'Nous contacter',
  finalTitle: 'Lancez votre premier essai aujourd’hui.', finalText: 'Créez votre compte et testez la traduction vocale dans le Studio.', signup: 'Créer mon compte', haveAccount: 'J’ai déjà un compte',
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
  tabs: ['Swap Live', 'Real-time translation', 'Studio Video Broadcast', 'Live replay', 'Camera & screen live', 'Studio Avatar Transformation', 'Restyle Live'],
  panels: [
    { title: 'Your live avatar, with or without translated speech.', text: 'Two Windows screens: Visual at 2 points/s, or Voice & Translation at 5 points/s. Pick a catalogue avatar or import your photo. The picture appears when selected; animation begins when you start the live session.', points: ['Languages and a preset or imported voice in Voice mode', 'Private webcam preview before going live', 'Online processing · Windows virtual camera'], status: 'Windows app' },
    { title: 'Speak your language. Weechat translates for the other person.', text: 'During a WhatsApp or Instagram call or a TikTok live, you speak your language: the other person hears it in theirs, with subtitles.', points: ['50+ languages available', 'Live translated voice and subtitles', 'Translation minutes counted by the second'], status: 'In the browser' },
    { title: 'Broadcast a ready-made video as if it were your webcam.', text: 'Pick an MP4 video: Weechat loops it in “Weechat Camera”, with its own sound. Great for a TikTok live or a presentation.', points: ['Dedicated screen with file preview', 'Portrait or landscape content in the horizontal camera', 'Separate Studio hours · sound via virtual mic'], status: 'Windows app · Studio' },
    { title: 'Live replay: your recorded video airs as a live broadcast.', text: 'Pick a video you already recorded: a service, a show, a course, a presentation. Weechat sends it non-stop to your pages and restarts it by itself at the end. Your viewers see the platform’s “live” label.', points: ['YouTube, Facebook, TikTok, Twitch and more, several at once', 'Landscape or portrait, 720p or 1080p', 'No points · 2 months offered when Weechat Camera is activated'], status: 'Windows app · Live broadcasting' },
    { title: 'Camera & screen live: what is happening now, live.', text: 'Film an event with your camera, or show your PC screen, with your microphone. Weechat sends it in real time to your pages, with no other software to install.', points: ['Your camera or the PC screen, with or without microphone', 'Several networks at once', 'No points · 2 months offered when Weechat Camera is activated'], status: 'Windows app · Live broadcasting' },
    { title: 'Create an avatar video from your video and a photo.', text: 'Import a video up to 15 seconds and an authorised photo. Character transformation costs 5 points/s at 480p. The resulting MP4 can then be broadcast on repeat. A first real output still needs validation.', points: ['Photo and video in a dedicated screen', 'Estimate before upload · server-verified price', 'MP4 saved to your Desktop'], status: 'Windows · output validation pending' },
    { title: 'Restyle Live: change your image style.', text: 'Apply live webcam filters: monochrome, vivid colours, contrast.', points: ['Filters applied live', 'Processed on your device', 'No points used'], status: 'In the browser' },
  ],
  studioDemo: { video: 'My video.mp4', photo: 'Face photo', result: 'Avatar video.mp4', loop: 'Loop playback', cam: 'Weechat Camera', mic: 'Virtual mic', processing: 'Transforming…' },
  bubbles: ['Bonjour, vous m’entendez bien ?', 'Hello, can you hear me clearly?'],
  try: 'Read this feature guide',
  ctas: ['Try Swap Live', 'Try translation', 'Download Studio', 'Start a replay', 'Go live', 'Create my avatar video', 'Try Restyle'],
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
  priceModeHint: 'Pick your use: video points, translation minutes or AI tokens.',
  modeSwap: 'Swap Live', modeAudio: 'Audio', modeTokens: 'AI tokens', tokensTitle: 'AI tokens', tokensSub: 'For the AI Studio: Swap Photo, AI images and talking photo. Not used for Live or translation.', showPricesIn: 'Show prices in:',
  swapTitle: 'Swap Live', swapSub: 'Transform your face and appearance in real time.',
  audioTitle: 'Audio translation', audioSub: 'Speak. We translate your voice in real time.',
  points: 'points', bonusLabel: 'Included bonus', choose: 'Choose', popular: 'Best choice', days: 'days',
  consumptionNote: 'Usage: Swap Live Visual 2 pts/s · Swap Live Voice & Translation 5 pts/s · Studio Video Broadcast (stream a ready video live) 1 pt/s · Studio Avatar Transformation (AI replaces the face in your video with a photo) 5 pts/s. A pack’s points work for all of these.',
  camTitle: 'Weechat Camera licence', camSub: 'One-time payment · lifetime', camLines: ['Weechat appears as a camera in WhatsApp, Facebook Live, TikTok, Google Meet, Zoom', 'No expiry', 'Included in Premium and Ultimate'], camNote: '',
  priceDisclaimer: 'One-time payment per pack, no commitment.',
  faqTitle: 'Frequently asked questions',
  faq: [
    ['How do points work?', 'You buy prepaid points consumed by your actions: 2 points per second of Swap Live Visual or Restyle, 5 points per second of Swap Live Voice & Translation, 2 points per photo. Points are not call minutes.'],
    ['How do I use Weechat on WhatsApp, Zoom or Discord?', 'Weechat appears as a virtual camera and microphone that you select in your calling app.'],
    ['Do I need a powerful computer or a GPU?', 'No. Swap Live is computed online, so no graphics card is needed. You need a stable Internet connection; smoothness depends on your connection.'],
    ['Can I use Weechat on my phone?', 'The Studio works in a mobile browser for trials.'],
    ['Is Weechat available on Mac?', 'The virtual camera module targets Windows first. A Mac version is under consideration, with no confirmed date.'],
    ['What happens if I run out of points during a live?', 'The live stops cleanly when your points run out. Top up in seconds by Mobile Money or card to continue.'],
    ['Does the app keep my videos or my faces?', 'No. No audio or video recording is kept, and your uploaded photos stay in your browser.'],
    ['Can I use Weechat to impersonate someone?', 'No. Impersonation, fraud and non-consensual deepfakes are strictly forbidden and lead to account suspension.'],
    ['Am I responsible for the content I create?', 'Yes. You must disclose generated content as such and comply with the laws of your country.'],
  ],
  helpTitle: 'Need help installing?', helpText: 'Struggling with setup or the virtual camera? Write to us, we’ll guide you step by step.', helpCta: 'Contact us',
  finalTitle: 'Start your first trial today.', finalText: 'Create your account and test voice translation in the Studio.', signup: 'Create my account', haveAccount: 'I already have an account',
  footerLegal: 'Terms of use', footerPrivacy: 'Privacy', footerResp: 'Responsible use · 18+',
};
export const landingCopy = (l: L) => (l === 'en' ? en : fr);
export const EUR_TO_XOF = 655.957; // fixed official parity

// Plan line presentation: each line gets an icon kind; bonuses and validity are shown apart.
export type LineKind = 'live' | 'restyle' | 'photo' | 'translate' | 'vcam' | 'languages' | 'speed' | 'support' | 'points' | 'validity';
export function classifyLine(line: string): { kind: LineKind; bonus: boolean } {
  const l = line.toLowerCase();
  const bonus = l.startsWith('bonus') || l.includes('virtuelle') || l.includes('virtual camera') || l.includes('prioritaire') || l.includes('priority');
  const kind: LineKind = l.includes('valable') || l.includes('valid') ? 'validity'
    : l.includes('virtuel') || l.includes('virtual') ? 'vcam'
    : l.includes('restyle') ? 'restyle'
    : l.includes('studio') ? 'live'
    : l.includes('photo') ? 'photo'
    : l.includes('point') || l.includes('jeton') || l.includes('token') ? 'points'
    : l.startsWith('live') || l.startsWith('swap live') || l.includes('en direct') || l.includes('live face') ? 'live'
    : l.includes('langue') || l.includes('language') ? 'languages'
    : l.includes('rapide') || l.includes('fast') ? 'speed'
    : l.includes('support') ? 'support'
    : 'translate';
  return { kind, bonus };
}
