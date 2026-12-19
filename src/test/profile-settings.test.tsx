import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
const mocks = vi.hoisted(() => ({ save: vi.fn(), upload: vi.fn(), remove: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock('@/lib/weechat/profile.functions', () => ({ getProfile: async () => ({ display_name: 'Marc Dupont', email: 'test@example.com', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'initials', avatar_path: null, photoUrl: null }), saveProfile: mocks.save }));
vi.mock('@/components/weechat/local-media', () => ({ LocalMediaPanel: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }) }, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } } }));
import { SettingsPage } from '@/components/weechat/settings';
import { DemoProvider } from '@/components/weechat/provider';
import { profileQuery } from '@/lib/weechat/profile-query';
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(profileQuery.queryKey, { display_name: 'Marc Dupont', email: 'test@example.com', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'initials', avatar_path: null, photoUrl: null });
  return render(<QueryClientProvider client={client}><DemoProvider><SettingsPage /></DemoProvider></QueryClientProvider>);
}
describe('Editable account identity', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.save.mockImplementation(async ({ data }: { data: unknown }) => data); localStorage.clear(); });
  it('saves the chosen account avatar with the name and independent language preference', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Nom complet'), { target: { value: 'Marc Nouveau' } });
    fireEvent.click(screen.getByRole('button', { name: '✦ Étoile', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer', exact: true }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { display_name: 'Marc Nouveau', ui_locale: 'fr', voice_language: 'en', avatar_choice: 'spark', avatar_path: null } }));
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('rejects an unsupported photo without uploading it', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Importer une photo de profil'), { target: { files: [new File(['svg'], 'image.svg', { type: 'image/svg+xml' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('2 Mo maximum');
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('reports a failed save without claiming the profile was saved', async () => {
    mocks.save.mockRejectedValue(new Error('Unavailable')); mount();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer', exact: true }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enregistrement impossible');
    expect(screen.queryByText('Profil enregistré.')).not.toBeInTheDocument();
  });
});