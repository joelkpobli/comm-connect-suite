import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logCheckout } from '@/lib/weechat/payment-log.server';
const { rows } = vi.hoisted(() => ({ rows: new Map<string, Record<string, unknown>>() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: () => ({
  upsert: async (row: Record<string, unknown>) => { const k = `${row['provider']}:${row['session_id']}`; if (!rows.has(k)) rows.set(k, row); return { error: null }; },
  update: (patch: Record<string, unknown>) => {
    const filters: [string, unknown, boolean][] = [];
    const q = {
      eq: (key: string, val: unknown) => { filters.push([key, val, false]); return q; },
      neq: async (key: string, val: unknown) => {
        filters.push([key, val, true]);
        for (const row of rows.values()) if (filters.every(([k,v,not]) => not ? row[k] !== v : row[k] === v)) Object.assign(row, patch);
        return { error: null };
      },
    };
    return q;
  },
}) } }));
beforeEach(() => rows.clear());
const entry = { provider: 'sebpay' as const, sessionId: 'cs_1', userId: 'buyer', itemId: 'audio-flash', amountXOF: 2900 };
describe('Payment journal', () => {
  it('keeps one paid row and its original date across duplicate delivery, stale cancellation and opening', async () => {
    await logCheckout({ ...entry, status: 'open' });
    await logCheckout({ ...entry, status: 'paid' });
    const date = rows.get('sebpay:cs_1')?.['paid_at'];
    await logCheckout({ ...entry, status: 'paid' });
    await logCheckout({ ...entry, status: 'cancelled' });
    await logCheckout({ ...entry, status: 'open' });
    expect(rows.size).toBe(1);
    expect(rows.get('sebpay:cs_1')).toMatchObject({ status: 'paid', paid_at: date, amount_xof: 2900 });
  });
  it('records a cancelled session even when it predates the journal', async () => {
    await logCheckout({ ...entry, status: 'cancelled' });
    expect(rows.get('sebpay:cs_1')?.['status']).toBe('cancelled');
  });
});
