import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const state = vi.hoisted(() => ({ mine: { status: 'none' } as Record<string, unknown>, apply: vi.fn() }));
vi.mock('@tanstack/react-start', async importOriginal => ({ ...(await importOriginal<typeof import('@tanstack/react-start')>()), useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to }: { children?: ReactNode; to?: string }) => <a href={to}>{children}</a> }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: () => ({ data: state.mine, isLoading: false, isError: false }),
  useMutation: ({ mutationFn, onSuccess }: { mutationFn: () => Promise<unknown>; onSuccess?: (r: unknown) => void }) => ({ isPending: false, mutate: () => { void mutationFn().then(r => onSuccess?.(r)); } }),
}));
vi.mock('@/lib/weechat/affiliate.functions', () => ({ applyAffiliate: (a: unknown) => state.apply(a), getMyAffiliate: vi.fn(), requestPayout: vi.fn() }));
vi.mock('@/components/weechat/affiliate-page', () => ({ packName: (id: string) => id }));
vi.mock('@/components/weechat/provider', () => ({ useDemo: () => ({ locale: 'fr' }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from 'sonner';
import { AffiliateSpace } from '@/components/weechat/affiliate-space';

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function fillProfile() {
  type('Nom complet', 'Awa Koné'); type('Pays de résidence', 'Côte d’Ivoire'); type('Numéro WhatsApp (avec indicatif)', '+225 07 00 00 00 00');
  type(/Vos réseaux et communautés/, 'Groupe WhatsApp de 300 membres'); type('Comment comptez-vous faire connaître Weechat ?', 'Vidéos TikTok chaque semaine');
}
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Envoyer mon dossier' }));

describe('affiliate space in the dashboard', () => {
  beforeEach(() => { state.mine = { status: 'none' }; state.apply.mockReset().mockResolvedValue({ ok: true }); vi.mocked(toast.error).mockReset(); });
  afterEach(cleanup);

  it('asks Mobile Money for a country, a number and a holder, and sends them with the method', async () => {
    render(<AffiliateSpace />);
    fillProfile();
    expect(screen.getByLabelText('Pays du compte Wave')).toBeTruthy();
    type('Numéro Wave (avec indicatif)', '+225 05 00 00 00 00');
    send();
    await waitFor(() => expect(state.apply).toHaveBeenCalledTimes(1));
    expect(state.apply.mock.calls[0]![0].data).toMatchObject({ payoutMethod: 'Wave', payout: { country: 'Côte d’Ivoire', phone: '+225 05 00 00 00 00', holder: 'Awa Koné' } });
  });

  it('asks USDT for a network and a wallet address and refuses an address of another network', async () => {
    render(<AffiliateSpace />);
    fillProfile();
    fireEvent.change(screen.getByLabelText('Moyen de retrait'), { target: { value: 'USDT' } });
    expect(screen.queryByLabelText('Pays du compte Wave')).toBeNull();
    type('Adresse de votre portefeuille USDT', '0x52908400098527886E0F7030069857D2E4169EE7');
    send();
    expect(state.apply).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('TRC20'));
    fireEvent.change(screen.getByLabelText('Réseau'), { target: { value: 'BEP20' } });
    send();
    await waitFor(() => expect(state.apply).toHaveBeenCalledTimes(1));
    expect(state.apply.mock.calls[0]![0].data).toMatchObject({ payoutMethod: 'USDT', payout: { network: 'BEP20', address: '0x52908400098527886E0F7030069857D2E4169EE7' } });
  });

  it('shows an approved affiliate the link, the code, every share button and locked withdrawal details', () => {
    state.mine = { status: 'approved', code: 'ABC2345', form: { payoutMethod: 'USDT', payoutAccount: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE · réseau TRC20', payout: {} }, stats: { referrals: 2, buyers: 1, earned: 2451, paid: 0, pending: 0, available: 2451 }, commissions: [], payouts: [] };
    render(<AffiliateSpace />);
    expect(screen.getByDisplayValue('https://www.weechat.online/?ref=ABC2345')).toBeTruthy();
    const href = (name: string) => screen.getByRole('link', { name: `Partager sur ${name}` }).getAttribute('href') ?? '';
    const shared = encodeURIComponent('https://www.weechat.online/?ref=ABC2345');
    expect(href('WhatsApp')).toContain('https://wa.me/?text=');
    expect(href('Facebook')).toBe(`https://www.facebook.com/sharer/sharer.php?u=${shared}`);
    expect(href('LinkedIn')).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${shared}`);
    expect(href('Telegram')).toContain(`https://t.me/share/url?url=${shared}`);
    expect(screen.getByText('Coordonnées de retrait (verrouillées)')).toBeTruthy();
    expect(screen.queryByLabelText('Moyen de retrait')).toBeNull();
    expect(screen.getByRole('link', { name: 'Demander une modification' }).getAttribute('href')).toContain('wa.me/2250504989523');
  });
});
