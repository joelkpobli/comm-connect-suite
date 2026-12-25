// Member opinions (star ratings and ideas): one browser-safe definition for the
// e-mails, the /avis page, the server rules and the founder space.
import { z } from 'zod';
import { WHATSAPP_NUMBER } from './contact';

export type FeedbackLocale = 'fr' | 'en';
export const RATING_TOPICS = ['weechat', 'swap-live', 'swap-live-voix', 'diffusion-boucle', 'rediffusion', 'direct-camera', 'traduction', 'transformation'] as const;
export const IDEA_TOPICS = ['avatars', 'decors', 'voix', 'directs', 'autre'] as const;
export type RatingTopic = (typeof RATING_TOPICS)[number];
export type IdeaTopic = (typeof IDEA_TOPICS)[number];

export const TOPIC_LABELS: Record<RatingTopic | IdeaTopic, Record<FeedbackLocale, string>> = {
  'weechat': { fr: 'Weechat', en: 'Weechat' },
  'swap-live': { fr: 'Swap Live', en: 'Swap Live' },
  'swap-live-voix': { fr: 'Swap Live Voix & Traduction', en: 'Swap Live Voice & Translation' },
  'diffusion-boucle': { fr: 'la diffusion en boucle', en: 'loop broadcasting' },
  'rediffusion': { fr: 'Weechat Streaming avec une vidéo', en: 'Weechat Streaming with a video' },
  'direct-camera': { fr: 'Weechat Streaming avec la caméra', en: 'Weechat Streaming with the camera' },
  'traduction': { fr: 'la traduction en direct', en: 'live translation' },
  'transformation': { fr: 'la transformation vidéo', en: 'video transformation' },
  'avatars': { fr: 'Plus d’avatars', en: 'More avatars' },
  'decors': { fr: 'De nouveaux décors', en: 'New settings and backgrounds' },
  'voix': { fr: 'Une voix et une traduction encore meilleures', en: 'Even better voice and translation' },
  'directs': { fr: 'Plus d’options pour mes directs', en: 'More options for my lives' },
  'autre': { fr: 'Une autre idée', en: 'Another idea' },
};

export const ratingTopic = (value: unknown): RatingTopic => (RATING_TOPICS as readonly unknown[]).includes(value) ? (value as RatingTopic) : 'weechat';
export const ideaTopic = (value: unknown): IdeaTopic => (IDEA_TOPICS as readonly unknown[]).includes(value) ? (value as IdeaTopic) : 'autre';
export const starValue = (value: unknown): number | null => { const n = Number(value); return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null; };

const comment = z.string().trim().max(1000).optional();
const locale = z.enum(['fr', 'en']);
/** A rating always carries 1 to 5 stars; an idea never carries a rating. */
export const feedbackSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('rating'), topic: z.enum(RATING_TOPICS), rating: z.number().int().min(1).max(5), comment, locale }),
  z.object({ kind: z.literal('idea'), topic: z.enum(IDEA_TOPICS), comment, locale }),
]);
export type FeedbackInput = z.infer<typeof feedbackSchema>;

const SITE = 'https://www.weechat.online';
export const ratingUrl = (topic: RatingTopic, stars: number, l: FeedbackLocale) => `${SITE}/avis?sujet=${topic}&note=${stars}&lang=${l}`;
export const ideaUrl = (topic: IdeaTopic, l: FeedbackLocale) => `${SITE}/avis?idee=${topic}&lang=${l}`;

/** The same opinion as a WhatsApp message the member only has to send. */
export function feedbackWhatsapp(input: FeedbackInput): string {
  const en = input.locale === 'en';
  const label = TOPIC_LABELS[input.topic][input.locale];
  const head = input.kind === 'rating'
    ? (en ? `Hello Weechat, my rating for ${label}: ${input.rating}/5.` : `Bonjour Weechat, ma note pour ${label} : ${input.rating}/5.`)
    : (en ? `Hello Weechat, for the next releases I would like: ${label}.` : `Bonjour Weechat, pour les prochaines versions j'aimerais : ${label}.`);
  const text = input.comment ? `${head}\n${input.comment}` : head;
  return `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}
