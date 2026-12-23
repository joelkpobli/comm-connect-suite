import type { CreateResult } from './vidu.server';

/** The owner's provider accounts in the order they are used (API 1, 2, 3); a missing one keeps its place empty so account numbers never shift. */
export const viduKeys = (env: Record<string, string | undefined> = process.env): string[] =>
  ['VIDU_API_KEY', 'VIDU_API_KEY_2', 'VIDU_API_KEY_3'].map((n) => env[n]?.trim() ?? '');

/** Opens the call on the first account that still has credits: only an exhausted account passes to the next one, any other refusal is final. */
export async function createOnAccounts(keys: string[], attempt: (key: string) => Promise<CreateResult>): Promise<{ result: CreateResult; account: number }> {
  let last: { result: CreateResult; account: number } = { result: { ok: false, error: 'failed' }, account: 1 };
  for (const [i, key] of keys.entries()) {
    if (!key) continue;
    last = { result: await attempt(key), account: i + 1 };
    if (last.result.ok || last.result.error !== 'provider_balance') return last;
  }
  return last;
}
