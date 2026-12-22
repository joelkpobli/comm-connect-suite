// Payment journal (server only): one row per checkout so the founder sees every payment that was
// started, paid or dropped. It never credits anything: balances move only through grantItem.
export type CheckoutStatus = 'open' | 'paid' | 'cancelled' | 'failed';
type Entry = { provider: 'sebpay' | 'whop'; sessionId: string; userId: string; itemId: string; amountXOF: number; status: CheckoutStatus };

/** Best effort: a journal failure must never block or undo a verified credit. "paid" is final. */
export async function logCheckout(e: Entry) {
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const now = new Date().toISOString();
    const key = { provider: e.provider, session_id: e.sessionId };
    if (e.status === 'open' || e.status === 'paid') {
      const { error } = await supabaseAdmin.from('payment_checkouts').upsert({ ...key, user_id: e.userId, item_id: e.itemId, amount_xof: e.amountXOF, status: e.status, ...(e.status === 'paid' ? { paid_at: now } : {}) }, { onConflict: 'provider,session_id', ignoreDuplicates: true });
      if (error) console.error('payment journal failed', error.message);
      if (e.status === 'open') return;
    }
    const { error } = await supabaseAdmin.from('payment_checkouts').update({ status: e.status, updated_at: now, ...(e.status === 'paid' ? { paid_at: now } : {}) }).eq('provider', e.provider).eq('session_id', e.sessionId).neq('status', 'paid');
    if (error) console.error('payment journal failed', error.message);
  } catch (err) { console.error('payment journal failed', err instanceof Error ? err.message : err); }
}
