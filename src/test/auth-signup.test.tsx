import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { signUp, navigate, oauth } = vi.hoisted(() => ({ signUp: vi.fn(), navigate: vi.fn(), oauth: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signUp, signInWithOAuth: oauth, onAuthStateChange: vi.fn() } },
}));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a>{children}</a>,
  useNavigate: () => navigate,
}));
import { AuthPage } from '@/components/weechat/auth';
import { DemoProvider } from '@/components/weechat/provider';

function submitSignup() {
  render(<DemoProvider><AuthPage mode="signup" /></DemoProvider>);
  fireEvent.change(screen.getByPlaceholderText('Jean Dupont'), { target: { value: 'Jean' } });
  fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'jean@example.com' } });
  fireEvent.change(screen.getByPlaceholderText('Votre mot de passe'), { target: { value: 'Secure-password-123' } });
  fireEvent.change(screen.getByPlaceholderText('Confirmez votre mot de passe'), { target: { value: 'Secure-password-123' } });
  fireEvent.submit(screen.getByPlaceholderText('Jean Dupont').closest('form')!);
}

describe('Signup session handling', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it('opens the dashboard immediately when signup returns an authenticated session', async () => {
    signUp.mockResolvedValue({ data: { session: { access_token: 'test-only' } }, error: null });
    submitSignup();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/tableau-de-bord', replace: true }));
    expect(screen.queryByText(/Compte créé\. Ouvrez/)).not.toBeInTheDocument();
  });
  it('does not claim login when confirmation is still required', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    submitSignup();
    await screen.findByText('Compte créé. Ouvrez le lien envoyé par e-mail pour confirmer votre adresse, puis connectez-vous.');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('keeps a failed signup on the form', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: { message: 'rate limit' } });
    submitSignup();
    await screen.findByText('Trop de tentatives. Réessayez dans quelques minutes.');
    expect(navigate).not.toHaveBeenCalled();
  });
  it('asks before sending a known typo and sends the correction only when accepted', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<DemoProvider><AuthPage mode="signup" /></DemoProvider>);
    const email = screen.getByLabelText('Adresse e-mail');
    fireEvent.change(email, { target: { value: 'Jean+test@gamil.com' } });
    const form = email.closest('form')!;
    fireEvent.submit(form);
    expect(signUp).not.toHaveBeenCalled();
    expect(email).toHaveValue('Jean+test@gamil.com');
    fireEvent.click(screen.getByRole('button', { name: /^Utiliser cette adresse$/ }));
    expect(email).toHaveValue('Jean+test@gmail.com');
    expect(signUp).not.toHaveBeenCalled();
    fireEvent.submit(form);
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'Jean+test@gmail.com' })));
  });
  it('lets the user keep their original address and reviews it again after edits', async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<DemoProvider><AuthPage mode="signup" /></DemoProvider>);
    const email = screen.getByLabelText('Adresse e-mail');
    fireEvent.change(email, { target: { value: 'jean@gamil.com' } });
    fireEvent.blur(email);
    fireEvent.click(screen.getByRole('button', { name: /^Garder mon adresse$/ }));
    fireEvent.submit(email.closest('form')!);
    await waitFor(() => expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'jean@gamil.com' })));
    fireEvent.change(email, { target: { value: 'autre@gamil.com' } });
    fireEvent.submit(email.closest('form')!);
    expect(signUp).toHaveBeenCalledTimes(1);
    expect(screen.getByText('autre@gmail.com')).toBeInTheDocument();
  });
  it('refuses an address without its ending', async () => {
    render(<DemoProvider><AuthPage mode="signup" /></DemoProvider>);
    const email = screen.getByLabelText('Adresse e-mail');
    fireEvent.change(email, { target: { value: 'jean@entreprise' } });
    fireEvent.submit(email.closest('form')!);
    await screen.findByText(/Adresse e-mail incomplète/);
    expect(signUp).not.toHaveBeenCalled();
  });
});
