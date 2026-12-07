import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthForm } from '@/features/auth/AuthForm';

const { signInWithOAuth } = vi.hoisted(() => ({ signInWithOAuth: vi.fn() }));
vi.mock('@/lib/supabase.browser', () => ({
  createClientSideClient: () => ({ auth: { signInWithOAuth } }),
}));

describe('Google sign-in button', () => {
  beforeEach(() => signInWithOAuth.mockReset());

  it('starts OAuth on the current origin without submitting the password form', async () => {
    const action = vi.fn();
    signInWithOAuth.mockResolvedValue({ error: null });
    render(<AuthForm action={action} mode="signIn" locale="en" />);

    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/google/callback?locale=en` },
    });
    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeDisabled();
  });

  it('shows a localized error and lets the user retry if Google could not start', async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: 'OAuth unavailable' } });
    render(<AuthForm action={vi.fn()} mode="signIn" locale="he" />);
    const google = screen.getByRole('button', { name: 'התחברות עם Google' });

    await userEvent.click(google);

    await waitFor(() => expect(google).toBeEnabled());
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it('keeps Google sign-in off the password reset form', () => {
    render(<AuthForm action={vi.fn()} mode="requestReset" locale="en" />);
    expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument();
  });
});
