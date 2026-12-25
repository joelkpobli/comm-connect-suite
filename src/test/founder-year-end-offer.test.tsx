import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FounderYearEndOffer } from '@/components/weechat/founder-year-end-offer';
const { list, preview, send, test } = vi.hoisted(() => ({ list: vi.fn(), preview: vi.fn(), send: vi.fn(), test: vi.fn() }));
vi.mock('@/lib/weechat/founder.functions', () => ({ listYearEndRecipients: list, previewYearEndOffer: preview, sendYearEndOffer: send, sendYearEndTest: test }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><FounderYearEndOffer /></QueryClientProvider>);
it('exige l’accord puis parcourt toutes les pages sans ajouter de bonus', async () => {
  list.mockImplementation(async ({ data }: { data: { page: number } }) => ({ canSend: true, hasNext: data.page === 1, rows: [{ userId: data.page === 1 ? 'a' : 'b', email: 'member@example.com' }] }));
  send.mockResolvedValue({ result: 'sent' }); show();
  const button = await screen.findByRole('button', { name: 'Envoyer l’offre aux inscrits éligibles' });
  expect(button).toBeDisabled();
  fireEvent.click(await screen.findByRole('checkbox'));
  fireEvent.click(button);
  // Two real 600 ms pacing delays keep the Resend request rate below its limit.
  expect(await screen.findByText(/Terminé : 2 envoyé/, {}, { timeout: 3000 })).toBeVisible();
  expect(send).toHaveBeenNthCalledWith(1, { data: { userId: 'a', consent: true } });
  expect(send).toHaveBeenNthCalledWith(2, { data: { userId: 'b', consent: true } });
});
it('ne peut envoyer depuis l’aperçu', async () => {
  list.mockResolvedValue({ canSend: false, hasNext: false, rows: [] }); show();
  fireEvent.click(await screen.findByRole('checkbox'));
  expect(screen.getByRole('button', { name: 'Envoyer l’offre aux inscrits éligibles' })).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
});
it('arrête les envois si Resend ne confirme pas le premier', async () => {
  list.mockResolvedValue({ canSend: true, hasNext: true, rows: [{ userId: 'a' }, { userId: 'b' }] });
  send.mockResolvedValue({ result: 'unknown' }); show();
  fireEvent.click(await screen.findByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer l’offre aux inscrits éligibles' }));
  expect(await screen.findByText(/Terminé : 0 envoyé/)).toBeVisible();
  expect(send).toHaveBeenCalledTimes(1);
});
it('ignore une adresse invalide, la nomme et continue avec les suivants', async () => {
  list.mockResolvedValue({ canSend: true, hasNext: false, rows: [{ userId: 'a', email: 'name@gmail' }, { userId: 'b', email: 'member@example.org' }] });
  send.mockResolvedValueOnce({ result: 'invalid' }).mockResolvedValue({ result: 'sent' }); show();
  fireEvent.click(await screen.findByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer l’offre aux inscrits éligibles' }));
  expect(await screen.findByText(/Terminé : 1 envoyé.*ignorée\(s\) : name@gmail\./, {}, { timeout: 3000 })).toBeVisible();
  expect(send).toHaveBeenCalledTimes(2);
});
