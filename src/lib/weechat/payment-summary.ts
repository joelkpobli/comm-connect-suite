import { findItem } from './catalog';
type Ledger = { user_id: string; kind: string; reason?: string; reference: string; created_at: string };
type Payment = { provider: string; session_id: string; user_id: string; item_id: string; status: string; paid_at: string | null; created_at: string };
/** All balances and the payment journal describe the same purchase: count its provider reference once. */
export function summarizePayments(credits: Ledger[], audio: Ledger[], payments: Payment[]) {
  const packs = new Map<string, { label: string; at: string; userId: string }>();
  for (const r of [...credits, ...audio]) {
    if (r.kind !== 'purchase' || !/^(paydunya|whop|sebpay):/.test(r.reference)) continue;
    const ref = r.reference.split(':').slice(0, 2).join(':');
    if (!packs.has(ref)) packs.set(ref, { label: r.reason?.replace(/^Achat\s+/i, '').replace(/\s*\((?:PayDunya|Whop|SebPay|Carte · Whop)\)$/, '') || 'Pack audio', at: r.created_at, userId: r.user_id });
  }
  for (const r of payments) if (r.status === 'paid') {
    const ref = `${r.provider}:${r.session_id}`;
    if (!packs.has(ref)) packs.set(ref, { label: findItem(r.item_id)?.label ?? r.item_id, at: r.paid_at ?? r.created_at, userId: r.user_id });
  }
  return packs;
}
