import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TalkingPhoto } from '@/components/weechat/talking-photo';
import { talkingPhotoSchema } from '@/lib/weechat/talking-photo';
import { aiTaskCost } from '@/lib/weechat/ai-pricing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { start, status } = vi.hoisted(() => ({
  start: vi.fn<() => Promise<unknown>>(async () => ({ ok: false, error: 'insufficient' })),
  status: vi.fn<() => Promise<unknown>>(async () => ({ state: 'pending' })),
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/weechat/ai-tasks.functions', () => ({ startTalkingPhotoTask: start, getAiTaskStatus: status }));
vi.mock('@/lib/weechat/credits-query', () => ({ creditsQuery: { queryKey: ['credits'], queryFn: async () => ({ totals: { balance: 500 } }) } }));

vi.mock('@/components/weechat/provider', () => ({ useDemo: () => ({ locale: 'fr' }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TalkingPhoto /></QueryClientProvider>); }

it('requires consent, then sends the chosen duration with a visible price of 25 points/s', async () => {
  mount();
  fireEvent.change(screen.getByLabelText('Photo du personnage'), { target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] } });
  expect(await screen.findByAltText('Aperçu de la photo choisie')).toHaveAttribute('src', expect.stringContaining('data:image/png;base64,'));
  fireEvent.change(screen.getByLabelText('Texte à prononcer'), { target: { value: 'Bonjour, bienvenue sur Weechat.' } });
  expect(screen.getByLabelText('Texte à prononcer')).toHaveValue('Bonjour, bienvenue sur Weechat.');
  fireEvent.change(screen.getByLabelText('Durée de la vidéo (secondes)'), { target: { value: '10' } });
  const button = screen.getByRole('button', { name: 'Créer la photo parlante · 250 points' });
  expect(button).toBeDisabled();
  await screen.findByText(/Solde : 500 points/);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(start).toHaveBeenCalledWith({ data: expect.objectContaining({ seconds: 10, script: 'Bonjour, bienvenue sur Weechat.', consent: true }) }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Points insuffisants');
});

it('rejects invalid photos and removes the preceding preview', async () => {
  mount();
  const input = screen.getByLabelText('Photo du personnage');
  fireEvent.change(input, { target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] } });
  await screen.findByAltText('Aperçu de la photo choisie');
  fireEvent.change(input, { target: { files: [new File(['text'], 'text.txt', { type: 'text/plain' })] } });
  expect(screen.getByRole('alert')).toHaveTextContent('JPG, PNG ou WebP');
  expect(screen.queryByAltText('Aperçu de la photo choisie')).not.toBeInTheDocument();
});

it('charges exactly 250 points for 10 seconds and rejects unsupported duration or missing consent', () => {
  expect(aiTaskCost('talking_photo', 10)).toBe(250);
  expect(aiTaskCost('talking_photo', 16)).toBe(400);
  expect(() => aiTaskCost('talking_photo', 17)).toThrow();
  const input = { image: 'data:image/png;base64,YQ==', script: 'Bonjour', seconds: 10, language: 'fr', voice: 'female', consent: true };
  expect(talkingPhotoSchema.safeParse(input).success).toBe(true);
  expect(talkingPhotoSchema.safeParse({ ...input, consent: false }).success).toBe(false);
  expect(talkingPhotoSchema.safeParse({ ...input, seconds: 17 }).success).toBe(false);
  expect(talkingPhotoSchema.safeParse({ ...input, script: '  ' }).success).toBe(false);
  expect(talkingPhotoSchema.safeParse({ ...input, image: 'https://example.com/photo.png' }).success).toBe(false);
});

it('shows a clear moderation refusal message when the video service rejects the content and refunds points', async () => {
  start.mockResolvedValueOnce({ ok: true, taskId: 't1', providerJobId: 'ticket-1', cost: 250 });
  status.mockResolvedValueOnce({ state: 'failed', reason: 'AuditSubmitIllegal', refunded: true });
  mount();
  fireEvent.change(screen.getByLabelText('Photo du personnage'), { target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] } });
  const preview = await screen.findByAltText('Aperçu de la photo choisie');
  expect(preview.parentElement?.className).not.toContain('aspect-video');
  fireEvent.change(screen.getByLabelText('Texte à prononcer'), { target: { value: 'Bonjour Weechat.' } });
  fireEvent.change(screen.getByLabelText('Durée de la vidéo (secondes)'), { target: { value: '10' } });
  await screen.findByText(/Solde : 500 points/);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Créer la photo parlante · 250 points' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Contenu refusé par le filtre du service vidéo');
});