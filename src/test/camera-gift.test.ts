import { describe, expect, it, vi } from 'vitest';
import { giveCameraSwapGift } from '@/lib/weechat/gifts.server';

type Send = { campaign: string; created_at: string };
function accounts({ given, sends = [] }: { given?: number; sends?: Send[] } = {}) {
  const rpc = vi.fn(async (..._args: unknown[]) => ({ data: null, error: null }));
  const from = (table: string) => {
    let rows = sends;
    const q = {
      select: () => q, eq: () => q,
      in: (_: string, list: string[]) => { rows = rows.filter(r => list.includes(r.campaign)); return q; },
      lt: (_: string, before: string) => { rows = rows.filter(r => Date.parse(r.created_at) < Date.parse(before)); return q; },
      limit: async () => ({ data: rows, error: null }),
      maybeSingle: async () => ({ data: table === 'credit_transactions' && given ? { amount: given } : null, error: null }),
    };
    return q;
  };
  const points = () => rpc.mock.calls.filter(c => c[0] === 'post_credit_operation').map(c => (c[1] as { p_amount: number }).p_amount);
  return { admin: { rpc, from } as unknown as Parameters<typeof giveCameraSwapGift>[0], points };
}

const before31 = Date.parse('2026-12-30T12:00:00Z');
const mailed = [{ campaign: 'year-end-update-2026', created_at: '2026-12-26T11:35:00Z' }];

describe('Swap Live offert à l’activation de la caméra', () => {
  it('offre 3 minutes, soit 360 points', async () => {
    const a = accounts();
    expect(await giveCameraSwapGift(a.admin, 'u', before31)).toBe(3);
    expect(a.points()).toEqual([360]);
  });
  it('garde 10 minutes jusqu’au 31 décembre à qui a reçu l’e-mail qui les promettait', async () => {
    const a = accounts({ sends: mailed });
    expect(await giveCameraSwapGift(a.admin, 'u', Date.parse('2026-12-31T23:00:00Z'))).toBe(10);
    expect(a.points()).toEqual([1200]);
  });
  it('revient à 3 minutes au 1er janvier', async () => {
    const a = accounts({ sends: mailed });
    expect(await giveCameraSwapGift(a.admin, 'u', Date.parse('2027-01-01T00:00:00Z'))).toBe(3);
  });
  it('ne promet pas 10 minutes pour un e-mail envoyé après le changement', async () => {
    const a = accounts({ sends: [{ campaign: 'year-end-update-2026', created_at: '2026-12-29T08:00:00Z' }] });
    expect(await giveCameraSwapGift(a.admin, 'u', before31)).toBe(3);
  });
  it('ne redonne rien à un compte déjà servi, même avec un autre montant', async () => {
    const a = accounts({ given: 1200 });
    expect(await giveCameraSwapGift(a.admin, 'u', before31)).toBe(10);
    expect(a.points()).toEqual([]);
  });
});
