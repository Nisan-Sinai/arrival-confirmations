import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ user: null as unknown, aal: 'aal1' }));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/server/supabase', () => ({
  createUserClient: () =>
    Promise.resolve({
      auth: {
        getUser: () => Promise.resolve({ data: { user: session.user } }),
        getClaims: () => Promise.resolve({ data: { claims: { aal: session.aal } } }),
      },
    }),
}));

const { assertPlatformOwner, isPlatformOwner, PLATFORM_OWNER_EMAIL, requirePlatformOwner } =
  await import('@/app/_lib/platformAdmin');

const confirmed = '2026-01-01T00:00:00Z';
const owner = { id: 'owner', email: PLATFORM_OWNER_EMAIL, email_confirmed_at: confirmed };
const withFactor = (status: string) => ({ ...owner, factors: [{ id: 'f1', status }] });

describe('who runs the platform', () => {
  it('is the owner’s address, once it was shown to be theirs', () => {
    expect(
      isPlatformOwner({ email: PLATFORM_OWNER_EMAIL.toUpperCase(), email_confirmed_at: confirmed }),
    ).toBe(true);
    expect(isPlatformOwner({ email: PLATFORM_OWNER_EMAIL })).toBe(false);
    expect(isPlatformOwner({ email: 'dana@example.com', email_confirmed_at: confirmed })).toBe(
      false,
    );
    expect(isPlatformOwner({ email_confirmed_at: confirmed })).toBe(false);
  });
});

describe('the second step in front of the admin area', () => {
  beforeEach(() => {
    session.aal = 'aal1';
  });

  it('asks nothing of an owner who never turned it on', async () => {
    for (const user of [owner, withFactor('unverified')]) {
      session.user = user;
      await expect(requirePlatformOwner()).resolves.toBe(user);
      await expect(assertPlatformOwner()).resolves.toBe(user);
    }
  });

  it('lets nothing through on the password alone once it is on', async () => {
    session.user = withFactor('verified');
    await expect(requirePlatformOwner()).rejects.toThrow('redirect:/two-step');
    await expect(assertPlatformOwner()).rejects.toThrow('Unauthorized');
  });

  it('opens once the session has given its code', async () => {
    session.user = withFactor('verified');
    session.aal = 'aal2';
    await expect(requirePlatformOwner()).resolves.toBe(session.user);
    await expect(assertPlatformOwner()).resolves.toBe(session.user);
  });

  it('sends anyone else to their own events, with or without a code', async () => {
    session.aal = 'aal2';
    for (const user of [null, { ...withFactor('verified'), email: 'dana@example.com' }]) {
      session.user = user;
      await expect(requirePlatformOwner()).rejects.toThrow('redirect:/dashboard');
      await expect(assertPlatformOwner()).rejects.toThrow('Unauthorized');
    }
  });
});
