// Browser-safe rules of the affiliate programme. One definition feeds the public page,
// the checkout price and the commission, so the site never promises what the server does not pay.
export const AFFILIATE_RATE_PCT = 20;
export const REFERRAL_DISCOUNT_PCT = 5;
export const MIN_PAYOUT_XOF = 5000;
export const REF_STORAGE_KEY = 'weechat-ref';
/** SebPay session metadata value marking a price already reduced for a referred first pack. */
export const REFERRAL_PROMO = 'ref5';

/** The camera licence never earns a commission and never gets the referral discount. */
export const earnsCommission = (itemId: string) => itemId !== 'camera-license';
/** Price a referred buyer pays for their first pack. */
export const discountedXOF = (amountXOF: number) => Math.round(amountXOF * (100 - REFERRAL_DISCOUNT_PCT) / 100);
/** Commission on the amount the buyer actually paid. */
export const commissionXOF = (paidXOF: number) => Math.floor(paidXOF * AFFILIATE_RATE_PCT / 100);

/** Codes are 4 to 16 unambiguous capitals and digits; anything else is not a code. */
export function normalizeCode(raw: string | null | undefined): string | null {
  const code = (raw ?? '').trim().toUpperCase();
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : null;
}
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(length = 7): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
}
export const referralLink = (code: string) => `https://www.weechat.online/?ref=${code}`;
export const fcfa = (n: number, locale: 'fr' | 'en' = 'fr') => `${n.toLocaleString(locale === 'en' ? 'en-US' : 'fr-FR')} FCFA`;

export const PAYOUT_METHODS = ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'USDT', 'Wise'] as const;

export type PayoutMethod = (typeof PAYOUT_METHODS)[number];
export type PayoutKind = 'mobile' | 'usdt' | 'wise';
export type PayoutDetails = Record<string, string>;
export const USDT_NETWORKS = ['TRC20', 'BEP20', 'ERC20'] as const;
/** Which details a withdrawal method needs: a Mobile Money number, a USDT wallet or a Wise account. */
export const payoutKind = (method: string): PayoutKind => method === 'USDT' ? 'usdt' : method === 'Wise' ? 'wise' : 'mobile';
export const PRIVATE_AFFILIATE_PATH = '/tableau-de-bord/affiliation' as const;
/** Browser key remembering, for half an hour, that a visitor came for the programme. */
export const AFTER_AUTH_KEY = 'weechat-after-auth';
const AFTER_AUTH_MS = 30 * 60_000;
export function rememberAffiliateIntent(now: number = Date.now()) {
  try { localStorage.setItem(AFTER_AUTH_KEY, String(now + AFTER_AUTH_MS)); } catch { /* storage refused: they land on the dashboard */ }
}
/** Cleared once the affiliate space opens, so a later ordinary sign-in goes to the dashboard. */
export function clearAffiliateIntent() { try { localStorage.removeItem(AFTER_AUTH_KEY); } catch { /* nothing to clear */ } }
/**
 * Where to go once signed in: the affiliate space for someone who came for it, the dashboard otherwise.
 * Reading does not clear the wish: sign-in can ask twice (session read and sign-in event), and the
 * e-mail confirmation link opens another tab.
 */
export function afterAuthPath(now: number = Date.now()): '/tableau-de-bord' | '/tableau-de-bord/affiliation' {
  try { return Number(localStorage.getItem(AFTER_AUTH_KEY)) > now ? PRIVATE_AFFILIATE_PATH : '/tableau-de-bord'; } catch { return '/tableau-de-bord'; }
}

const text = (raw: unknown, min: number, max: number): string | null => {
  const v = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  return v.length >= min && v.length <= max ? v : null;
};
const USDT_ADDRESS: Record<(typeof USDT_NETWORKS)[number], RegExp> = { TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/, BEP20: /^0x[a-fA-F0-9]{40}$/, ERC20: /^0x[a-fA-F0-9]{40}$/ };

/**
 * Checks the withdrawal details a method requires and returns them with the one-line summary the
 * founder pays from. Null when a required detail is missing or malformed, so an application can
 * never be filed with an unusable payment destination.
 */
export function parsePayout(method: string, raw: unknown): { details: PayoutDetails; summary: string } | null {
  if (!(PAYOUT_METHODS as readonly string[]).includes(method) || !raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kind = payoutKind(method);
  if (kind === 'mobile') {
    const country = text(r['country'], 2, 60), holder = text(r['holder'], 2, 80), phone = text(r['phone'], 9, 20);
    if (!country || !holder || !phone || !/^\+[0-9 ]{8,19}$/.test(phone)) return null;
    return { details: { country, phone, holder }, summary: `${phone} · ${holder} · ${country}` };
  }
  if (kind === 'usdt') {
    const network = USDT_NETWORKS.find(n => n === r['network']), address = text(r['address'], 20, 80);
    if (!network || !address || !USDT_ADDRESS[network].test(address)) return null;
    return { details: { network, address }, summary: `${address} · réseau ${network}` };
  }
  const holder = text(r['holder'], 2, 80), email = text(r['email'], 6, 120), country = text(r['country'], 2, 60), address = text(r['address'], 5, 160);
  if (!holder || !email || !country || !address || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return { details: { holder, email, country, address }, summary: `${email} · ${holder} · ${address}, ${country}` };
}
