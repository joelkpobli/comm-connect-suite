// SebPay hosted checkout (server only) for Mobile Money across Africa. The amount comes
// from the server catalogue; fulfillment always re-reads the session from SebPay and
// checks status, owner, item, amount and currency before crediting with sebpay:<session id>.
import { findItem } from './catalog';
import { grantItem } from './fulfillment.server';
import { REFERRAL_PROMO, discountedXOF, earnsCommission } from './affiliate';
import { logCheckout } from './payment-log.server';

function config() {
  const pub = process.env['SEBPAY_PUBLIC_KEY'], secret = process.env['SEBPAY_SECRET_KEY'];
  if (!pub || !secret) throw new Error('SebPay not configured');
  // pk_test_ keys belong to the separate sandbox server.
  const api = pub.startsWith('pk_test_') ? 'https://api.sandbox.sebpay.bj/api/v1' : 'https://newapi.sebpay.bj/api/v1';
  return { api, secret, headers: { 'X-Public-Key': pub, 'X-Secret-Key': secret, 'Content-Type': 'application/json', Accept: 'application/json' } };
}

type Session = {
  id?: string; status?: string; transaction_status?: string; checkout_url?: string;
  amount?: number | string; currency?: string; metadata?: { user_id?: string; item_id?: string; promo?: string } | null;
};
const unwrap = (json: unknown): Session | null => {
  if (!json || typeof json !== 'object') return null;
  const o = json as { data?: unknown };
  return (o.data && typeof o.data === 'object' ? o.data : json) as Session;
};

export async function createSebpayCheckout(itemId: string, userId: string, origin: string) {
  const item = findItem(itemId); if (!item || !(item.amountXOF > 0)) throw new Error('Unknown item');
  const { api, headers } = config();
  // A referred account pays 5 % less on its first pack; the session records it so fulfillment expects that amount.
  let promo = false;
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { referralDiscountApplies } = await import('./affiliate.server');
    promo = await referralDiscountApplies(supabaseAdmin, userId, item.id);
  } catch { promo = false; }
  const amount = promo ? discountedXOF(item.amountXOF) : item.amountXOF;
  const res = await fetch(`${api}/checkout/sessions`, { method: 'POST', headers, body: JSON.stringify({
    amount,
    currency: 'XOF',
    description: `Weechat — ${item.label}`.slice(0, 255),
    // SebPay completes this address with checkout_session_id, so it carries no parameter of its own.
    redirect_url: `${origin}/paiement-retour`,
    cancel_url: `${origin}/credits`,
    callback_url: `${origin}/api/public/sebpay-webhook`,
    metadata: { user_id: userId, item_id: item.id, ...(promo ? { promo: REFERRAL_PROMO } : {}) },
  }) });
  const json = await res.json().catch(() => null) as { errors?: { code?: unknown } } | null;
  const session = unwrap(json);
  if (!res.ok || !session?.checkout_url || !session.id) {
    // Only the stable provider error code is logged, never keys, bodies or customer data.
    const code = typeof json?.errors?.code === 'string' && /^[A-Z_]{3,40}$/.test(json.errors.code) ? json.errors.code : 'provider_rejected';
    console.error('SebPay checkout failed', res.status, code);
    throw new Error('Checkout unavailable');
  }
  await logCheckout({ provider: 'sebpay', sessionId: session.id, userId, itemId: item.id, amountXOF: amount, status: 'open' });
  return { url: session.checkout_url, sessionId: session.id };
}

export type FulfillResult = { status: 'completed' | 'pending' | 'cancelled' | 'failed'; itemId?: string | undefined; userId?: string | undefined };

export async function fulfillSebpaySession(sessionId: string, expectedUserId?: string): Promise<FulfillResult> {
  if (!/^[A-Za-z0-9_-]{4,120}$/.test(sessionId)) return { status: 'failed' };
  const { api, headers } = config();
  const res = await fetch(`${api}/checkout/sessions/${encodeURIComponent(sessionId)}`, { headers });
  const s = unwrap(await res.json().catch(() => null));
  if (!res.ok || !s || s.id !== sessionId) return { status: 'failed' };
  const userId = s.metadata?.user_id, itemId = s.metadata?.item_id;
  // A caller may only learn about their own sessions.
  if (expectedUserId !== undefined && expectedUserId !== userId) return { status: 'failed' };
  const item = itemId ? findItem(itemId) : undefined;
  const entry = (status: 'paid' | 'cancelled' | 'failed') => item && userId ? logCheckout({ provider: 'sebpay', sessionId, userId, itemId: item.id, amountXOF: Number(s.amount) || 0, status }) : undefined;
  if (s.transaction_status !== 'approved') {
    const dropped = s.status === 'expired' || s.transaction_status === 'rejected';
    if (dropped) await entry('cancelled');
    return { status: dropped ? 'cancelled' : 'pending', itemId, userId };
  }
  // The session metadata is written by this server only, so the promo mark is trusted.
  const expected = item && s.metadata?.promo === REFERRAL_PROMO && earnsCommission(item.id) ? discountedXOF(item.amountXOF) : item?.amountXOF;
  // The amount of a session is set by this server, so a former price is a checkout opened before the change.
  const paid = Number(s.amount);
  const priced = paid === expected || (item?.formerAmountsXOF?.includes(paid) ?? false);
  if (!item || !userId || !priced || (s.currency ?? 'XOF') !== 'XOF') { console.error('SebPay mismatch'); await entry('failed'); return { status: 'failed' }; }
  // The sebpay:<session id> reference makes the credit idempotent: the return page, the webhook and a recheck can all land here.
  await grantItem(item, userId, `sebpay:${sessionId}`, 'SebPay', paid);
  await entry('paid');
  return { status: 'completed', itemId: item.id, userId };
}

/** Rechecks the caller's recent unfinished Mobile Money payments, for a buyer who never came back to the return page. */
export async function recheckOpenCheckouts(userId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const since = new Date(Date.now() - 48 * 3600_000).toISOString();
  const { data } = await supabaseAdmin.from('payment_checkouts').select('session_id').eq('provider', 'sebpay').eq('user_id', userId).eq('status', 'open').gte('created_at', since).order('created_at', { ascending: false }).limit(5);
  let completed = 0;
  for (const row of data ?? []) {
    try { if ((await fulfillSebpaySession(row.session_id, userId)).status === 'completed') completed++; } catch { /* retried at the next visit */ }
  }
  return completed;
}

/**
 * SebPay signs webhooks with the separate signing secret (whsec_…), not the API secret key:
 * header "t=<unix time>,v1=<hex HMAC-SHA256 of 't.rawBody'>", two v1 values during a rotation.
 */
export async function verifySebpaySignature(rawBody: string, header: string | null, nowMs: number = Date.now()) {
  const secret = process.env['SEBPAY_WEBHOOK_SECRET'];
  if (!secret || !header || header.length > 400) return false;
  const parts = header.split(',').map(p => p.trim());
  const t = parts.find(p => p.startsWith('t='))?.slice(2) ?? '';
  const sigs = parts.filter(p => p.startsWith('v1=')).map(p => p.slice(3).toLowerCase()).filter(v => /^[a-f0-9]{64}$/.test(v));
  // A signature older than five minutes is refused, so an intercepted webhook cannot be replayed later.
  if (!/^\d{9,12}$/.test(t) || !sigs.length || Math.abs(nowMs / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${rawBody}`)));
  const expected = Array.from(mac).map(b => b.toString(16).padStart(2, '0')).join('');
  return sigs.some(got => { let diff = 0; for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i); return diff === 0; });
}
