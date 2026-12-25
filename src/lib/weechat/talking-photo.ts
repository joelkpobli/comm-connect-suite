import { z } from 'zod';
import { TALKING_PHOTO_MAX_SECONDS } from './ai-pricing';

export const TALKING_PHOTO_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const talkingPhotoSchema = z.object({
  image: z.string().max(7_000_100).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'invalid_image')
    .refine(v => { const data = v.slice(v.indexOf(',') + 1); return data.length % 4 === 0 && data.length * 3 / 4 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0) <= TALKING_PHOTO_MAX_IMAGE_BYTES; }, 'invalid_image'),
  script: z.string().trim().min(1).max(2000),
  seconds: z.number().int().min(1).max(TALKING_PHOTO_MAX_SECONDS),
  language: z.enum(['fr', 'en']), voice: z.enum(['female', 'male']), consent: z.literal(true),
});
export const talkingPhotoCopy = {
  fr: {
    title: 'Photo parlante', intro: 'Une photo, votre texte, une vidéo où le personnage parle.',
    sample: 'Écouter l’essai de photo parlante', sampleNote: 'Exemple réel · 5 secondes · 720p. Le rendu et la voix peuvent varier selon la photo et le texte.',
    photo: 'Photo du personnage', script: 'Texte à prononcer', placeholder: 'Bonjour ! Voici le message que je souhaite partager…',
    privacy: 'En confirmant, votre photo et votre texte sont envoyés au service de génération vidéo. Weechat ne conserve pas ces fichiers. Téléchargez le résultat dès qu’il est prêt : son lien est temporaire.',
    consent: 'J’ai l’accord de la personne représentée et j’autorise l’envoi de la photo et du texte pour cette création.',
    duration: 'Durée de la vidéo (secondes)', language: 'Langue de la parole', voice: 'Voix souhaitée', female: 'Féminine', male: 'Masculine',
    tip: 'Choisissez une durée suffisante pour votre texte (1 à 16 s). Un texte trop long risque d’être coupé. La voix est générée, pas clonée.',
    create: 'Créer la photo parlante', busy: 'Création en cours…', error: 'Utilisez une photo JPG, PNG ou WebP de 5 Mo maximum.',
    failure: 'La création a échoué. Si des points ont été débités, leur remboursement est automatique.',
    insufficient: 'Points insuffisants. Rechargez votre compte avant de créer cette vidéo.',
    unavailable: 'Service momentanément indisponible. Aucun point n’est débité.',
    uncertain: 'Impossible de confirmer le résultat pour le moment. Vérifiez la création avant de relancer.',
    refunded: 'La création a échoué. Vos points ont été remboursés.', download: 'Ouvrir / télécharger la vidéo',
    rejected: 'Contenu refusé par le filtre du service vidéo (photo ou texte non accepté). Vos points ont été remboursés.',
    balance: 'Solde', rate: '25 points par seconde · sortie 720p',
    preview: 'Aperçu de la photo choisie',
  },
  en: {
    title: 'Talking photo', intro: 'A photo, your text, a video where the character speaks.',
    sample: 'Listen to the talking photo sample', sampleNote: 'Real sample · 5 seconds · 720p. The result and voice may vary with the photo and text.',
    photo: 'Character photo', script: 'Text to speak', placeholder: 'Hello! Here is the message I would like to share…',
    privacy: 'When you confirm, your photo and text are sent to the video generation service. Weechat does not retain these files. Download the result as soon as it is ready: its link is temporary.',
    consent: 'I have the consent of the person shown and authorize sending this photo and text for this creation.',
    duration: 'Video duration (seconds)', language: 'Spoken language', voice: 'Preferred voice', female: 'Female', male: 'Male',
    tip: 'Allow enough time for your text (1–16 s). Text that is too long may be cut short. The voice is generated, not cloned.',
    create: 'Create talking photo', busy: 'Creating…', error: 'Use a JPG, PNG or WebP photo up to 5 MB.',
    failure: 'Creation failed. If points were charged, they are refunded automatically.',
    insufficient: 'Not enough points. Top up your account before creating this video.',
    unavailable: 'Service temporarily unavailable. No points are charged.',
    uncertain: 'The result cannot be confirmed yet. Check the creation before starting another one.',
    refunded: 'Creation failed. Your points were refunded.', download: 'Open / download video',
    rejected: 'Content rejected by the video service filter (photo or text not accepted). Your points were refunded.',
    balance: 'Balance', rate: '25 points per second · 720p output',
    preview: 'Selected photo preview',
  },
} as const;