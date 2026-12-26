import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { VoiceMessagePage } from '@/components/weechat/voice-message';

const access = vi.hoisted(() => ({ value: { paid: false, trialUsed: false } }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => <a href="/credits">{children}</a> }));
vi.mock('@/lib/weechat/voice-message.functions', () => ({ getVoiceAccess: async () => access.value, getVoiceChoices: async () => [], makeVoiceMessage: vi.fn() }));
vi.mock('@/lib/weechat/credits-query', () => ({ audioQuery: { queryKey: ['audio'], queryFn: async () => 0 } }));
vi.mock('@/components/weechat/provider', () => ({ useDemo: () => ({ locale: 'fr' }) }));
vi.mock('@/components/weechat/shared', () => ({ PageTitle: () => null }));
afterEach(cleanup);
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><VoiceMessagePage /></QueryClientProvider>);

it('announces the 5-second free trial before any purchase, then says when it is used', async () => {
  mount();
  expect(await screen.findByText(/Essai gratuit : un message de 5 secondes/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Essayer gratuitement (5 s)' })).toBeInTheDocument();
  cleanup();
  access.value = { paid: false, trialUsed: true };
  mount();
  expect(await screen.findByText(/Votre essai gratuit est utilisé/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Essayer gratuitement (5 s)' })).toBeDisabled();
});
