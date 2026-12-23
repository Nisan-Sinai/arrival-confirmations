import { beforeEach, describe, expect, it, vi } from 'vitest';

const update = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  // The real one throws to stop the action, and code after it relies on that.
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/app/_lib/platformAdmin', () => ({
  assertPlatformOwner: () => Promise.resolve({ id: 'admin-1' }),
}));
vi.mock('@/lib/server/supabase', () => ({
  createPrivilegedClient: () => ({
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
      update: (row: unknown) => {
        update(row);
        return {
          eq: () => ({ select: () => Promise.resolve({ data: [{ id: 'event-1' }], error: null }) }),
        };
      },
    }),
  }),
  createUserClient: vi.fn(),
}));

const { adminSaveGuestAction, adminUpdateCustomerEventAction } =
  await import('@/app/actions/manageAdminCustomerEvent');
const { saveGuestAction } = await import('@/app/actions/manageGuests');

const IDLE = { status: 'idle', message: '', fieldErrors: {} } as const;

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const EVENT = {
  eventId: 'event-1',
  title: 'החתונה',
  hostsNames: 'משפחת לוי',
  honoreeDisplayName: 'נועה ואיתי',
  eventDate: '2027-02-08',
  eventType: 'wedding',
  venueName: 'אולמי הגן',
  address: 'הרצל 12',
};

describe('the platform admin editing a customer event', () => {
  beforeEach(() => update.mockClear());

  it("refuses a link without https instead of clearing the customer's button", async () => {
    const result = await adminUpdateCustomerEventAction(
      IDLE,
      form({ ...EVENT, wazeUrl: 'waze.com/ul/hsv8' }),
    );

    expect(result.fieldErrors).toEqual({ wazeUrl: expect.stringContaining('https://') });
    expect(result.values).toMatchObject({ waze_url: 'waze.com/ul/hsv8' });
    expect(update).not.toHaveBeenCalled();
  });

  it('saves an https link, and an empty one as no link', async () => {
    await expect(
      adminUpdateCustomerEventAction(
        IDLE,
        form({ ...EVENT, wazeUrl: 'https://waze.com/ul/hsv8', giftUrl: ' ' }),
      ),
    ).rejects.toThrow('redirect:/admin/events/event-1?saved=event');

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ waze_url: 'https://waze.com/ul/hsv8', gift_url: null }),
    );
  });
});

/** The page opens the row of a refused edit, and the empty form after a refused addition. */
describe.each([
  ['the host', saveGuestAction, '/dashboard/events/event-1/guests'],
  ['the platform admin', adminSaveGuestAction, '/admin/events/event-1'],
])('a guest refused for %s', (_who, save, path) => {
  const incomplete = { eventId: 'event-1', fullName: 'דוד כהן', phone: '' };

  it('names the guest when it was an edit', async () => {
    await expect(save(form({ ...incomplete, guestId: 'g7' }))).rejects.toThrow(
      `redirect:${path}?error=guest-fields&guest=g7`,
    );
  });

  it('names nobody when it was a new one', async () => {
    await expect(save(form(incomplete))).rejects.toThrow(
      new Error(`redirect:${path}?error=guest-fields`),
    );
  });
});
