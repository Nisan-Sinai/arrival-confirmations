import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PLATFORM_OWNER_EMAIL } from '@/app/_lib/platformAdmin';

import { fakeSupabase, formOf, redirectOf } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/server/supabase', () => ({
  createUserClient: () => Promise.resolve(db.client),
  createPrivilegedClient: () => db.client,
}));

const { adminSaveGuestAction } = await import('@/app/actions/manageAdminCustomerEvent');
const { requirePlatformOwner } = await import('@/app/_lib/platformAdmin');

const OWNER = {
  id: 'owner',
  email: PLATFORM_OWNER_EMAIL.toUpperCase(),
  email_confirmed_at: '2026-01-01T00:00:00Z',
};

function signIn(user: Record<string, unknown> | null) {
  db = fakeSupabase(
    {
      events: [{ id: 'e1' }],
      guests: [
        {
          id: 'ruth',
          event_id: 'e1',
          phone_normalized: '+972501112222',
          is_active: true,
          notes: 'צמחונית',
        },
      ],
      audit_logs: [],
    },
    user,
  );
}

const save = () =>
  adminSaveGuestAction(formOf({ eventId: 'e1', fullName: 'רות לוי', phone: '0501112222' }));

describe('a guest saved from the platform’s own pages', () => {
  beforeEach(() => signIn(OWNER));

  it('is merged into the one on the list, details kept, and put on record', async () => {
    expect(await redirectOf(save())).toContain('/admin/events/e1?saved=');
    expect(db.row('guests', 'ruth')).toMatchObject({ full_name: 'רות לוי', notes: 'צמחונית' });
    expect(db.rows('audit_logs')[0]).toMatchObject({ action: 'admin_guest_merged' });
  });

  it.each([
    ['nobody', null],
    ['a host', { ...OWNER, email: 'host@example.com' }],
    ['the owner’s address, never confirmed', { ...OWNER, email_confirmed_at: null }],
  ])('is refused to %s', async (_who, user) => {
    signIn(user);

    await expect(save()).rejects.toThrow('Unauthorized');
    expect(await redirectOf(requirePlatformOwner())).toBe('/dashboard');
    expect(db.writes).toEqual([]);
  });

  it('lets the owner in', async () => {
    expect((await requirePlatformOwner()).id).toBe('owner');
  });
});
