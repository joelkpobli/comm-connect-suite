// Founder (admin) server functions. Every handler verifies the admin role through the caller's own session first.
import { canRemind, CONFIRMATION_HELP_MARK, CONFIRMATION_PAGE } from './confirmation-reminder';
import { palabraLevel } from './founder-shared';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { MAINTENANCE_MODULES } from './founder-shared';
import { summarizePayments } from './payment-summary';

type Ctx = { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null }> }; userId: string };

async function admin(context: Ctx) {
  const { data } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!data) throw new Error('Forbidden');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

async function all<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data } = await fetchPage(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Cheap check the shell uses to show the Founder entry. */
export const amIFounder = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  return Boolean(data);
});

const day = (iso: string) => iso.slice(0, 10);

export const getFounderOverview = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = await admin(context);
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [credits, audio, users, provider, payments] = await Promise.all([
    all<{ user_id: string; amount: number; kind: string; reason: string; reference: string; created_at: string }>((a, b) => db.from('credit_transactions').select('user_id, amount, kind, reason, reference, created_at').range(a, b)),
    all<{ user_id: string; seconds: number; kind: string; reason: string; reference: string; created_at: string }>((a, b) => db.from('audio_time_transactions').select('user_id, seconds, kind, reason, reference, created_at').range(a, b)),
    db.auth.admin.listUsers({ perPage: 1000 }),
    db.from('provider_usage_events').select('provider, kind, status, cost_usd, error, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(1000),
    all<{ provider: string; session_id: string; user_id: string; item_id: string; status: string; paid_at: string | null; created_at: string }>((a,b) => db.from('payment_checkouts').select('provider, session_id, user_id, item_id, status, paid_at, created_at').range(a,b)),
  ]);
  const packs = summarizePayments(credits, audio, payments);
  const packCounts: Record<string, number> = {};
  for (const p of packs.values()) packCounts[p.label] = (packCounts[p.label] ?? 0) + 1;

  const days: Record<string, { day: string; points: number; audioMin: number; signups: number; packs: number }> = {};
  for (let i = 29; i >= 0; i--) { const d = day(new Date(Date.now() - i * 86400_000).toISOString()); days[d] = { day: d.slice(5), points: 0, audioMin: 0, signups: 0, packs: 0 }; }
  for (const r of credits) if (r.kind === 'usage' && days[day(r.created_at)]) days[day(r.created_at)]!.points += -r.amount;
  for (const r of audio) if (r.kind === 'usage' && days[day(r.created_at)]) days[day(r.created_at)]!.audioMin += Math.round(-r.seconds / 6) / 10;
  for (const p of packs.values()) if (days[day(p.at)]) days[day(p.at)]!.packs += 1;
  const list = users.data?.users ?? [];
  for (const u of list) if (days[day(u.created_at)]) days[day(u.created_at)]!.signups += 1;

  const ev = provider.data ?? [];
  const providers: Record<string, { calls: number; ok: number; billing: number; failed: number; costUsd: number; lastError: string | null; lastAt: string | null }> = {};
  for (const e of ev) {
    const p = (providers[e.provider] ??= { calls: 0, ok: 0, billing: 0, failed: 0, costUsd: 0, lastError: null, lastAt: e.created_at });
    p.calls++; p[e.status as 'ok' | 'billing' | 'failed']++; p.costUsd += Number(e.cost_usd);
    if (!p.lastError && e.status !== 'ok') p.lastError = e.error;
  }
  const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
  return {
    totals: {
      users: list.length, packsSold: packs.size,
      cameraLicenses: list.filter((u) => (u.app_metadata as Record<string, unknown>)?.['camera_license'] === true).length,
      pointsConsumed: -sum(credits.filter((r) => r.kind === 'usage'), (r) => r.amount),
      audioMinutesConsumed: Math.round(-sum(audio.filter((r) => r.kind === 'usage'), (r) => r.seconds) / 60),
    },
    packCounts: Object.entries(packCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    daily: Object.values(days),
    providers,
    recentErrors: ev.filter((e) => e.status !== 'ok').slice(0, 10),
    recentPayments: [...packs.entries()].sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 15).map(([ref, p]) => ({ ref, ...p, email: list.find(u => u.id === p.userId)?.email ?? p.userId })),
  };
});

export const listFounderUsers = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = await admin(context);
  const [users, credits, audio, profiles] = await Promise.all([
    db.auth.admin.listUsers({ perPage: 1000 }),
    all<{ user_id: string; amount: number }>((a, b) => db.from('credit_transactions').select('user_id, amount').range(a, b)),
    all<{ user_id: string; seconds: number }>((a, b) => db.from('audio_time_transactions').select('user_id, seconds').range(a, b)),
    all<{ id: string; display_name: string | null; ui_locale: string; whatsapp_number: string | null }>((a, b) => db.from('profiles').select('id, display_name, ui_locale, whatsapp_number').range(a, b)),
  ]);
  const bal = (rows: { user_id: string }[], f: (r: never) => number) => { const m: Record<string, number> = {}; for (const r of rows) m[r.user_id] = (m[r.user_id] ?? 0) + f(r as never); return m; };
  const p = bal(credits, (r: { amount: number }) => r.amount), a = bal(audio, (r: { seconds: number }) => r.seconds);
  return (users.data?.users ?? []).map((u) => ({
    id: u.id, email: u.email ?? '', createdAt: u.created_at, lastSignIn: u.last_sign_in_at ?? null,
    name: profiles.find(p => p.id === u.id)?.display_name ?? (typeof u.user_metadata['display_name'] === 'string' ? u.user_metadata['display_name'].trim().slice(0, 80) : typeof u.user_metadata['full_name'] === 'string' ? u.user_metadata['full_name'].trim().slice(0, 80) : ''),
    locale: (profiles.find(p => p.id === u.id)?.ui_locale ?? u.user_metadata['ui_locale']) === 'en' ? 'en' as const : 'fr' as const,
    confirmationHelp: Boolean(u.app_metadata[CONFIRMATION_HELP_MARK]),
    confirmed: Boolean(u.email_confirmed_at), suspended: Boolean((u as { banned_until?: string | null }).banned_until && new Date((u as { banned_until?: string }).banned_until!) > new Date()),
    cameraLicense: (u.app_metadata as Record<string, unknown>)?.['camera_license'] === true,
    whatsapp: profiles.find(p => p.id === u.id)?.whatsapp_number ?? null,
    points: p[u.id] ?? 0, audioSeconds: a[u.id] ?? 0,
  })).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
});

export const founderAdjustBalance = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), wallet: z.enum(['points', 'audio_minutes']), amount: z.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0), reason: z.string().trim().min(3).max(150) }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId && data.amount > 0 && data.wallet === 'audio_minutes') {
      return { ok: false as const, error: 'Vous ne pouvez pas vous attribuer des minutes audio.' };
    }
    const db = await admin(context);
    const ref = `founder:${context.userId}:${crypto.randomUUID()}`;
    const reason = `Ajustement fondateur — ${data.reason}`;
    const r = data.wallet === 'points' ? await db.rpc('post_credit_operation', { p_user_id: data.userId, p_amount: data.amount, p_kind: 'adjustment', p_reason: reason, p_reference: ref })
      : await db.rpc('post_audio_operation', { p_user_id: data.userId, p_seconds: data.amount * 60, p_kind: 'adjustment', p_reason: reason, p_reference: ref });
    if (r.error) return { ok: false as const, error: /insufficient/i.test(r.error.message) ? 'Solde insuffisant pour ce retrait.' : 'Opération refusée.' };
    return { ok: true as const };
  });

export const founderNotifyUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), title: z.string().trim().min(2).max(120), message: z.string().trim().min(2).max(1000), severity: z.enum(['info', 'warning', 'critical']) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { error } = await db.from('user_notices').insert({ user_id: data.userId, title: data.title, message: data.message, severity: data.severity });
    return error ? { ok: false as const, error: 'Envoi impossible.' } : { ok: true as const };
  });

export const founderSetSuspended = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), suspended: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) return { ok: false as const, error: 'Vous ne pouvez pas suspendre votre propre compte.' };
    const db = await admin(context);
    const { error } = await db.auth.admin.updateUserById(data.userId, { ban_duration: data.suspended ? '876000h' : 'none' });
    return error ? { ok: false as const, error: 'Opération refusée.' } : { ok: true as const };
  });

export const founderDeleteUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), confirmEmail: z.string().email() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) return { ok: false as const, error: 'Vous ne pouvez pas supprimer votre propre compte.' };
    const db = await admin(context);
    const u = await db.auth.admin.getUserById(data.userId);
    if (u.data.user?.email?.toLowerCase() !== data.confirmEmail.toLowerCase()) return { ok: false as const, error: "L'e-mail de confirmation ne correspond pas." };
    const { error } = await db.auth.admin.deleteUser(data.userId);
    if (error) { console.error('founderDeleteUser', error.message); return { ok: false as const, error: 'Suppression impossible : le compte a un historique de paiements. Suspendez-le plutôt.' }; }
    return { ok: true as const };
  });

export const founderSetMaintenance = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ module: z.enum(MAINTENANCE_MODULES), active: z.boolean(), message: z.string().trim().max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { error } = await db.from('maintenance_modules').update({ active: data.active, message: data.message, updated_at: new Date().toISOString() }).eq('module', data.module);
    return error ? { ok: false as const } : { ok: true as const };
  });

/** Live health of external providers. Replicate exposes no balance API, so only key validity and recent billing errors are reported. */
export const founderProviderHealth = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context);
  const check = async (name: string, configured: boolean, probe?: () => Promise<Response>) => {
    if (!configured) return { name, configured, status: 'missing' as const, httpStatus: null as number | null, ms: null as number | null, balanceUsd: null as number | null, minutesLeft: null as number | null };
    if (!probe) return { name, configured, status: 'configured' as const, httpStatus: null, ms: null, balanceUsd: null, minutesLeft: null };
    const t = Date.now();
    try { const r = await probe(); return { name, configured, status: r.ok ? 'ok' as const : r.status === 402 ? 'billing' as const : 'error' as const, httpStatus: r.status, ms: Date.now() - t, balanceUsd: null, minutesLeft: null }; }
    catch { return { name, configured, status: 'error' as const, httpStatus: null, ms: Date.now() - t, balanceUsd: null, minutesLeft: null }; }
  };
  const rep = process.env['REPLICATE_API_TOKEN'];
  return Promise.all([
    check('replicate', Boolean(rep), () => fetch('https://api.replicate.com/v1/account', { headers: { Authorization: `Bearer ${rep}` } })),
    palabraHealth(process.env['PALABRA_API_KEY']),
    check('sebpay', Boolean(process.env['SEBPAY_SECRET_KEY'])),
    check('vidu', Boolean(process.env['VIDU_API_KEY'])),
  ]);
});

/** Palabra exposes remaining translation minutes at GET /billing/balance. */
async function palabraHealth(key: string | undefined) {
  const base = { name: 'palabra', configured: Boolean(key), httpStatus: null as number | null, ms: null as number | null, balanceUsd: null as number | null, minutesLeft: null as number | null };
  if (!key) return { ...base, status: 'missing' as const };
  const t = Date.now();
  try {
    const r = await fetch('https://api.palabra.ai/billing/balance', { headers: { Authorization: `Bearer ${key}` } });
    const j = (await r.json().catch(() => null)) as { data?: { minutes_left?: string | number } } | null;
    const min = Number(j?.data?.minutes_left);
    if (!r.ok || !Number.isFinite(min)) return { ...base, status: 'error' as const, httpStatus: r.status, ms: Date.now() - t };
    return { ...base, status: palabraLevel(min), httpStatus: r.status, ms: Date.now() - t, minutesLeft: Math.round(min) };
  } catch { return { ...base, status: 'error' as const, ms: Date.now() - t }; }
}


/** Recipient and account status are re-read server-side; only an admin can trigger this. */
export const founderConfirmationAction = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), action: z.enum(['official', 'help']) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { data: account, error } = await db.auth.admin.getUserById(data.userId);
    const user = account.user;
    if (error || !user || !canRemind(user)) return { ok: false, error: 'Ce compte est confirmé, suspendu ou introuvable.' };
    try {
      if (data.action === 'official') {
        const { error: resendError } = await db.auth.resend({ type: 'signup', email: user.email!, options: { emailRedirectTo: CONFIRMATION_PAGE } });
        if (resendError) return { ok: false, error: resendError.status === 429 ? 'Limite d’envoi atteinte. Patientez avant de réessayer.' : 'Le renvoi n’a pas été accepté. Réessayez plus tard.' };
        return { ok: true };
      }
      const { data: profile, error: profileError } = await db.from('profiles').select('display_name, ui_locale').eq('id', user.id).maybeSingle();
      if (profileError) return { ok: false, error: 'Impossible de lire la langue du membre. Réessayez plus tard.' };
      const rawName = profile?.display_name ?? user.user_metadata['display_name'] ?? user.user_metadata['full_name'];
      const name = typeof rawName === 'string' ? rawName.trim().slice(0, 80) : '';
      const locale = (profile?.ui_locale ?? user.user_metadata['ui_locale']) === 'en' ? 'en' : 'fr';
      const { deliverConfirmationHelp } = await import('../email-templates/confirmation-delivery.server');
      const { sendTemplateEmail } = await import('../email-templates/send-email');
      return await deliverConfirmationHelp(user, name, locale, {
        send: sendTemplateEmail,
        mark: async outcome => {
          const { error: markError } = await db.auth.admin.updateUserById(user.id, { app_metadata: { [CONFIRMATION_HELP_MARK]: outcome } });
          if (markError) throw new Error('Cannot record reminder');
        },
      });
    } catch {
      return { ok: false, error: 'Envoi non confirmé. Consultez le suivi des e-mails avant de réessayer.' };
    }
  });

/** Founder-only recheck. Uses the very same verified, reference-idempotent delivery as the webhook. */
export const founderRecheckPayment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ sessionId: z.string().trim().regex(/^[A-Za-z0-9_-]{4,120}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    await admin(context);
    try { const { fulfillSebpaySession } = await import('./sebpay.server'); const r = await fulfillSebpaySession(data.sessionId); return { status: r.status }; }
    catch { return { status: 'failed' as const }; }
  });

export const listFounderPayments = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const { data, error } = await db.from('payment_checkouts').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw new Error('Payment journal unavailable');
    return { rows: data ?? [], webhookConfigured: Boolean(process.env['SEBPAY_WEBHOOK_SECRET']) };
  });

/** Camera reminders: one row per person, with what was already sent and the only step allowed now. */
export const listCameraRecoveryDrafts = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const { recoveryCandidates, canPrepareRecovery, nextRecoveryStep, isPublishedHost, RECOVERY_CAMPAIGN } = await import('./camera-recovery');
    const [{ data: checkouts, error }, { data: sends, error: sendsError }, { data: optOuts, error: optOutError }] = await Promise.all([
      db.from('payment_checkouts').select('user_id, status, created_at').eq('item_id', 'camera-license').order('created_at', { ascending: false }).limit(1000),
      db.from('marketing_email_sends').select('user_id, step, status, created_at').eq('campaign', RECOVERY_CAMPAIGN).limit(1000),
      db.from('marketing_unsubscribes').select('user_id').limit(1000),
    ]);
    if (error || (checkouts?.length ?? 0) >= 1000) throw new Error('Complete camera history unavailable');
    // An incomplete ledger could repeat a message: refuse rather than guess.
    if (sendsError || optOutError || (sends?.length ?? 0) >= 1000 || (optOuts?.length ?? 0) >= 1000) throw new Error('Send history unavailable');
    const candidates = recoveryCandidates(checkouts ?? []);
    // Bound the preparation work per request; never silently omit older recipients.
    if (candidates.length > 100) throw new Error('Camera preparation requires pagination');
    const rows: { userId: string; email: string; name: string; whatsapp: string | null; locale: 'fr' | 'en'; abandonedAt: string; sent: { step: string; status: string; at: string }[]; unsubscribed: boolean; next: '1h' | '24h' | '72h' | null }[] = [];
    const now = Date.now();
    for (const candidate of candidates) {
      const [{ data: account, error: accountError }, { data: profile, error: profileError }] = await Promise.all([
        db.auth.admin.getUserById(candidate.userId),
        db.from('profiles').select('display_name, ui_locale, whatsapp_number').eq('id', candidate.userId).maybeSingle(),
      ]);
      if (accountError || profileError || !account.user) throw new Error('Camera account unavailable');
      if (!canPrepareRecovery(account.user, now)) continue;
      const sent = (sends ?? []).filter(s => s.user_id === candidate.userId).map(s => ({ step: s.step, status: s.status, at: s.created_at }));
      const unsubscribed = (optOuts ?? []).some(o => o.user_id === candidate.userId);
      rows.push({ ...candidate, email: account.user.email!, name: profile?.display_name ?? '', whatsapp: profile?.whatsapp_number ?? null, locale: (profile?.ui_locale ?? account.user.user_metadata['ui_locale']) === 'en' ? 'en' : 'fr', sent, unsubscribed, next: unsubscribed ? null : nextRecoveryStep(candidate.abandonedAt, sent, now) });
    }
    const { getRequest } = await import('@tanstack/react-start/server');
    return { rows: rows.sort((a, b) => b.abandonedAt.localeCompare(a.abandonedAt)), canSend: isPublishedHost(new URL(getRequest().url).hostname) };
  });

async function recoveryRecipient(db: Awaited<ReturnType<typeof admin>>, userId: string) {
  const [{ data: account, error }, { data: profile, error: profileError }] = await Promise.all([
    db.auth.admin.getUserById(userId), db.from('profiles').select('display_name, ui_locale').eq('id', userId).maybeSingle(),
  ]);
  if (error || profileError || !account.user) throw new Error('Camera account unavailable');
  const locale: 'fr' | 'en' = (profile?.ui_locale ?? account.user.user_metadata['ui_locale']) === 'en' ? 'en' : 'fr';
  return { user: account.user, locale, name: profile?.display_name ?? '' };
}

const recoveryStep = z.enum(['1h', '24h', '72h']);

export const previewCameraRecovery = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), step: recoveryStep }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { user, locale, name } = await recoveryRecipient(db, data.userId);
    const { canPrepareRecovery } = await import('./camera-recovery');
    if (!canPrepareRecovery(user, Date.now())) throw new Error('Account is not eligible for preparation');
    const { renderRecovery } = await import('./camera-recovery.server');
    const { subject, html } = await renderRecovery(data.step, { locale, name });
    return { subject, html };
  });

/** Sends the founder a copy of a reminder, so it can be checked on a real phone first. */
export const sendCameraRecoveryTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ step: recoveryStep }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { user, locale, name } = await recoveryRecipient(db, context.userId);
    if (!user.email) return { ok: false as const, detail: 'Votre compte n’a pas d’adresse e-mail.' };
    const { renderRecovery, sendViaResend } = await import('./camera-recovery.server');
    const { unsubscribeUrl } = await import('./marketing-unsubscribe.server');
    const unsubscribe = await unsubscribeUrl(user.id);
    const mail = await renderRecovery(data.step, { locale, name, unsubscribeUrl: unsubscribe });
    const outcome = await sendViaResend({ ...mail, subject: `[Test] ${mail.subject}`, to: user.email, unsubscribe }, `camera-recovery-test:${user.id}:${Date.now()}`);
    if (outcome.kind === 'sent') return { ok: true as const, email: user.email };
    return { ok: false as const, detail: outcome.kind === 'refused' ? outcome.detail : 'Envoi non confirmé par Resend.' };
  });

/** One reminder to one person, after a fresh check that they have neither paid nor opted out. */
export const sendCameraRecovery = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), step: recoveryStep, consent: z.literal(true) }).parse(d))
  .handler(async ({ data, context }): Promise<{ result: 'sent' | 'duplicate' | 'refused' | 'unknown' | 'preview' | 'unverified' | 'skipped' | 'invalid'; status?: number; detail?: string }> => {
    const db = await admin(context);
    const { recoveryCandidates, canPrepareRecovery, nextRecoveryStep, isPublishedHost, RECOVERY_CAMPAIGN } = await import('./camera-recovery');
    const { getRequest } = await import('@tanstack/react-start/server');
    if (!isPublishedHost(new URL(getRequest().url).hostname)) return { result: 'preview' };
    const history = () => db.from('payment_checkouts').select('user_id, status, created_at, session_id, provider').eq('user_id', data.userId).eq('item_id', 'camera-license').limit(100);
    const before = await history();
    if (before.error) return { result: 'unverified' };
    // A payment whose confirmation never reached us must be delivered, not chased.
    const open = (before.data ?? []).filter(r => r.status === 'open' && r.provider === 'sebpay');
    if (open.length) {
      try {
        const { fulfillSebpaySession } = await import('./sebpay.server');
        for (const row of open) if ((await fulfillSebpaySession(row.session_id, data.userId)).status === 'failed') return { result: 'unverified' };
      } catch { return { result: 'unverified' }; }
    }
    const [after, sends, optOut] = await Promise.all([
      history(),
      db.from('marketing_email_sends').select('step, created_at').eq('campaign', RECOVERY_CAMPAIGN).eq('user_id', data.userId),
      db.from('marketing_unsubscribes').select('user_id').eq('user_id', data.userId).maybeSingle(),
    ]);
    if (after.error || sends.error || optOut.error) return { result: 'unverified' };
    const candidate = recoveryCandidates(after.data ?? [])[0];
    const { user, locale, name } = await recoveryRecipient(db, data.userId);
    const now = Date.now();
    if (!candidate || optOut.data || !canPrepareRecovery(user, now)) return { result: 'skipped' };
    if (nextRecoveryStep(candidate.abandonedAt, (sends.data ?? []).map(s => ({ step: s.step, at: s.created_at })), now) !== data.step) return { result: 'skipped' };
    const { isSendableAddress, isRecipientRefusal } = await import('./marketing-address');
    if (!isSendableAddress(user.email!)) return { result: 'invalid' };
    const { renderRecovery, sendViaResend, deliverRecovery } = await import('./camera-recovery.server');
    const { unsubscribeUrl } = await import('./marketing-unsubscribe.server');
    const unsubscribe = await unsubscribeUrl(user.id);
    const mail = await renderRecovery(data.step, { locale, name, unsubscribeUrl: unsubscribe });
    const key = { user_id: user.id, campaign: RECOVERY_CAMPAIGN, step: data.step };
    const outcome = await deliverRecovery({
      reserve: async () => {
        const { error } = await db.from('marketing_email_sends').insert(key);
        if (error && error.code !== '23505') throw new Error('Cannot record the send');
        return !error;
      },
      confirm: async providerId => { await db.from('marketing_email_sends').update({ status: 'sent', provider_id: providerId, updated_at: new Date().toISOString() }).match(key); },
      release: async () => { await db.from('marketing_email_sends').delete().match(key); },
    }, () => sendViaResend({ ...mail, to: user.email!, unsubscribe }, `${RECOVERY_CAMPAIGN}:${user.id}:${data.step}`));
    if (outcome.kind !== 'refused') return { result: outcome.kind };
    return isRecipientRefusal(outcome.status, outcome.detail) ? { result: 'invalid' } : { result: 'refused', status: outcome.status, detail: outcome.detail };
  });

/** Bounded pages of registered members; never silently truncate a campaign. */
export const listYearEndRecipients = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ page: z.number().int().min(1).max(10000) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { YEAR_END_CAMPAIGN, YEAR_END_STEP, canReceiveYearEnd, yearEndActive } = await import('./year-end-offer');
    const accounts = await db.auth.admin.listUsers({ page: data.page, perPage: 100 });
    if (accounts.error) throw new Error('Complete member list unavailable');
    const users = accounts.data.users, ids = users.map(u => u.id);
    const { getRequest } = await import('@tanstack/react-start/server');
    const { isPublishedHost } = await import('./camera-recovery');
    const canSend = isPublishedHost(new URL(getRequest().url).hostname) && yearEndActive(Date.now());
    if (!ids.length) return { rows: [], hasNext: false, canSend };
    const [sends, optOuts] = await Promise.all([
      db.from('marketing_email_sends').select('user_id').eq('campaign', YEAR_END_CAMPAIGN).eq('step', YEAR_END_STEP).in('user_id', ids).limit(101),
      db.from('marketing_unsubscribes').select('user_id').in('user_id', ids).limit(101),
    ]);
    if (sends.error || optOuts.error) throw new Error('Marketing history unavailable');
    const now = Date.now();
    return { rows: users.filter(u => canReceiveYearEnd(u, (optOuts.data ?? []).some(o => o.user_id === u.id), (sends.data ?? []).some(s => s.user_id === u.id), now)).map(u => ({ userId: u.id, email: u.email! })), hasNext: users.length === 100, canSend };
  });

export const previewYearEndOffer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ locale: z.enum(['fr', 'en']) }).parse(d))
  .handler(async ({ data, context }) => {
    await admin(context);
    const { renderYearEnd } = await import('./year-end-offer.server');
    return renderYearEnd({ locale: data.locale, name: '' });
  });

export const sendYearEndTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ locale: z.enum(['fr', 'en']) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { user, name } = await recoveryRecipient(db, context.userId);
    if (!user.email) throw new Error('Your account has no email');
    const { renderYearEnd } = await import('./year-end-offer.server');
    const { sendViaResend } = await import('./camera-recovery.server');
    const { unsubscribeUrl } = await import('./marketing-unsubscribe.server');
    const unsubscribe = await unsubscribeUrl(user.id);
    const mail = await renderYearEnd({ locale: data.locale, name, unsubscribeUrl: unsubscribe });
    const outcome = await sendViaResend({ ...mail, subject: `[Test] ${mail.subject}`, to: user.email, unsubscribe }, `year-end-test:${user.id}:${Date.now()}`);
    return { ok: outcome.kind === 'sent', detail: outcome.kind === 'sent' ? `Test envoyé à ${user.email}.` : 'Test non confirmé par Resend. Vérifiez le suivi avant de réessayer.' };
  });

/** Sends this offer once, with a fresh eligibility check; never grants the manual bonus. */
export const sendYearEndOffer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ userId: z.string().uuid(), consent: z.literal(true) }).parse(d))
  .handler(async ({ data, context }): Promise<{ result: 'sent' | 'duplicate' | 'refused' | 'unknown' | 'preview' | 'skipped' | 'invalid'; status?: number }> => {
    const db = await admin(context);
    const { YEAR_END_CAMPAIGN, YEAR_END_STEP, canReceiveYearEnd } = await import('./year-end-offer');
    const { getRequest } = await import('@tanstack/react-start/server');
    const { isPublishedHost } = await import('./camera-recovery');
    if (!isPublishedHost(new URL(getRequest().url).hostname)) return { result: 'preview' };
    const { user, locale, name } = await recoveryRecipient(db, data.userId);
    const [send, optOut] = await Promise.all([
      db.from('marketing_email_sends').select('user_id').eq('campaign', YEAR_END_CAMPAIGN).eq('step', YEAR_END_STEP).eq('user_id', user.id).maybeSingle(),
      db.from('marketing_unsubscribes').select('user_id').eq('user_id', user.id).maybeSingle(),
    ]);
    if (send.error || optOut.error) throw new Error('Cannot verify marketing history');
    if (!canReceiveYearEnd(user, Boolean(optOut.data), Boolean(send.data), Date.now())) return { result: 'skipped' };
    const { isSendableAddress, isRecipientRefusal } = await import('./marketing-address');
    if (!isSendableAddress(user.email!)) return { result: 'invalid' };
    const { renderYearEnd } = await import('./year-end-offer.server');
    const { sendViaResend, deliverRecovery } = await import('./camera-recovery.server');
    const { unsubscribeUrl } = await import('./marketing-unsubscribe.server');
    const unsubscribe = await unsubscribeUrl(user.id);
    const mail = await renderYearEnd({ locale, name, unsubscribeUrl: unsubscribe });
    const key = { user_id: user.id, campaign: YEAR_END_CAMPAIGN, step: YEAR_END_STEP };
    const outcome = await deliverRecovery({
      reserve: async () => { const { error } = await db.from('marketing_email_sends').insert(key); if (error && error.code !== '23505') throw new Error('Cannot reserve send'); return !error; },
      confirm: async providerId => { const { error } = await db.from('marketing_email_sends').update({ status: 'sent', provider_id: providerId, updated_at: new Date().toISOString() }).match(key); if (error) throw new Error('Send confirmation could not be recorded; do not resend'); },
      release: async () => { const { error } = await db.from('marketing_email_sends').delete().match(key); if (error) throw new Error('Cannot release refused send'); },
    }, () => sendViaResend({ ...mail, to: user.email!, unsubscribe }, `${YEAR_END_CAMPAIGN}:${user.id}:${YEAR_END_STEP}`));
    if (outcome.kind !== 'refused') return { result: outcome.kind };
    return isRecipientRefusal(outcome.status, outcome.detail) ? { result: 'invalid' } : { result: 'refused', status: outcome.status };
  });
