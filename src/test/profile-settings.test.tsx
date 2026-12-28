import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
const mocks = vi.hoisted(() => ({ save: vi.fn(), upload: vi.fn(), remove: vi.fn(), whatsapp: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock('@/lib/weechat/profile.functions', () => ({ getProfile: async () => ({ display_name: 'Marc Dupont', email: 'test@example.com', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'initials', avatar_path: null, whatsapp_number: null, whatsapp_prompt_dismissed_at: null, photoUrl: null }), saveProfile: mocks.save, saveWhatsapp: mocks.whatsapp, dismissWhatsappPrompt: vi.fn() }));
vi.mock('@/components/weechat/local-media', () => ({ LocalMediaPanel: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }) }, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } } }));
import { SettingsPage } from '@/components/weechat/settings';
import { DemoProvider } from '@/components/weechat/provider';
import { profileQuery } from '@/lib/weechat/profile-query';
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(profileQuery.queryKey, { display_name: 'Marc Dupont', email: 'test@example.com', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'initials', avatar_path: null, whatsapp_number: null, whatsapp_prompt_dismissed_at: null, photoUrl: null });
  return render(<QueryClientProvider client={client}><DemoProvider><SettingsPage /></DemoProvider></QueryClientProvider>);
}
describe('Editable account identity', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.save.mockImplementation(async ({ data }: { data: unknown }) => data); localStorage.clear(); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  function preparePhoto() {
    URL.createObjectURL = vi.fn(() => 'blob:profile-test'); URL.revokeObjectURL = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 600, height: 400, close: vi.fn() })));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ drawImage: vi.fn() }) as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['photo'], { type: 'image/webp' })));
    mocks.upload.mockResolvedValue({ data: {}, error: null }); mocks.remove.mockResolvedValue({ error: null });
  }
  it('saves the chosen account avatar with the name and independent language preference', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Nom complet'), { target: { value: 'Marc Nouveau' } });
    fireEvent.click(screen.getByRole('button', { name: '✦ Étoile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { display_name: 'Marc Nouveau', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'spark', avatar_path: null } }));
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('saves the optional WhatsApp number on its own, without submitting the profile', async () => {
    mocks.whatsapp.mockResolvedValue({ ok: true }); mount();
    const field = screen.getByLabelText('Numéro WhatsApp');
    fireEvent.change(field, { target: { value: '05 04 98 95 23' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(mocks.whatsapp).toHaveBeenCalledWith({ data: { number: '+2250504989523' } }));
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it('rejects an unsupported photo without uploading it', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Importer une photo de profil'), { target: { files: [new File(['svg'], 'image.svg', { type: 'image/svg+xml' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('2 Mo maximum');
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('reports a failed save without claiming the profile was saved', async () => {
    mocks.save.mockRejectedValue(new Error('Unavailable')); mount();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enregistrement impossible');
    expect(screen.queryByText('Profil enregistré.')).not.toBeInTheDocument();
  });
  it('uploads a processed private photo to the owner folder only after saving', async () => {
    preparePhoto(); mount();
    fireEvent.change(screen.getByLabelText('Importer une photo de profil'), { target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } });
    expect(mocks.upload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: expect.objectContaining({ avatar_choice: 'photo', avatar_path: expect.stringMatching(/^owner\/[a-f0-9-]+\.webp$/) }) }));
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^owner\//), expect.any(Blob), { contentType: 'image/webp' });
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument();
  });
  it('removes the new upload if the profile save fails', async () => {
    preparePhoto(); mocks.save.mockRejectedValue(new Error('Failed')); mount();
    fireEvent.change(screen.getByLabelText('Importer une photo de profil'), { target: { files: [new File(['image'], 'photo.png', { type: 'image/png' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enregistrement impossible');
    expect(mocks.remove).toHaveBeenCalledWith([expect.stringMatching(/^owner\/[a-f0-9-]+\.webp$/)]);
  });
});