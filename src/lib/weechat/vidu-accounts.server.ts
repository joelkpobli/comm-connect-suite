import type { CreateResult } from './vidu.server';

/** The owner's provider accounts in the order they are used (API 1, 2, 3); a missing one keeps its place empty so account numbers never shift. */
export const viduKeys = (env: Record<string, string | undefined> = process.env): string[] =>
  ['VIDU_API_KEY', 'VIDU_API_KEY_2', 'VIDU_API_KEY_3'].map((n) => env[n]?.trim() ?? '');

// Startup reserve, not a promised call duration or a reservation at the provider.
export const MIN_LIVE_CREDITS = 120;

/** Only metered/test credits count, not concurrency packages or duplicated package details. */
export function readCreditBalance(body: unknown): number | null {
  if (!body || typeof body !== 'object' || !('remains' in body) || !Array.isArray(body.remains)) return null;
  let total = 0;
  for (const row of body.remains as unknown[]) {
    if (!row || typeof row !== 'object' || !('type' in row)) return null;
    if (row.type !== 'metered' && row.type !== 'test') continue;
    if (!('credit_remain' in row) || typeof row.credit_remain !== 'number' || !Number.isFinite(row.credit_remain) || row.credit_remain < 0) return null;
    total += row.credit_remain;
  }
  return Number.isFinite(total) ? total : null;
}

export async function creditBalance(key: string): Promise<number | null> {
  try {
    const r = await fetch('https://api.vidu.com/ent/v2/credits', {
      headers: { Authorization: key.startsWith('Token ') ? key : `Token ${key}` }, signal: AbortSignal.timeout(10000),
    });
    return r.ok ? readCreditBalance(await r.json()) : null;
  } catch { return null; }
}

/** Check each account before opening: low credits skip it, an unreadable balance opens nothing. */
export async function createOnAccounts(keys: string[], attempt: (key: string) => Promise<CreateResult>, balance: (key: string) => Promise<number | null> = creditBalance): Promise<{ result: CreateResult; account: number }> {
  let last: { result: CreateResult; account: number } = { result: { ok: false, error: 'failed' }, account: 1 };
  for (const [i, key] of keys.entries()) {
    if (!key) continue;
    const credits = await balance(key);
    if (credits === null || !Number.isFinite(credits) || credits < 0) return { result: { ok: false, error: 'failed' }, account: i + 1 };
    if (credits < MIN_LIVE_CREDITS) {
      last = { result: { ok: false, error: 'provider_balance' }, account: i + 1 };
      continue;
    }
    last = { result: await attempt(key), account: i + 1 };
    if (last.result.ok || last.result.error !== 'provider_balance') return last;
  }
  return last;
}
