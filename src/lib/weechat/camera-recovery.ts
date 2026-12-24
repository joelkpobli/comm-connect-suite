/** Pure preparation rules. This module never sends email or changes marketing consent. */
export const RECOVERY_STEPS = ['1h', '24h', '72h'] as const;
export type RecoveryStep = typeof RECOVERY_STEPS[number];
export type RecoveryCheckout = { user_id: string; status: string; created_at: string };
export type RecoveryAccount = { email?: string; email_confirmed_at?: string; banned_until?: string; app_metadata: Record<string, unknown> };

export function recoveryCandidates(rows: RecoveryCheckout[]) {
  const paid = new Set(rows.filter(r => r.status === 'paid').map(r => r.user_id));
  const first = new Map<string, string>();
  for (const r of rows) {
    if (paid.has(r.user_id) || !['open', 'cancelled', 'failed'].includes(r.status) || !Number.isFinite(Date.parse(r.created_at))) continue;
    const previous = first.get(r.user_id);
    if (!previous || Date.parse(r.created_at) < Date.parse(previous)) first.set(r.user_id, r.created_at);
  }
  return [...first].map(([userId, abandonedAt]) => ({ userId, abandonedAt }));
}

export function canPrepareRecovery(user: RecoveryAccount, now: number) {
  return Boolean(user.email && user.email_confirmed_at && user.app_metadata['camera_license'] !== true &&
    (!user.banned_until || Date.parse(user.banned_until) <= now));
}

export function dueRecoverySteps(abandonedAt: string, now: number): RecoveryStep[] {
  const elapsed = now - Date.parse(abandonedAt);
  return RECOVERY_STEPS.filter(step => elapsed >= ({ '1h': 1, '24h': 24, '72h': 72 }[step]) * 3600_000);
}

export const RECOVERY_CAMPAIGN = 'camera-recovery';
/** Sender on the domain verified in the owner's Resend account for promotional mail. */
export const RECOVERY_FROM = 'Weechat <bonjour@mail.weechat.online>';
// Minimum delay after the previous reminder, so a late first send never piles the three messages up.
const GAP_HOURS: Record<RecoveryStep, number> = { '1h': 0, '24h': 23, '72h': 48 };

/** The one reminder this person may receive now, or null. Sent steps are never repeated. */
export function nextRecoveryStep(abandonedAt: string, sent: { step: string; at: string }[], now: number): RecoveryStep | null {
  const step = RECOVERY_STEPS.find(candidate => !sent.some(s => s.step === candidate));
  if (!step || !dueRecoverySteps(abandonedAt, now).includes(step)) return null;
  const last = sent.reduce((latest, s) => Math.max(latest, Date.parse(s.at)), 0);
  return last && now - last < GAP_HOURS[step] * 3600_000 ? null : step;
}

/** The unsubscribe page only exists on the published site, so real reminders leave from there only. */
export function isPublishedHost(host: string) {
  return ['www.weechat.online', 'weechat.online', 'mail.weechat.online', 'comm-connect-suite.lovable.app'].includes(host.toLowerCase());
}
