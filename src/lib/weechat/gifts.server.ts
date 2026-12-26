// Free points (server only). Each has a unique ledger reference, so retries never give it twice.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { CAMERA_SWAP_GIFT_MINUTES, CAMERA_SWAP_GIFT_POINTS } from './gifts';

type Admin = SupabaseClient<Database>;

/** Swap Live time offered with the camera licence. */
export async function giveCameraSwapGift(admin: Admin, userId: string) {
  // Settle an elapsed validity first, so old points do not come back with the gift.
  await admin.rpc('expire_balances', { p_user_id: userId });
  const { error } = await admin.rpc('post_credit_operation', { p_user_id: userId, p_amount: CAMERA_SWAP_GIFT_POINTS, p_kind: 'adjustment', p_reason: `Cadeau Weechat Camera : ${CAMERA_SWAP_GIFT_MINUTES} min de Swap Live`, p_reference: `camera-swap-gift:${userId}` });
  if (error) throw new Error('Swap gift failed');
  const { data } = await admin.from('balance_validity').select('credits_until').eq('user_id', userId).maybeSingle();
  // An account whose points had run out of validity gets 30 days to use the gift.
  if (data?.credits_until && new Date(data.credits_until).getTime() < Date.now()) {
    const r = await admin.rpc('extend_validity', { p_user_id: userId, p_target: 'credits', p_days: 30 });
    if (r.error) throw new Error('Swap gift validity failed');
  }
}
