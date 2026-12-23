import { describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/auth/google/preview/route';
import { previewReturnAddresses, previewReturnTarget } from '@/lib/previewSignIn';

const main = 'arrival-confirmations.vercel.app';
const build = 'arrival-confirmations-abc-team.vercel.app';
const branch = 'arrival-confirmations-git-fix-team.vercel.app';
const env = {
  PREVIEW_SIGN_IN_SECRET: 'unit-test-value',
  VERCEL_PROJECT_PRODUCTION_URL: main,
  VERCEL_URL: build,
  VERCEL_BRANCH_URL: branch,
};
const login = `https://${main}/login?error=auth`;

describe('sign-in from a preview', () => {
  it('returns through the main site to the host it started from, with the code', () => {
    const addresses = previewReturnAddresses(env);
    expect(Object.keys(addresses)).toEqual([build, branch]);
    for (const [host, address] of Object.entries(addresses)) {
      expect(new URL(address).host).toBe(main);
      expect(previewReturnTarget(`${address}&locale=en&code=abc`, env)).toBe(
        `https://${host}/auth/google/callback?locale=en&code=abc`,
      );
    }
  });

  it('never passes a sign-in to a host that our deployments did not sign', () => {
    const url = new URL(previewReturnAddresses(env)[build]!);
    url.searchParams.set('host', 'arrival-confirmations-evil-team.vercel.app');
    expect(previewReturnTarget(`${url.href}&code=abc`, env)).toBe(login);
    url.searchParams.set('sig', 'short');
    expect(previewReturnTarget(url.href, env)).toBe(login);
    expect(previewReturnTarget(`https://${main}/auth/google/preview?code=abc`, env)).toBe(login);
  });

  it('does nothing without the secret, outside Vercel, or on the main address', () => {
    const address = previewReturnAddresses(env)[build]!;
    expect(previewReturnTarget(address, {})).toBe(login);
    expect(previewReturnAddresses({ ...env, PREVIEW_SIGN_IN_SECRET: '' })).toEqual({});
    expect(previewReturnAddresses({ PREVIEW_SIGN_IN_SECRET: 'x' })).toEqual({});
    expect(
      previewReturnAddresses({ ...env, VERCEL_URL: main, VERCEL_BRANCH_URL: undefined }),
    ).toEqual({});
  });

  it('answers with a redirect that is not cached', () => {
    vi.stubEnv('PREVIEW_SIGN_IN_SECRET', env.PREVIEW_SIGN_IN_SECRET);
    const response = GET(new Request(`${previewReturnAddresses(env)[branch]!}&code=abc`));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `https://${branch}/auth/google/callback?code=abc`,
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    vi.unstubAllEnvs();
  });
});
