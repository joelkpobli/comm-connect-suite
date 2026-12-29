import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { motionInputSchema } from './motion-transfer';
export const createMotionVideo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => motionInputSchema.parse(d))
  .handler(async ({ data, context }) => (await import('./motion-transfer.server')).startMotion(context.userId, data));
export const getMotionJobs = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => { const service = await import('./motion-transfer.server'); return { configured: service.motionConfigured(), jobs: await service.listMotion(context.userId) }; });
export const getMotionStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => (await import('./motion-transfer.server')).reconcileMotion(data.id, context.userId));
