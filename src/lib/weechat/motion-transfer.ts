import { z } from 'zod';

export const MOTION_VIDEO_BYTES = 50 * 1024 * 1024;
export const MOTION_IMAGE_BYTES = 5 * 1024 * 1024;
export const motionModes = {
  animation: { name: 'Animation rapide', en: 'Quick animation', rate: 6, min: 0.5, max: 60, people: 1, credits: 1, perPerson: true, detail: 'Votre photo reprend les gestes. Décor de la vidéo, fond vert ou transparent. Une personne par import.', detailEn: 'Your photo performs the moves. Original scene, green or transparent background. One person per upload.', note: 'Pour les danses et animations. Les interactions avec le décor peuvent varier.', noteEn: 'For dances and animations. Interaction with the scene may vary.' },
  standard: { name: 'Remplacement Standard', en: 'Standard replacement', rate: 12, min: 4, max: 16, people: 4, credits: 2, perPerson: false, detail: 'Remplace les personnes en conservant la scène, les mouvements et la caméra de la vidéo.', detailEn: 'Replace people while keeping the scene, motion and camera of your video.', note: 'Le choix économique pour les scènes courtes. La fidélité peut varier.', noteEn: 'An economical choice for short scenes. Fidelity may vary.' },
  realistic: { name: 'Remplacement Réaliste', en: 'Realistic replacement', rate: 28, min: 4, max: 16, people: 5, credits: 5, perPerson: false, detail: 'Prépare des images clés avant le remplacement. Conserve la scène et les mouvements.', detailEn: 'Prepares key frames before replacement. Keeps the scene and motion.', note: 'Préparation plus poussée, coût plus élevé. Le résultat reste à vérifier.', noteEn: 'More preparation, higher cost. Results still need checking.' },
  complex: { name: 'Scène longue / Complexe', en: 'Long / complex scene', rate: 55, min: 5, max: 60, people: 10, credits: 10, perPerson: false, detail: 'Pour les vidéos plus longues ou plusieurs personnages, avec des consignes de remplacement.', detailEn: 'For longer videos or several characters, with replacement instructions.', note: 'Le plus coûteux. Choisissez-le si 16 secondes ne suffisent pas.', noteEn: 'The most expensive option. Choose it when 16 seconds are not enough.' },
} as const;
export type MotionMode = keyof typeof motionModes;
export type MotionBackground = 'original' | 'green' | 'transparent';
export function motionQuote(mode: MotionMode, duration: number, people: number) {
  const m = motionModes[mode];
  if (!Number.isFinite(duration) || duration < m.min || duration > m.max) throw new Error('duration_invalid');
  if (!Number.isInteger(people) || people < 1 || people > m.people) throw new Error('people_invalid');
  const seconds = Math.ceil(duration);
  return { seconds, people, cost: seconds * m.rate * (m.perPerson ? people : 1), providerCredits: seconds * m.credits * (m.perPerson ? people : 1) };
}
const path = z.string().min(1).max(220).regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/(video\.(mp4|mov)|photo-\d+\.(png|jpg|webp))$/);
export const motionInputSchema = z.object({
  id: z.string().uuid(), mode: z.enum(['animation','standard','realistic','complex']),
  videoPath: path, photos: z.array(z.object({ path, target: z.string().trim().max(160) })).min(1).max(10),
  background: z.enum(['original','green','transparent']).default('original'),
  expectedCost: z.number().int().positive().max(33000), consent: z.literal(true),
}).superRefine((v, ctx) => {
  if (new Set(v.photos.map(p => p.path)).size !== v.photos.length) ctx.addIssue({ code: 'custom', message: 'duplicate_photo' });
  if (v.photos.length > motionModes[v.mode].people) ctx.addIssue({ code: 'custom', message: 'people_invalid' });
  if (v.photos.length > 1 && v.photos.some(p => p.target.length < 3)) ctx.addIssue({ code: 'custom', message: 'target_required' });
  if (v.photos.some(p => /<|>/.test(p.target))) ctx.addIssue({ code: 'custom', message: 'invalid_target' });
  if (v.mode !== 'animation' && v.background !== 'original') ctx.addIssue({ code: 'custom', message: 'background_invalid' });
});
export type MotionInput = z.infer<typeof motionInputSchema>;
export type MotionJob = { id: string; mode: MotionMode; seconds: number; people: number; cost: number; state: 'created' | 'submitting' | 'pending' | 'completed' | 'failed' | 'uncertain'; result_url: string | null; alpha_url: string | null; failure: string | null; refunded: boolean; created_at: string };
export function motionTargets(photos: MotionInput['photos']) {
  return photos.map((p, i) => `<Character${i + 1}>${p.target}`).join('');
}
