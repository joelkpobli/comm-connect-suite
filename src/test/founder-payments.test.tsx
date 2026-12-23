import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FounderPayments } from '@/components/weechat/founder-payments';
const { list, verify } = vi.hoisted(() => ({ list: vi.fn(), verify: vi.fn() }));
vi.mock('@/lib/weechat/founder.functions', () => ({ listFounderPayments: list, founderRecheckPayment: verify }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('shows the audio purchase and explains a recheck never adds duplicate credits', async () => {
  list.mockResolvedValue({ webhookConfigured: true, rows: [{ id: 'id', item_id: 'audio-flash', user_id: 'buyer', provider: 'sebpay', session_id: 'cs_1', amount_xof: 2900, status: 'paid', created_at: '2026-12-22T01:00:00Z' }] });
  verify.mockResolvedValue({ status: 'completed' });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><FounderPayments /></QueryClientProvider>);
  expect(await screen.findByText('Weechat Audio Découverte')).toBeVisible();
  expect(screen.getByText('Confirmé et livré')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Identifiant de session SebPay'), { target: { value: 'cs_1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Vérifier auprès de SebPay' }));
  await waitFor(() => expect(verify).toHaveBeenCalledWith({ data: { sessionId: 'cs_1' } }));
  expect(await screen.findByRole('status')).toHaveTextContent('aucun crédit supplémentaire');
});
