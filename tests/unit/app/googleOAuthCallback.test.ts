import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/auth/google/callback/route';

const { exchangeCodeForSession } = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock('@/lib/server/supabase', () => ({
  createUserClient: async () => ({ auth: { exchangeCodeForSession } }),
}));

const origin = 'https://arrival-confirmations.vercel.app';

function callback(query: string) {
  return GET(new Request(`${origin}/auth/google/callback?${query}`));
}

describe('Google OAuth callback', () => {
  beforeEach(() => exchangeCodeForSession.mockReset());

  it('exchanges the authorization code and only redirects to the dashboard', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await callback('code=valid&locale=en&next=https://attacker.example');
    expect(exchangeCodeForSession).toHaveBeenCalledWith('valid');
    expect(response.headers.get('location')).toBe(`${origin}/dashboard`);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns a localized sign-in error when the exchange fails', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { message: 'Invalid PKCE verifier' } });
    const response = await callback('code=invalid&locale=en');
    expect(response.headers.get('location')).toBe(`${origin}/en/login?error=auth`);
  });

  it('does not exchange a code on a provider error or a missing code', async () => {
    const denied = await callback('error=access_denied&code=ignored&locale=en');
    const missing = await callback('locale=unknown');
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(denied.headers.get('location')).toBe(`${origin}/en/login?error=auth`);
    expect(missing.headers.get('location')).toBe(`${origin}/login?error=auth`);
  });
});
