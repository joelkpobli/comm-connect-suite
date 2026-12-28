// Optional WhatsApp number of a member, kept in international format (+225…).
import { z } from 'zod';

export const whatsappSchema = z.object({ number: z.string().regex(/^\+[1-9]\d{7,14}$/).nullable() });

// trunk: the local number is written with a leading 0 that disappears after the country code.
export const WHATSAPP_COUNTRIES: { iso: string; dial: string; trunk?: boolean }[] = [
  { iso: 'CI', dial: '225' }, { iso: 'BJ', dial: '229' }, { iso: 'TG', dial: '228' }, { iso: 'SN', dial: '221' },
  { iso: 'ML', dial: '223' }, { iso: 'BF', dial: '226' }, { iso: 'NE', dial: '227' }, { iso: 'GN', dial: '224' },
  { iso: 'GW', dial: '245' }, { iso: 'CM', dial: '237' }, { iso: 'CG', dial: '242' }, { iso: 'CD', dial: '243', trunk: true },
  { iso: 'GA', dial: '241' }, { iso: 'TD', dial: '235' }, { iso: 'CF', dial: '236' }, { iso: 'GH', dial: '233', trunk: true },
  { iso: 'NG', dial: '234', trunk: true }, { iso: 'SL', dial: '232', trunk: true }, { iso: 'KE', dial: '254', trunk: true },
  { iso: 'RW', dial: '250', trunk: true }, { iso: 'UG', dial: '256', trunk: true }, { iso: 'TZ', dial: '255', trunk: true },
  { iso: 'ZM', dial: '260', trunk: true }, { iso: 'MW', dial: '265', trunk: true }, { iso: 'MZ', dial: '258' },
  { iso: 'MR', dial: '222' }, { iso: 'MG', dial: '261', trunk: true }, { iso: 'MA', dial: '212', trunk: true },
  { iso: 'DZ', dial: '213', trunk: true }, { iso: 'TN', dial: '216' }, { iso: 'FR', dial: '33', trunk: true },
  { iso: 'BE', dial: '32', trunk: true }, { iso: 'CH', dial: '41', trunk: true }, { iso: 'CA', dial: '1' },
  { iso: 'US', dial: '1' }, { iso: 'GB', dial: '44', trunk: true }, { iso: 'DE', dial: '49', trunk: true },
  { iso: 'IT', dial: '39' }, { iso: 'ES', dial: '34' },
];

/** Builds the international number from what was typed, or null when it cannot be one. */
export function toWhatsappNumber(iso: string, typed: string): string | null {
  const text = typed.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (text.startsWith('+') || digits.startsWith('00')) {
    // Already international, whatever the chosen country.
    if (!text.startsWith('+')) digits = digits.slice(2);
  } else {
    const country = WHATSAPP_COUNTRIES.find(c => c.iso === iso);
    if (!country) return null;
    // The country code typed without "+" is not added twice.
    const coded = (country.dial.length === 3 || country.iso === 'FR') && digits.startsWith(country.dial) && digits.length - country.dial.length >= 8;
    if (!coded) digits = country.dial + (country.trunk ? digits.replace(/^0/, '') : digits);
  }
  const number = `+${digits}`;
  return whatsappSchema.safeParse({ number }).success ? number : null;
}

export const whatsappUrl = (number: string) => `https://wa.me/${number.replace(/\D/g, '')}`;
