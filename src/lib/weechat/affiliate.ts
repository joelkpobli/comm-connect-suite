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
