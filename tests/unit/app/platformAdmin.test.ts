import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/supabase', () => ({ createUserClient: vi.fn() }));

const { isPlatformOwner, PLATFORM_OWNER_EMAIL } = await import('@/app/_lib/platformAdmin');

describe('who runs the platform', () => {
  const confirmed = '2026-01-01T00:00:00Z';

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
