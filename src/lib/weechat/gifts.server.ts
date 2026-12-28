// Free points (server only). Each has a unique ledger reference, so retries never give it twice.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { CAMERA_SWAP_GIFT_MINUTES, PROMISED_SWAP_GIFT } from './gifts';
import { SWAP_POINTS_PER_SECOND } from './usage-meter';

type Admin = SupabaseClient<Database>;

/** The minutes this account gets on activation, or already got. */
export async function cameraGift(admin: Admin, userId: string, now: number = Date.now()) {
  const reference = `camera-swap-gift:${userId}`;
  const given = await admin.from('credit_transactions').select('amount').eq('reference', reference).maybeSingle();
  if (given.error) throw new Error('Swap gift failed');
  if (given.data) return { minutes: Number(given.data.amount) / (60 * SWAP_POINTS_PER_SECOND), given: true, reference };
  let minutes = CAMERA_SWAP_GIFT_MINUTES;
  if (now < PROMISED_SWAP_GIFT.until) {
    const promised = await admin.from('marketing_email_sends').select('id').eq('user_id', userId)
      .in('campaign', PROMISED_SWAP_GIFT.campaigns).lt('created_at', PROMISED_SWAP_GIFT.sentBefore).limit(1);
    if (promised.error) throw new Error('Swap gift failed');
    if (promised.data.length) minutes = PROMISED_SWAP_GIFT.minutes;
  }
  return { minutes, given: false, reference };
}

/** Swap Live time offered with the camera licence; returns the minutes of this account's gift. */
export async function giveCameraSwapGift(admin: Admin, userId: string, now: number = Date.now()) {
  // The ledger refuses a reference reused with another amount, so a gift already given is left as it is.
  const { minutes, given, reference } = await cameraGift(admin, userId, now);
  // Settle an elapsed validity first, so old points do not come back with the gift.
  await admin.rpc('expire_balances', { p_user_id: userId });
  if (!given) {
    const { error } = await admin.rpc('post_credit_operation', { p_user_id: userId, p_amount: minutes * 60 * SWAP_POINTS_PER_SECOND, p_kind: 'adjustment', p_reason: `Cadeau Weechat Camera : ${minutes} min de Swap Live`, p_reference: reference });
    if (error) throw new Error('Swap gift failed');
  }
  const { data } = await admin.from('balance_validity').select('credits_until').eq('user_id', userId).maybeSingle();
  // An account whose points had run out of validity gets 30 days to use the gift.
  if (data?.credits_until && new Date(data.credits_until).getTime() < now) {
    const r = await admin.rpc('extend_validity', { p_user_id: userId, p_target: 'credits', p_days: 30 });
    if (r.error) throw new Error('Swap gift validity failed');
  }
  return minutes;
}
