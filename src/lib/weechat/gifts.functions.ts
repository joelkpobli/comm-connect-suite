import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

/** So the purchase screen announces the gift this member will really get. */
export const getCameraGift = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { cameraGift } = await import('./gifts.server');
    return { minutes: (await cameraGift(supabaseAdmin, context.userId)).minutes };
  });
