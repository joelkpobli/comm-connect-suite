import { beforeEach, describe, expect, it, vi } from 'vitest';
import { grantItem } from '@/lib/weechat/fulfillment.server';
import { findItem } from '@/lib/weechat/catalog';
import { streamPlans } from '@/lib/weechat/stream-pass';
import { whopVariants } from '@/lib/weechat/whop-variants';

const { rpc, getUser } = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc, auth: { admin: { getUserById: getUser } } } }));
vi.mock('@/lib/email-templates/send-email', () => ({ sendTemplateEmail: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === 'studio_hours_ready' ? true : 1 }));
  getUser.mockResolvedValue({ data: { user: { app_metadata: { camera_license: true } } }, error: null });
});

// Grid accepted by the owner on 14 Dec 2026: one broadcast / both, for 7 days, 30 days, 1 year.
const grid = [
  ['stream-replay-7', 'replay', 7, 1900], ['stream-live-7', 'live', 7, 1900], ['stream-duo-7', 'total', 7, 2900],
  ['stream-replay-30', 'replay', 30, 3900], ['stream-live-30', 'live', 30, 3900], ['stream-duo-30', 'total', 30, 5900],
  ['stream-replay-365', 'replay', 365, 29900], ['stream-live-365', 'live', 365, 29900], ['stream-duo-365', 'total', 365, 44900],
] as const;

describe('Live broadcasting passes', () => {
  it.each(grid)('%s opens %s for %i days at %i FCFA, payable by card too', (id, kind, days, xof) => {
    const item = findItem(id);
    expect(item).toMatchObject({ amountXOF: xof, streamKind: kind, streamDays: days, points: 0, audioSeconds: 0, aiTokens: 0, cameraLicense: false });
    expect(item?.amountUSD).toBeGreaterThan(0);
    expect(whopVariants[id]).toMatch(/^plan_/);
  });

  it.each(grid)('a verified payment for %s adds exactly its days, tied to that payment', async (id, kind, days) => {
    const item = findItem(id); if (!item) throw new Error('Missing item');
    await grantItem(item, 'owner', 'sebpay:paid-1', 'SebPay');
    const passes = rpc.mock.calls.filter(c => c[0] === 'grant_stream_pass');
    expect(passes).toHaveLength(1);
    expect(passes[0]?.[1]).toEqual({ p_user_id: 'owner', p_kind: kind, p_days: days, p_reference: 'stream:sebpay:paid-1' });
    expect(rpc.mock.calls.some(c => ['post_credit_operation', 'post_audio_operation', 'post_ai_token_operation', 'post_studio_operation', 'extend_validity'].includes(c[0] as string))).toBe(false);
  });

  it('reports a failed delivery instead of confirming the purchase', async () => {
    rpc.mockImplementation(async (name: string) => name === 'grant_stream_pass' ? { error: { message: 'down' }, data: null } : { error: null, data: true });
    const item = findItem('stream-duo-30'); if (!item) throw new Error('Missing item');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(grantItem(item, 'owner', 'whop:paid-2', 'Whop')).rejects.toThrow('Stream fulfillment failed');
  });

  it('shows each pass in FCFA, euros and dollars', () => {
    expect(streamPlans('replay', 'fr').map(p => p.price)).toEqual([{ XOF: '1 900', EUR: '2,90', USD: '3,20' }, { XOF: '3 900', EUR: '5,95', USD: '6,50' }, { XOF: '29 900', EUR: '45,60', USD: '49,90' }]);
    expect(streamPlans('live', 'fr').map(p => p.price.XOF)).toEqual(['1 900', '3 900', '29 900']);
    expect(streamPlans('duo', 'fr').map(p => p.price)).toEqual([{ XOF: '2 900', EUR: '4,40', USD: '4,90' }, { XOF: '5 900', EUR: '9,00', USD: '9,90' }, { XOF: '44 900', EUR: '68,50', USD: '74,90' }]);
  });
});
