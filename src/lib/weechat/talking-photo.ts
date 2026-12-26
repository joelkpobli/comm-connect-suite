import { z } from 'zod';
import { TALKING_PHOTO_MAX_SECONDS } from './ai-pricing';
import { VOICE_SAMPLE_RATE } from './voice-message';

export const TALKING_PHOTO_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const TALKING_PHOTO_MAX_CHARS = 220;
/** 16 s of 16 kHz mono PCM, with a little room for the header and rounding. */
export const TALKING_PHOTO_MAX_WAV_BYTES = 44 + Math.ceil((TALKING_PHOTO_MAX_SECONDS + 0.5) * VOICE_SAMPLE_RATE * 2);

/** Seconds billed for a voice of this length: each started second, with a small tolerance for rounding. */
export const billedSeconds = (voiceSeconds: number) => Math.min(TALKING_PHOTO_MAX_SECONDS, Math.max(1, Math.ceil(voiceSeconds - 0.1)));
/** Most seconds a text can cost. The charge follows the real voice and never goes above this. */
export const estimateSpeechSeconds = (text: string) => Math.min(TALKING_PHOTO_MAX_SECONDS, Math.max(1, Math.ceil(text.trim().length / 13)));

const shared = {
  image: z.string().max(7_000_100).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'invalid_image')
    .refine(v => { const data = v.slice(v.indexOf(',') + 1); return data.length % 4 === 0 && data.length * 3 / 4 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0) <= TALKING_PHOTO_MAX_IMAGE_BYTES; }, 'invalid_image'),
  consent: z.literal(true),
};
export const talkingPhotoSchema = z.discriminatedUnion('mode', [
  z.object({ ...shared, mode: z.literal('text'), script: z.string().trim().min(1).max(TALKING_PHOTO_MAX_CHARS), language: z.enum(['fr', 'en']), voice: z.enum(['female', 'male']) }),
  z.object({ ...shared, mode: z.literal('audio'), audio: z.string().min(100).max(Math.ceil(TALKING_PHOTO_MAX_WAV_BYTES * 4 / 3) + 4).regex(/^[A-Za-z0-9+/]+={0,2}$/, 'invalid_audio') }),
]);
export type TalkingPhotoRequest = z.infer<typeof talkingPhotoSchema>;
export const talkingPhotoCopy = {
  fr: {
    title: 'Photo parlante', intro: 'Une photo, votre voix ou votre texte, une vidéo où le personnage parle.',
    sample: 'Écouter l’essai de photo parlante', sampleNote: 'Exemple créé avec la version précédente. Votre rendu peut différer.',
    photo: 'Photo du personnage', source: 'Voix de la vidéo', fromText: 'Écrire un texte', fromAudio: 'Utiliser ma voix', record: 'Enregistrer ma voix', stop: 'Arrêter', importAudio: 'Importer un fichier audio', yourVoice: 'Votre audio', audioHint: `${TALKING_PHOTO_MAX_SECONDS} secondes maximum. La bouche suit votre enregistrement.`, audioTooLong: `L’audio dépasse ${TALKING_PHOTO_MAX_SECONDS} secondes.`, audioBad: 'Fichier audio illisible.', mic: 'Micro inaccessible. Autorisez-le ou importez un fichier.', script: 'Texte à prononcer', placeholder: 'Bonjour ! Voici le message que je souhaite partager…',
    privacy: 'En confirmant, votre photo et votre texte ou audio sont envoyés aux services de voix et de vidéo. Weechat ne conserve pas ces fichiers. Téléchargez le résultat dès qu’il est prêt : son lien est temporaire.',
    consent: 'J’ai l’accord de la personne représentée et de la personne qui parle, et j’autorise l’envoi de ces fichiers pour cette création.',
    upTo: 'Au maximum', realLength: 'Vous payez la durée réelle de la voix, jamais plus que ce montant.', length: 'Durée', language: 'Langue de la parole', voice: 'Voix souhaitée', female: 'Féminine', male: 'Masculine',
    tip: 'La durée de la vidéo suit la voix. Avec un texte, la voix est générée ; avec « Utiliser ma voix », c’est la vôtre.',
    create: 'Créer la photo parlante', busy: 'Création en cours…', error: 'Utilisez une photo JPG, PNG ou WebP de 5 Mo maximum.',
    failure: 'La création a échoué. Si des points ont été débités, leur remboursement est automatique.',
    insufficient: 'Points insuffisants. Rechargez votre compte avant de créer cette vidéo.',
    unavailable: 'Service momentanément indisponible. Aucun point n’est débité.',
    uncertain: 'Impossible de confirmer le résultat pour le moment. Vérifiez la création avant de relancer.',
    refunded: 'La création a échoué. Vos points ont été remboursés.', download: 'Ouvrir / télécharger la vidéo',
    rejected: 'Contenu refusé par le filtre du service vidéo (photo, voix ou texte non accepté). Vos points ont été remboursés.',
    noFace: 'Aucun visage net détecté. Essayez une photo de face. Vos points ont été remboursés.', tooLong: `La voix dépasse ${TALKING_PHOTO_MAX_SECONDS} secondes. Raccourcissez le texte. Aucun point débité.`,
    balance: 'Solde',     preview: 'Aperçu de la photo choisie',
  },
  en: {
    title: 'Talking photo', intro: 'A photo, your voice or your text, a video where the character speaks.',
    sample: 'Listen to the talking photo sample', sampleNote: 'Sample made with the previous version. Your result may differ.',
    photo: 'Character photo', source: 'Video voice', fromText: 'Write a text', fromAudio: 'Use my voice', record: 'Record my voice', stop: 'Stop', importAudio: 'Upload an audio file', yourVoice: 'Your audio', audioHint: `${TALKING_PHOTO_MAX_SECONDS} seconds max. The mouth follows your recording.`, audioTooLong: `The audio is longer than ${TALKING_PHOTO_MAX_SECONDS} seconds.`, audioBad: 'Unreadable audio file.', mic: 'Microphone unavailable. Allow it or upload a file.', script: 'Text to speak', placeholder: 'Hello! Here is the message I would like to share…',
    privacy: 'When you confirm, your photo and text or audio are sent to the voice and video services. Weechat does not retain these files. Download the result as soon as it is ready: its link is temporary.',
    consent: 'I have the consent of the person shown and of the person speaking, and authorize sending these files for this creation.',
    upTo: 'At most', realLength: 'You pay the real length of the voice, never more than this amount.', length: 'Length', language: 'Spoken language', voice: 'Preferred voice', female: 'Female', male: 'Male',
    tip: 'The video lasts as long as the voice. With text the voice is generated; with “Use my voice” it is yours.',
    create: 'Create talking photo', busy: 'Creating…', error: 'Use a JPG, PNG or WebP photo up to 5 MB.',
    failure: 'Creation failed. If points were charged, they are refunded automatically.',
    insufficient: 'Not enough points. Top up your account before creating this video.',
    unavailable: 'Service temporarily unavailable. No points are charged.',
    uncertain: 'The result cannot be confirmed yet. Check the creation before starting another one.',
    refunded: 'Creation failed. Your points were refunded.', download: 'Open / download video',
    rejected: 'Content rejected by the video service filter (photo, voice or text not accepted). Your points were refunded.',
    noFace: 'No clear face found. Try a front-facing photo. Your points were refunded.', tooLong: `The voice is longer than ${TALKING_PHOTO_MAX_SECONDS} seconds. Shorten the text. No points charged.`,
    balance: 'Balance',     preview: 'Selected photo preview',
  },
} as const;