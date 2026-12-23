// Affiliate programme server functions. Members read their own file through their session;
// every write re-checks the caller, and founder actions verify the admin role first.
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { MIN_PAYOUT_XOF, PAYOUT_METHODS, normalizeCode, parsePayout, randomCode, type PayoutDetails } from './affiliate';

// The withdrawal details depend on the method (Mobile Money number, USDT wallet, Wise account); an
// application without the details its method needs is refused here, whatever the form sent.
const application = z.object({
  fullName: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(60),
  whatsapp: z.string().trim().regex(/^\+?[0-9 ]{8,20}$/),
  payoutMethod: z.enum(PAYOUT_METHODS),
  payout: z.record(z.string(), z.string().max(200)),
  channels: z.string().trim().min(10).max(1000),
  strategy: z.string().trim().min(10).max(1000),
}).transform((d, ctx) => {
  const payout = parsePayout(d.payoutMethod, d.payout);
  if (!payout) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'payout' }); return z.NEVER; }
  return { ...d, payout };
});

/** Stored details as plain strings; a file sent before the detailed form has none. */
const storedDetails = (json: unknown): PayoutDetails => json && typeof json === 'object' && !Array.isArray(json)
  ? Object.fromEntries(Object.entries(json as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string')) : {};

/** The caller's affiliate file, figures and withdrawals. The code is revealed only once approved. */
export const getMyAffiliate = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: file } = await context.supabase.from('affiliates').select('*').eq('user_id', context.userId).maybeSingle();
  if (!file) return { status: 'none' as const };
  const form = { fullName: file.full_name, country: file.country, whatsapp: file.whatsapp, payoutMethod: file.payout_method, payoutAccount: file.payout_account, payout: storedDetails(file.payout_details), channels: file.channels, strategy: file.strategy };
  if (file.status !== 'approved') return { status: file.status as 'pending' | 'rejected', note: file.review_note, form };
  const [referrals, commissions, payouts] = await Promise.all([
    context.supabase.from('referrals').select('referred_user_id', { count: 'exact', head: true }).eq('affiliate_user_id', context.userId),
    context.supabase.from('affiliate_commissions').select('id, item_id, commission_xof, created_at').eq('affiliate_user_id', context.userId).order('created_at', { ascending: false }).limit(200),
    context.supabase.from('affiliate_payouts').select('id, amount_xof, status, method, note, created_at, settled_at').eq('affiliate_user_id', context.userId).order('created_at', { ascending: false }).limit(100),
  ]);
  const earned = (commissions.data ?? []).reduce((s, r) => s + r.commission_xof, 0);
  const paid = (payouts.data ?? []).filter(r => r.status === 'paid').reduce((s, r) => s + r.amount_xof, 0);
  const pending = (payouts.data ?? []).filter(r => r.status === 'requested').reduce((s, r) => s + r.amount_xof, 0);
  return {
    status: 'approved' as const, code: file.code, form,
    stats: { referrals: referrals.count ?? 0, buyers: commissions.data?.length ?? 0, earned, paid, pending, available: earned - paid - pending },
    commissions: commissions.data ?? [], payouts: payouts.data ?? [],
  };
});

/** Sends or corrects an application. An approved file is never reopened from here, so its withdrawal details stay locked: only the team changes them. */
export const applyAffiliate = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => application.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const row = { full_name: data.fullName, country: data.country, whatsapp: data.whatsapp, payout_method: data.payoutMethod, payout_account: data.payout.summary, payout_details: data.payout.details, channels: data.channels, strategy: data.strategy };
    const { data: existing } = await db.from('affiliates').select('status').eq('user_id', context.userId).maybeSingle();
    if (existing?.status === 'approved') return { ok: false as const, error: 'approved' as const };
    if (existing) {
      const { error } = await db.from('affiliates').update({ ...row, status: 'pending', review_note: null, reviewed_at: null }).eq('user_id', context.userId).neq('status', 'approved');
      return error ? { ok: false as const, error: 'failed' as const } : { ok: true as const };
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const { error } = await db.from('affiliates').insert({ ...row, user_id: context.userId, code: randomCode() });
      if (!error) return { ok: true as const };
      // A taken code is retried with a new one; the same person applying twice is already on file.
      if (error.code !== '23505' || /affiliates_pkey/.test(error.message)) break;
    }
    return { ok: false as const, error: 'failed' as const };
  });

/** Attaches a new account to the partner whose link or code brought it. First attachment wins. */
export const claimReferral = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ code: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const code = normalizeCode(data.code);
    if (!code) return { ok: false as const, reason: 'invalid' as const };
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const { hasBoughtPack } = await import('./affiliate.server');
    const { data: existing } = await db.from('referrals').select('affiliate_user_id').eq('referred_user_id', context.userId).maybeSingle();
    if (existing) return { ok: false as const, reason: 'already' as const };
    const { data: affiliate } = await db.from('affiliates').select('user_id, status').eq('code', code).maybeSingle();
    if (!affiliate || affiliate.status !== 'approved') return { ok: false as const, reason: 'invalid' as const };
    if (affiliate.user_id === context.userId) return { ok: false as const, reason: 'self' as const };
    if (await hasBoughtPack(db, context.userId)) return { ok: false as const, reason: 'not_new' as const };
    const { error } = await db.from('referrals').insert({ referred_user_id: context.userId, affiliate_user_id: affiliate.user_id });
    if (error) return { ok: false as const, reason: error.code === '23505' ? 'already' as const : 'failed' as const };
    return { ok: true as const };
  });

/** Whether the caller's next pack gets the referral reduction, and whether a code can still be entered. */
export const getMyReferral = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { activeReferrer, hasBoughtPack } = await import('./affiliate.server');
  try {
    const { data: referral } = await db.from('referrals').select('affiliate_user_id').eq('referred_user_id', context.userId).maybeSingle();
    if (referral) return { discount: (await activeReferrer(db, context.userId)) !== null, canEnterCode: false };
    return { discount: false, canEnterCode: !(await hasBoughtPack(db, context.userId)) };
  } catch { return { discount: false, canEnterCode: false }; }
});

/** Asks for the whole available balance. One open request at a time; the amount is computed here. */
export const requestPayout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { affiliateBalance } = await import('./affiliate.server');
  const { data: file } = await db.from('affiliates').select('status, payout_method, payout_account').eq('user_id', context.userId).maybeSingle();
  if (file?.status !== 'approved') return { ok: false as const, error: 'forbidden' as const };
  const balance = await affiliateBalance(db, context.userId);
  if (balance.pending > 0) return { ok: false as const, error: 'open' as const };
  if (balance.available < MIN_PAYOUT_XOF) return { ok: false as const, error: 'minimum' as const };
  const { error } = await db.from('affiliate_payouts').insert({ affiliate_user_id: context.userId, amount_xof: balance.available, method: file.payout_method, account: file.payout_account });
  if (error) return { ok: false as const, error: error.code === '23505' ? 'open' as const : 'failed' as const };
  return { ok: true as const, amount: balance.available };
});

type Ctx = { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null }> }; userId: string };
async function admin(context: Ctx) {
  const { data } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!data) throw new Error('Forbidden');
  return (await import('@/integrations/supabase/client.server')).supabaseAdmin;
}

/** Founder view: every application with its figures, and every withdrawal. */
export const founderListAffiliates = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = await admin(context);
  const [files, referrals, commissions, payouts, users] = await Promise.all([
    db.from('affiliates').select('*').order('created_at', { ascending: false }).limit(1000),
    db.from('referrals').select('affiliate_user_id').limit(10000),
    db.from('affiliate_commissions').select('affiliate_user_id, commission_xof').limit(10000),
    db.from('affiliate_payouts').select('*').order('created_at', { ascending: false }).limit(1000),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const email = new Map((users.data?.users ?? []).map(u => [u.id, u.email ?? '']));
  const count = (rows: { affiliate_user_id: string }[] | null, id: string) => (rows ?? []).filter(r => r.affiliate_user_id === id).length;
  const affiliates = (files.data ?? []).map(f => {
    const mine = (payouts.data ?? []).filter(p => p.affiliate_user_id === f.user_id);
    const earned = (commissions.data ?? []).filter(c => c.affiliate_user_id === f.user_id).reduce((s, c) => s + c.commission_xof, 0);
    const paid = mine.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount_xof, 0);
    const pending = mine.filter(p => p.status === 'requested').reduce((s, p) => s + p.amount_xof, 0);
    return {
      userId: f.user_id, email: email.get(f.user_id) ?? '', code: f.code, status: f.status as 'pending' | 'approved' | 'rejected', fullName: f.full_name, country: f.country, whatsapp: f.whatsapp,
      payoutMethod: f.payout_method, payoutAccount: f.payout_account, channels: f.channels, strategy: f.strategy, note: f.review_note, createdAt: f.created_at,
      referrals: count(referrals.data, f.user_id), buyers: count(commissions.data, f.user_id), earned, paid, pending, available: earned - paid - pending,
    };
  });
  const name = new Map(affiliates.map(a => [a.userId, a.fullName]));
  return {
    affiliates,
    payouts: (payouts.data ?? []).map(p => ({ id: p.id, userId: p.affiliate_user_id, name: name.get(p.affiliate_user_id) ?? '', email: email.get(p.affiliate_user_id) ?? '', amount: p.amount_xof, status: p.status as 'requested' | 'paid' | 'rejected', method: p.method, account: p.account, note: p.note, createdAt: p.created_at, settledAt: p.settled_at })),
  };
});

export const founderReviewAffiliate = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), decision: z.enum(['approved', 'rejected']), note: z.string().trim().max(500).default('') }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { data: updated, error } = await db.from('affiliates').update({ status: data.decision, review_note: data.note || null, reviewed_at: new Date().toISOString() }).eq('user_id', data.userId).select('code').maybeSingle();
    if (error || !updated) return { ok: false as const };
    const approved = data.decision === 'approved';
    await db.from('user_notices').insert({ user_id: data.userId, severity: 'info',
      title: approved ? 'Votre dossier d’affiliation est validé' : 'Votre dossier d’affiliation n’a pas été retenu',
      message: approved ? `Votre lien et votre code promo ${updated.code} sont disponibles dans votre tableau de bord, rubrique Espace affilié.` : `${data.note ? `${data.note} ` : ''}Vous pouvez corriger votre dossier dans votre tableau de bord, rubrique Espace affilié, ou nous écrire sur WhatsApp.` });
    return { ok: true as const };
  });

/** Marks a withdrawal as paid (after the founder sent the money) or refuses it, which frees the balance. */
export const founderSettlePayout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid(), decision: z.enum(['paid', 'rejected']), note: z.string().trim().max(300).default('') }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { data: row, error } = await db.from('affiliate_payouts').update({ status: data.decision, note: data.note || null, settled_at: new Date().toISOString() }).eq('id', data.id).eq('status', 'requested').select('affiliate_user_id, amount_xof').maybeSingle();
    if (error || !row) return { ok: false as const };
    const amount = `${row.amount_xof.toLocaleString('fr-FR')} FCFA`;
    await db.from('user_notices').insert({ user_id: row.affiliate_user_id, severity: 'info',
      title: data.decision === 'paid' ? 'Retrait d’affiliation payé' : 'Retrait d’affiliation refusé',
      message: data.decision === 'paid' ? `Votre retrait de ${amount} a été envoyé.${data.note ? ` ${data.note}` : ''}` : `Votre demande de ${amount} n’a pas été acceptée ; le montant reste dans votre solde.${data.note ? ` ${data.note}` : ''}` });
    return { ok: true as const };
  });
