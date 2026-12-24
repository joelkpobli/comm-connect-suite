import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FounderCameraRecovery } from '@/components/weechat/founder-camera-recovery';
const { list, preview } = vi.hoisted(() => ({ list: vi.fn(), preview: vi.fn() }));
vi.mock('@/lib/weechat/founder.functions', () => ({ listCameraRecoveryDrafts: list, previewCameraRecovery: preview }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('prépare un aperçu personnel sans proposer un envoi', async () => {
  list.mockResolvedValue({ rows: [{ userId: '123', name: 'Awa', email: 'awa@example.com', locale: 'fr', abandonedAt: '2026-12-24T00:00:00Z', due: ['1h'] }] });
  preview.mockResolvedValue({ subject: 'Objet', html: '<html><body>Aperçu</body></html>', resendHtml: '<a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Stop</a>' });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><FounderCameraRecovery /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Aperçu 1h' }));
  expect(await screen.findByTitle('Aperçu de la relance caméra')).toHaveAttribute('sandbox', '');
  expect(preview).toHaveBeenCalledWith({ data: { userId: '123', step: '1h' } });
  expect(screen.queryByRole('button', { name: /envoyer/i })).toBeNull();
});
