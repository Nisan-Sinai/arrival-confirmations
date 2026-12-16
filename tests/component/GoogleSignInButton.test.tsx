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

  it.each([
    { mode: 'signIn', locale: 'en', name: 'Sign in with Google' },
    { mode: 'signUp', locale: 'en', name: 'Sign in with Google' },
    { mode: 'signUp', locale: 'he', name: 'התחברות עם Google' },
  ] as const)(
    'starts OAuth for $mode ($locale) on the current origin without submitting the password form',
    async ({ mode, locale, name }) => {
      const action = vi.fn();
      signInWithOAuth.mockResolvedValue({ error: null });
      render(<AuthForm action={action} mode={mode} locale={locale} />);

      const google = screen.getByRole('button', { name });
      await userEvent.click(google);

      expect(signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/google/callback?locale=${locale}` },
      });
      expect(action).not.toHaveBeenCalled();
      expect(google).toBeDisabled();
    },
  );

  it('shows a localized error and lets the user retry if Google could not start', async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: 'OAuth unavailable' } });
    render(<AuthForm action={vi.fn()} mode="signIn" locale="he" />);
    const google = screen.getByRole('button', { name: 'התחברות עם Google' });

    await userEvent.click(google);

    await waitFor(() => expect(google).toBeEnabled());
    expect(screen.getByRole('alert')).toBeVisible();
  });

  it.each(['requestReset', 'setPassword'] as const)(
    'keeps Google sign-in off the %s form',
    (mode) => {
      render(<AuthForm action={vi.fn()} mode={mode} locale="en" />);
      expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument();
    },
  );
});
