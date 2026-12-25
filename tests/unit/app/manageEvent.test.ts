import { beforeEach, describe, expect, it, vi } from 'vitest';

const insert = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  // The real one throws to stop the action, and code after it relies on that.
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock('@/lib/server/supabase', () => ({
  createUserClient: () =>
    Promise.resolve({
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'owner-1' } } }) },
      from: () => ({
        insert: (row: unknown) => {
          insert(row);
          return {
            select: () => ({
              single: () => Promise.resolve({ data: { id: 'event-1' }, error: null }),
            }),
          };
        },
      }),
    }),
}));

const { createEventAction } = await import('@/app/actions/manageEvent');

const IDLE = { status: 'idle', message: '', fieldErrors: {} } as const;

function eventForm(links: Record<string, string>): FormData {
  const form = new FormData();
  const fields = {
    title: 'החתונה',
    hostsNames: 'משפחת לוי',
    honoreeDisplayName: 'נועה ואיתי',
    eventDate: '2027-02-08',
    eventType: 'wedding',
    venueName: 'אולמי הגן',
    address: 'הרצל 12',
    ...links,
  };
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}

/**
 * A link the site will not publish used to be dropped without a word: the event was saved,
 * the page said so, and the host found out from a guest that there was no Waze button.
 */
describe('links on the event form', () => {
  beforeEach(() => insert.mockClear());

  it.each([
    ['wazeUrl', 'waze_url', 'waze.com/ul/hsv8'],
    ['googleMapsUrl', 'google_maps_url', 'http://maps.google.com/?q=1'],
    ['giftUrl', 'gift_url', 'javascript:alert(1)'],
  ])(
    'refuses %s without https, and gives the text back to correct',
    async (field, column, text) => {
      const result = await createEventAction(IDLE, eventForm({ [field]: text }));

      expect(result.fieldErrors).toEqual({ [field]: expect.stringContaining('https://') });
      expect(result.values).toMatchObject({ [column]: text });
      expect(insert).not.toHaveBeenCalled();
    },
  );

  it('saves an https link, and an empty one as no link', async () => {
    const form = eventForm({ wazeUrl: ' https://waze.com/ul/hsv8 ', giftUrl: '' });

    await expect(createEventAction(IDLE, form)).rejects.toThrow('redirect:/dashboard/events/');

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ waze_url: 'https://waze.com/ul/hsv8', gift_url: null }),
    );
  });
});

describe('the date and the type of a new event', () => {
  beforeEach(() => insert.mockClear());

  it.each([
    ['eventDate', { eventDate: '2020-02-08' }, 'כבר עבר'],
    ['eventDate', { eventDate: '' }, 'יש לבחור תאריך'],
    ['eventType', { eventType: '' }, 'יש לבחור סוג אירוע'],
  ])('asks again for %s', async (field, given, message) => {
    const state = await createEventAction(IDLE, eventForm(given));

    expect(state.fieldErrors[field]).toContain(message);
    expect(insert).not.toHaveBeenCalled();
    if (field === 'eventType') expect(state.values).not.toHaveProperty('event_type');
  });
});
