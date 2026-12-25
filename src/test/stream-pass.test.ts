import { beforeEach, describe, expect, it, vi } from 'vitest';
import { grantItem } from '@/lib/weechat/fulfillment.server';
import { findItem } from '@/lib/weechat/catalog';
import { studioPlans } from '@/lib/weechat/studio-hours';
import { whopVariants } from '@/lib/weechat/whop-variants';

const { rpc, getUser } = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc, auth: { admin: { getUserById: getUser } } } }));
vi.mock('@/lib/email-templates/send-email', () => ({ sendTemplateEmail: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === 'studio_hours_ready' ? true : 1 }));
  getUser.mockResolvedValue({ data: { user: { app_metadata: { camera_license: true } } }, error: null });
});

// Owner, 25 Dec 2026: one Weechat Streaming pass (loop, replay and camera live) for 7 days, 30 days or 1 year.
const grid = [['studio-week', 7, 168, 1500], ['studio-month', 30, 720, 3900], ['studio-year', 365, 8760, 24900]] as const;

describe('Pass Weechat Streaming', () => {
  it.each(grid)('%s ouvre les trois fonctions pendant %i jours', async (id, days, hours, xof) => {
    const item = findItem(id); if (!item) throw new Error('Missing item');
    expect(item).toMatchObject({ amountXOF: xof, streamKind: 'total', streamDays: days, studioSeconds: hours * 3600, points: 0, audioSeconds: 0 });
    expect(whopVariants[id]).toMatch(/^plan_/);
    await grantItem(item, 'owner', 'sebpay:paid-1', 'SebPay');
    expect(rpc).toHaveBeenCalledWith('grant_stream_pass', { p_user_id: 'owner', p_kind: 'total', p_days: days, p_reference: 'stream:sebpay:paid-1' });
    expect(rpc).toHaveBeenCalledWith('post_studio_operation', expect.objectContaining({ p_seconds: hours * 3600, p_days: days }));
    expect(rpc.mock.calls.some(c => ['post_credit_operation', 'post_audio_operation'].includes(c[0] as string))).toBe(false);
  });

  it('reports a failed delivery instead of confirming the purchase', async () => {
    rpc.mockImplementation(async (name: string) => name === 'grant_stream_pass' ? { error: { message: 'down' }, data: null } : { error: null, data: true });
    const item = findItem('studio-month'); if (!item) throw new Error('Missing item');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(grantItem(item, 'owner', 'whop:paid-2', 'Whop')).rejects.toThrow('Stream fulfillment failed');
  });

  it('affiche le pass dans les trois devises', () => {
    expect(studioPlans.map(p => p.price.XOF)).toEqual(['1 500', '3 900', '24 900']);
    expect(studioPlans.every(p => p.price.EUR && p.price.USD)).toBe(true);
  });
});
