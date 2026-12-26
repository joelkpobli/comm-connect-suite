import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bytesToBase64, encodeWav, VOICE_SAMPLE_RATE } from '@/lib/weechat/voice-message';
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

it('requires consent, then sends the text with a visible price ceiling at 25 points/s', async () => {
  mount();
  fireEvent.change(screen.getByLabelText('Photo du personnage'), { target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] } });
  expect(await screen.findByAltText('Aperçu de la photo choisie')).toHaveAttribute('src', expect.stringContaining('data:image/png;base64,'));
  fireEvent.change(screen.getByLabelText('Texte à prononcer'), { target: { value: 'Bonjour, bienvenue sur Weechat.' } });
  expect(screen.getByLabelText('Texte à prononcer')).toHaveValue('Bonjour, bienvenue sur Weechat.');
  // 31 characters: at most 3 seconds.
  const button = screen.getByRole('button', { name: 'Créer la photo parlante · au maximum 75 points' });
  expect(button).toBeDisabled();
  await screen.findByText(/Solde : 500 points/);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(start).toHaveBeenCalledWith({ data: expect.objectContaining({ mode: 'text', script: 'Bonjour, bienvenue sur Weechat.', consent: true }) }));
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
  const input = { mode: 'text', image: 'data:image/png;base64,YQ==', script: 'Bonjour', language: 'fr', voice: 'female', consent: true };
  expect(talkingPhotoSchema.safeParse(input).success).toBe(true);
  expect(talkingPhotoSchema.safeParse({ ...input, consent: false }).success).toBe(false);
  expect(talkingPhotoSchema.safeParse({ ...input, script: 'a'.repeat(221) }).success).toBe(false);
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
  await screen.findByText(/Solde : 500 points/);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Créer la photo parlante · au maximum 50 points' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Contenu refusé par le filtre du service vidéo');
});

describe('price of a talking photo follows its voice', () => {
  const image = 'data:image/png;base64,YQ==';
  const wav = (seconds: number) => bytesToBase64(encodeWav(new Float32Array(seconds * VOICE_SAMPLE_RATE)));
  /** MPEG-2 layer III frames of 24 ms. */
  const speech = (seconds: number) => {
    const n = Math.round(seconds / 0.024); const out = new Uint8Array(n * 192);
    for (let i = 0; i < n; i++) out.set([0xff, 0xf3, 0x84, 0xc0], i * 192);
    return out;
  };
  const rpc = vi.fn<(name: string, args: Record<string, unknown>) => Promise<{ error: null }>>(async () => ({ error: null }));
  beforeEach(() => {
    rpc.mockClear();
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-signing'); vi.stubEnv('VIDU_API_KEY', 'k');
    vi.doMock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc } }));
    vi.doMock('@/lib/weechat/provider-usage.server', () => ({ isModulePaused: async () => false, recordProviderEvent: async () => {} }));
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/ent/v2/credits')
      ? Response.json({ remains: [{ type: 'metered', credit_remain: 900 }] })
      : Response.json({ task_id: '1', state: 'created' })));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });
  const start = async () => (await import('@/lib/weechat/ai-tasks.server')).startTalkingPhoto;
  const debited = () => rpc.mock.calls.map(c => c[1]['p_amount']);
  const text = (script: string) => ({ mode: 'text' as const, image, script, language: 'fr' as const, voice: 'female' as const, consent: true as const });

  it('charges each second of the member’s own recording', async () => {
    const run = await start();
    expect((await run('u', { mode: 'audio', image, audio: wav(10), consent: true }, { balance: async () => 500, voiceKey: 'p' })).ok).toBe(true);
    expect(debited()).toEqual([-250]);
  });
  it('charges the real voice for a text, never above the amount shown', async () => {
    const run = await start();
    const script = 'a'.repeat(130); // shown: at most 10 s
    await run('u', text(script), { balance: async () => 500, voiceKey: 'p', speak: async () => speech(6) });
    await run('u', text(script), { balance: async () => 500, voiceKey: 'p', speak: async () => speech(13) });
    expect(debited()).toEqual([-150, -250]);
  });
  it('makes no voice without the points, and charges nothing over 16 seconds', async () => {
    const run = await start(); const speak = vi.fn(async () => speech(18));
    expect(await run('u', text('a'.repeat(130)), { balance: async () => 100, voiceKey: 'p', speak })).toEqual({ ok: false, error: 'insufficient' });
    expect(speak).not.toHaveBeenCalled();
    expect(await run('u', text('Bonjour'), { balance: async () => 500, voiceKey: 'p', speak })).toEqual({ ok: false, error: 'too_long' });
    expect(debited()).toEqual([]);
  });
});
