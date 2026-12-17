import { describe, expect, it, vi } from 'vitest';
import { deliverWelcome } from '@/lib/email-templates/welcome-delivery.server';

const account = () => ({
  id: 'confirmed-account-id', email: 'awa@example.com',
  email_confirmed_at: '2026-12-18T00:00:00Z',
  user_metadata: { display_name: ' Awa ' }, app_metadata: {} as Record<string, unknown>,
});
const delivery = () => ({ send: vi.fn().mockResolvedValue({ sent: true }), mark: vi.fn().mockResolvedValue(undefined) });

describe('Bienvenue après confirmation du compte', () => {
  it('envoie uniquement le modèle bienvenue au compte confirmé avec une référence stable', async () => {
    const d = delivery();
    await deliverWelcome(account(), d);
    expect(d.send).toHaveBeenCalledWith('welcome', 'awa@example.com', {
      templateData: { name: 'Awa', locale: 'fr' }, idempotencyKey: 'welcome-v1-confirmed-account-id',
    });
    expect(d.mark).toHaveBeenCalledWith('confirmed-account-id', 'sent');
  });
  it('ne contacte jamais un compte non confirmé', async () => {
    const d = delivery();
    const { email_confirmed_at: _confirmedAt, ...unconfirmed } = account();
    await deliverWelcome(unconfirmed, d);
    expect(d.send).not.toHaveBeenCalled();
  });
  it('ne relance pas les anciens comptes', async () => {
    const d = delivery();
    await deliverWelcome({ ...account(), email_confirmed_at: '2026-12-16T00:00:00Z' }, d);
    expect(d.send).not.toHaveBeenCalled();
  });
  it('ne renvoie rien lors des connexions suivantes', async () => {
    const d = delivery();
    await deliverWelcome({ ...account(), app_metadata: { weechat_welcome_v1: 'sent' } }, d);
    expect(d.send).not.toHaveBeenCalled();
  });
  it('respecte la suppression et la mémorise sans deuxième envoi', async () => {
    const d = delivery();
    d.send.mockResolvedValue({ sent: false, reason: 'recipient_suppressed' });
    await deliverWelcome(account(), d);
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(d.mark).toHaveBeenCalledWith('confirmed-account-id', 'recipient_suppressed');
  });
  it('ne marque pas un envoi refusé comme effectué et garde la même référence au nouvel essai', async () => {
    const d = delivery();
    d.send.mockRejectedValueOnce(new Error('sending unavailable'));
    await expect(deliverWelcome(account(), d)).rejects.toThrow('sending unavailable');
    expect(d.mark).not.toHaveBeenCalled();
    await deliverWelcome(account(), d);
    expect(d.send.mock.calls[0]?.[2]).toEqual(d.send.mock.calls[1]?.[2]);
  });
  it('ignore un faux marqueur placé dans les préférences modifiables par le membre', async () => {
    const d = delivery();
    await deliverWelcome({ ...account(), user_metadata: { display_name: '', weechat_welcome_v1: 'sent' } }, d);
    expect(d.send).toHaveBeenCalledWith('welcome', 'awa@example.com', expect.objectContaining({ templateData: { locale: 'fr' } }));
  });
  it('écrit au membre anglophone en anglais', async () => {
    const d = delivery();
    await deliverWelcome(account(), d, 'en');
    expect(d.send.mock.calls[0]?.[2]).toMatchObject({ templateData: { name: 'Awa', locale: 'en' } });
  });
});