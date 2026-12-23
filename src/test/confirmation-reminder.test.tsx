// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { render as renderEmail } from '@react-email/render';
import { template } from '@/lib/email-templates/confirmation-help';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { canRemind, confirmationCopy, CONFIRMATION_HELP_MARK } from '@/lib/weechat/confirmation-reminder';
import { deliverConfirmationHelp } from '@/lib/email-templates/confirmation-delivery.server';
import { ConfirmationActions } from '@/components/weechat/founder';
const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => send }));
vi.mock('@/lib/weechat/founder.functions', () => ({ founderRecheckPayment: {}, listFounderPayments: {}, founderConfirmationAction: {}, amIFounder: {}, founderAdjustBalance: {}, founderDeleteUser: {}, founderNotifyUser: {}, founderProviderHealth: {}, founderSetMaintenance: {}, founderSetSuspended: {}, getFounderOverview: {}, listFounderUsers: {} }));
vi.mock('@/components/weechat/founder-tickets', () => ({ FounderTickets: () => null }));
vi.mock('@/components/weechat/founder-affiliates', () => ({ AffiliatesPanel: () => null }));
vi.mock('@/lib/weechat/contact.functions', () => ({ listContactMessages: {} }));
vi.mock('@/lib/weechat/feedback.functions', () => ({ listFeedback: {} }));
vi.mock('./system-banners', () => ({ maintenanceQuery: {} }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const account = { id: 'member-id', email: 'awa@example.com', app_metadata: {} };
const delivery = () => ({ send: vi.fn().mockResolvedValue({ sent: true }), mark: vi.fn().mockResolvedValue(undefined) });
describe('Relance de confirmation', () => {
  it('refuse un compte confirmé', async () => {
    const d = delivery();
    const result = await deliverConfirmationHelp({ ...account, email_confirmed_at: '2026-12-18' }, 'Awa', 'fr', d);
    expect(result.ok).toBe(false); expect(d.send).not.toHaveBeenCalled();
  });
  it('refuse les comptes suspendus et sans adresse', () => {
    expect(canRemind({ email: 'x@example.com', banned_until: '2099-01-01' })).toBe(false);
    expect(canRemind({})).toBe(false);
  });
  it('ne renvoie pas une aide déjà traitée', async () => {
    const d = delivery();
    await deliverConfirmationHelp({ ...account, app_metadata: { [CONFIRMATION_HELP_MARK]: 'sent' } }, 'Awa', 'fr', d);
    expect(d.send).not.toHaveBeenCalled();
  });
  it('envoie dans la langue du membre avec une référence stable', async () => {
    const d = delivery(); await deliverConfirmationHelp(account, 'Awa', 'en', d);
    expect(d.send).toHaveBeenCalledWith('confirmation-help', account.email, { templateData: { name: 'Awa', locale: 'en' }, idempotencyKey: 'confirmation-help-v1-member-id' });
    expect(d.mark).toHaveBeenCalledWith('sent');
  });
  it('respecte une suppression sans contourner le refus', async () => {
    const d = delivery(); d.send.mockResolvedValue({ sent: false, reason: 'recipient_suppressed' });
    expect((await deliverConfirmationHelp(account, '', 'fr', d)).ok).toBe(false);
    expect(d.mark).toHaveBeenCalledWith('recipient_suppressed'); expect(d.send).toHaveBeenCalledTimes(1);
  });
  it('garde la même référence après un échec sans enregistrer un faux succès', async () => {
    const d = delivery(); d.send.mockRejectedValueOnce(new Error('unavailable'));
    await expect(deliverConfirmationHelp(account, '', 'fr', d)).rejects.toThrow();
    expect(d.mark).not.toHaveBeenCalled(); await deliverConfirmationHelp(account, '', 'fr', d);
    expect(d.send.mock.calls[0]?.[2]).toEqual(d.send.mock.calls[1]?.[2]);
  });
  it('permet au fondateur de déclencher l’aide et empêche le second clic après succès', async () => {
    send.mockResolvedValue({ ok: true });
    render(<QueryClientProvider client={new QueryClient()}><ConfirmationActions u={{ id: account.id, name: 'Awa', locale: 'en', confirmationHelp: false }} /></QueryClientProvider>);
    expect((screen.getByLabelText('Message personnalisé') as HTMLTextAreaElement).value).toContain('Hello Awa');
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le message d’aide' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Aide déjà traitée' })).toHaveProperty('disabled', true));
    expect(send.mock.calls[0]?.[0]).toEqual({ data: { userId: account.id, action: 'help' } });
  });
  it('rend le message en français et en anglais avec la page de connexion', async () => {
    const Email = template.component;
    const fr = await renderEmail(<Email name="Awa" locale="fr" />);
    const en = await renderEmail(<Email name="Awa" locale="en" />);
    expect(fr).toContain('Bonjour Awa'); expect(en).toContain('Hello Awa');
    expect(fr).toContain('https://www.weechat.online/connexion');
    expect(en).toContain('2250504989523');
  });
  it('utilise uniquement le numéro WhatsApp validé sans inventer de prénom', () => {
    expect(confirmationCopy('', 'fr').text).toContain('Bonjour,');
    expect(confirmationCopy('', 'fr').helpUrl).toContain('2250504989523');
  });
});
