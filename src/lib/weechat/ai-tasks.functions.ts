import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CHARACTER_SWAP_MAX_BYTES } from './ai-pricing';
import type { CharacterSwapResult, TalkingPhotoResult } from './ai-tasks.server';
import { talkingPhotoSchema } from './talking-photo';

const core = () => import('./ai-tasks.server');

export type AiTaskResult =
  | { ok: true; taskId: string; providerJobId: string; cost: number }
  | { ok: false; error: 'provider_not_configured' | 'insufficient' | 'provider_failed' | 'provider_billing' | 'content_rejected' | 'maintenance' | 'failed' };

const media = z.string().max(8_000_000).refine((v) => /^https:\/\//.test(v) || /^data:image\/(png|jpeg|webp);base64,/.test(v), 'invalid_image');
const characterSchema = z.object({ video: z.string().max(Math.ceil(CHARACTER_SWAP_MAX_BYTES * 1.37) + 100).regex(/^data:video\/(mp4|quicktime);base64,/, 'invalid_video'), characterImage: media, scenery: z.enum(['video', 'photo']).default('video') });

export const startCharacterSwapTask = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => characterSchema.parse(d))
  .handler(async ({ data, context }): Promise<CharacterSwapResult> => {
    const raw = Uint8Array.from(atob(data.video.slice(data.video.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    return (await core()).startCharacterSwap(context.userId, raw, data.characterImage, data.scenery);
  });

export const getAiTaskStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(['character_swap', 'talking_photo']), providerJobId: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => (await core()).taskStatus(context.userId, data.kind, data.providerJobId));

export const startTalkingPhotoTask = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => talkingPhotoSchema.parse(d))
  .handler(async ({ data, context }): Promise<TalkingPhotoResult> => (await core()).startTalkingPhoto(context.userId, data, {
    voiceKey: process.env['PALABRA_API_KEY'],
    balance: async () => {
      const r = await context.supabase.rpc('get_credit_totals');
      if (r.error) throw new Error('Balance unavailable');
      const row = Array.isArray(r.data) ? r.data[0] : r.data;
      return Number(row?.balance ?? 0);
    },
  }));
