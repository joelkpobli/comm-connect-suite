import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FounderCameraRecovery } from '@/components/weechat/founder-camera-recovery';
const { list, preview, send, test } = vi.hoisted(() => ({ list: vi.fn(), preview: vi.fn(), send: vi.fn(), test: vi.fn() }));
vi.mock('@/lib/weechat/founder.functions', () => ({ listCameraRecoveryDrafts: list, previewCameraRecovery: preview, sendCameraRecovery: send, sendCameraRecoveryTest: test }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const row = { userId: '123', name: 'Awa', email: 'awa@example.com', locale: 'fr', abandonedAt: '2026-12-24T00:00:00Z', sent: [], unsubscribed: false, next: '1h' };
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><FounderCameraRecovery /></QueryClientProvider>);

it('n’envoie qu’après la confirmation de l’accord, et seulement aux personnes prêtes', async () => {
  list.mockResolvedValue({ canSend: true, rows: [row, { ...row, userId: '456', unsubscribed: true, next: null }] });
  send.mockResolvedValue({ result: 'sent' });
  show();
  const button = await screen.findByRole('button', { name: 'Envoyer la relance à 1 personne(s)' });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  expect(await screen.findByText(/Terminé : 1 envoyé/)).toBeTruthy();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith({ data: { userId: '123', step: '1h', consent: true } });
});

it('n’envoie pas depuis l’aperçu de développement', async () => {
  list.mockResolvedValue({ canSend: false, rows: [row] });
  show();
  fireEvent.click(await screen.findByRole('checkbox'));
  expect(screen.getByRole('button', { name: 'Envoyer la relance à 1 personne(s)' })).toBeDisabled();
});
