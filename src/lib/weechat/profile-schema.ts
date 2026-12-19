import { z } from 'zod';
export const profileSchema = z.object({
  display_name: z.string().trim().max(80),
  ui_locale: z.enum(['fr', 'en']),
  voice_language: z.enum(['fr', 'en', 'es', 'de', 'pt']),
  avatar_choice: z.enum(['initials', 'orbit', 'spark', 'leaf', 'wave', 'photo']).optional(),
  avatar_path: z.string().max(180).regex(/^[a-zA-Z0-9/-]+\.(jpg|png|webp)$/).nullable().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;