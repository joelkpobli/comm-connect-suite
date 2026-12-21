// Affiliate programme, server side: who is referred, whether the first-pack discount applies,
// and the single commission per referred buyer. Every write uses the service client after the
// caller or the payment has been verified.
import type { CatalogueItem } from './catalog';
import { commissionXOF, earnsCommission } from './affiliate';

type Db = typeof import('@/integrations/supabase/client.server')['supabaseAdmin'];

/** True once the account has bought any pack (camera licence alone does not count). */
export async function hasBoughtPack(db: Db, userId: string): Promise<boolean> {
  const [credits, audio, studio, stream] = await Promise.all([
    db.from('credit_transactions').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('kind', 'purchase'),
    db.from('audio_time_transactions').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('kind', 'purchase'),
    db.from('studio_transactions').select('id', { count: 'exact', head: true }).eq('user_id', userId).like('reference', 'studio:%'),
    db.from('stream_pass_grants').select('reference', { count: 'exact', head: true }).eq('user_id', userId).like('reference', 'stream:%'),
  ]);
  for (const r of [credits, audio, studio, stream]) if (r.error) throw new Error('Purchase history unavailable');
  return [credits, audio, studio, stream].some(r => (r.count ?? 0) > 0);
}

/** The approved affiliate a still-unconverted account is attached to, or null. */
export async function activeReferrer(db: Db, userId: string): Promise<string | null> {
  const { data: referral } = await db.from('referrals').select('affiliate_user_id').eq('referred_user_id', userId).maybeSingle();
  if (!referral) return null;
  const { data: affiliate } = await db.from('affiliates').select('status').eq('user_id', referral.affiliate_user_id).maybeSingle();
  if (affiliate?.status !== 'approved') return null;
  const { data: paid } = await db.from('affiliate_commissions').select('id').eq('referred_user_id', userId).maybeSingle();
  if (paid) return null;
  return (await hasBoughtPack(db, userId)) ? null : referral.affiliate_user_id;
}

/** The 5 % reduction applies only to a referred account's first pack, never to the camera licence. */
export async function referralDiscountApplies(db: Db, userId: string, itemId: string): Promise<boolean> {
  if (!earnsCommission(itemId)) return false;
  return (await activeReferrer(db, userId)) !== null;
}

/**
 * Records the one commission a referred buyer can ever generate. Called before the purchase is
 * credited, so "first pack" is still true; the unique buyer and payment reference make a
 * repeated delivery of the same payment, or any later pack, add nothing.
 */
export async function recordCommission(db: Db, item: CatalogueItem, userId: string, ref: string, paidXOF: number): Promise<void> {
  if (!earnsCommission(item.id) || !(paidXOF > 0)) return;
  const affiliateId = await activeReferrer(db, userId);
  if (!affiliateId || affiliateId === userId) return;
  const amount = commissionXOF(paidXOF);
  const { error } = await db.from('affiliate_commissions').insert({ affiliate_user_id: affiliateId, referred_user_id: userId, reference: ref, item_id: item.id, base_xof: Math.round(paidXOF), commission_xof: amount });
  if (error) { if (error.code !== '23505') console.error('commission failed', error.code); return; }
  await db.from('user_notices').insert({ user_id: affiliateId, title: 'Nouvelle commission', message: `Un filleul vient d'acheter son premier pack : ${amount.toLocaleString('fr-FR')} FCFA ajoutés à vos gains d'affiliation.`, severity: 'info' });
}

/** Earned minus paid and pending withdrawals. */
export async function affiliateBalance(db: Db, affiliateId: string) {
  const [c, p] = await Promise.all([
    db.from('affiliate_commissions').select('commission_xof').eq('affiliate_user_id', affiliateId),
    db.from('affiliate_payouts').select('amount_xof, status').eq('affiliate_user_id', affiliateId),
  ]);
  if (c.error || p.error) throw new Error('Balance unavailable');
  const earned = (c.data ?? []).reduce((s, r) => s + r.commission_xof, 0);
  const paid = (p.data ?? []).filter(r => r.status === 'paid').reduce((s, r) => s + r.amount_xof, 0);
  const pending = (p.data ?? []).filter(r => r.status === 'requested').reduce((s, r) => s + r.amount_xof, 0);
  return { earned, paid, pending, available: earned - paid - pending };
}
