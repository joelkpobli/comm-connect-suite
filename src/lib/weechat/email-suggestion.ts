import { z } from 'zod';

// Deliberately conservative: only known misspellings, never guess company domains
// or change the part before @. This list is bundled locally; no network lookup.
const domainCorrections: Readonly<Record<string, string>> = {
  'gamil.com': 'gmail.com', 'gmial.com': 'gmail.com',
  'gmaill.com': 'gmail.com', 'gmai.com': 'gmail.com',
  'gmail.con': 'gmail.com', 'gmail.cmo': 'gmail.com', 'gmail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com', 'hotmail.cmo': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outllook.com': 'outlook.com',
  'outlook.con': 'outlook.com', 'outlook.cmo': 'outlook.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com', 'yahoo.cmo': 'yahoo.com',
};
const emailSchema = z.string().trim().max(255).email();

/** A name, "@" and a domain with its ending: browsers and Supabase also let "name@gmail" through. */
export function isCompleteEmail(value: string): boolean {
  return emailSchema.safeParse(value).success;
}

export function suggestEmailCorrection(value: string): string | null {
  const bare = /^([^@\s]+)@(gmail|hotmail|outlook|yahoo|icloud)$/i.exec(value.trim());
  const result = emailSchema.safeParse(bare ? `${bare[1]}@${bare[2]?.toLowerCase()}.com` : value);
  if (!result.success) return null;
  const at = result.data.lastIndexOf('@');
  const domain = result.data.slice(at + 1).toLowerCase();
  const correction = domainCorrections[domain];
  if (correction) return `${result.data.slice(0, at)}@${correction}`;
  return bare ? result.data : null;
}