import { describe, expect, it } from 'vitest';
import { summarizePayments } from '@/lib/weechat/payment-summary';
const row = { user_id: 'buyer', kind: 'purchase', reason: 'Achat Weechat Audio Découverte (SebPay)', reference: 'sebpay:cs_1', created_at: '2026-12-22T01:00:00Z' };
const journal = { provider: 'sebpay', session_id: 'cs_1', user_id: 'buyer', item_id: 'audio-flash', status: 'paid', paid_at: row.created_at, created_at: row.created_at };
describe('Founder payment counts', () => {
  it('counts one payment across points, minutes and journal with the exact audio name', () => {
    const result = summarizePayments([row], [row], [journal]);
    expect(result.size).toBe(1);
    expect(result.get('sebpay:cs_1')).toEqual({ label: 'Weechat Audio Découverte', at: row.created_at, userId: 'buyer' });
  });
  it('counts licences and stream passes even with no points or minutes', () => {
    const result = summarizePayments([], [], [{ ...journal, item_id: 'camera-license' }, { ...journal, session_id: 'cs_2', item_id: 'stream-duo-7' }]);
    expect(result.size).toBe(2);
    expect(result.get('sebpay:cs_1')?.label).toContain('Licence');
    expect(result.get('sebpay:cs_2')?.label).toContain('Weechat');
  });
  it('does not count pending, failed or cancelled sessions or manual balance adjustments', () => {
    expect(summarizePayments([{ ...row, kind: 'adjustment' }], [], ['open', 'failed', 'cancelled'].map(status => ({ ...journal, status }))).size).toBe(0);
  });
});
