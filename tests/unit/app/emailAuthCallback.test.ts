import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/auth/complete/route';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/lib/server/supabase', () => ({
  createUserClient: async () => ({ auth }),
}));

const origin = 'https://arrival-confirmations.vercel.app';

function complete(query: Record<string, string>) {
  return GET(new Request(`${origin}/auth/complete?${new URLSearchParams(query)}`));
}

describe('email auth callback', () => {
  beforeEach(() => vi.resetAllMocks());

  it('exchanges a recovery code and keeps the reset on the English site', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await complete({
      code: 'test-code',
      locale: 'en',
      next: '/en/reset-password',
    });
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('test-code');
    expect(response.headers.get('location')).toBe(`${origin}/en/reset-password`);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('verifies a recovery token hash and opens the reset screen', async () => {
    auth.verifyOtp.mockResolvedValue({ error: null });
    const response = await complete({
      token_hash: 'test-hash',
      type: 'recovery',
      next: '/reset-password',
    });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'test-hash', type: 'recovery' });
    expect(response.headers.get('location')).toBe(`${origin}/reset-password`);
  });

  it('returns the localized error when a reset code expires', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { message: 'Expired' } });
    const response = await complete({
      code: 'expired',
      locale: 'en',
      next: '/en/reset-password',
    });
    expect(response.headers.get('location')).toBe(`${origin}/en/login?error=expired`);
  });

  it('says a sign-up is complete when its link opens in another browser', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { message: 'No code verifier' } });
    const response = await complete({ code: 'test-code', locale: 'en', next: '/dashboard' });
    expect(response.headers.get('location')).toBe(`${origin}/en/login?confirmed=1`);
  });

  it('reports a failed token hash as expired, sign-up or not', async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: 'Expired' } });
    const response = await complete({ token_hash: 'test-hash', type: 'signup' });
    expect(response.headers.get('location')).toBe(`${origin}/login?error=expired`);
  });

  it('does not verify an unsupported token type', async () => {
    const response = await complete({ token_hash: 'test-hash', type: 'sms' });
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(response.headers.get('location')).toBe(`${origin}/login?error=expired`);
  });

  it('keeps the callback on its own origin even with another site as the next destination', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    const response = await complete({
      code: 'test-code',
      next: 'https://nisan-sinai-technologies.vercel.app/admin',
    });
    expect(response.headers.get('location')).toBe(`${origin}/dashboard`);
  });
});
