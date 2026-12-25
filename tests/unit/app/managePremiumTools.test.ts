import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase, formOf } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/server/supabase', () => ({ createUserClient: () => Promise.resolve(db.client) }));
vi.mock('@/app/_lib/eventLicenses', async (original) => ({
  ...(await original<typeof import('@/app/_lib/eventLicenses')>()),
  getEventLicense: () => Promise.resolve({ plan: 'premium', status: 'active' }),
}));

const { importGuestsAction, saveBrandingAction, saveSeatingAction } =
  await import('@/app/actions/managePremiumTools');

const IDLE = { status: 'idle', message: '' } as const;

const guest = (id: string, phone: string, values: Record<string, unknown> = {}) => ({
  id,
  event_id: 'e1',
  is_active: true,
  phone_normalized: phone,
  party_size: 4,
  table_name: null,
  table_id: null,
  seat_number: null,
  ...values,
});

beforeEach(() => {
  db = fakeSupabase({
    events: [{ id: 'e1', created_at: '2026-12-01T00:00:00Z' }],
    event_seating_tables: [{ id: 't1', event_id: 'e1', name: 'משפחה' }],
    guests: [
      guest('ruth', '+972501112222', { meal_preference: 'טבעוני', notes: 'באיחור' }),
      guest('gad', '+972523334444', { table_name: 'עבודה' }),
    ],
  });
});

describe('the full import', () => {
  const upload = (csv: string) =>
    importGuestsAction(IDLE, formOf({ eventId: 'e1', guestFile: new File([csv], 'guests.csv') }));

  it('changes what the file has a column for, and nothing else', async () => {
    const result = await upload(
      'שם,טלפון,שולחן,מייל\nרות לוי,0501112222,משפחה,ruth@home\nבלי מספר,,,\nגד,0523334444,,\n',
    );

    expect(result.message).toBe('יובאו 2 מוזמנים בהצלחה. 1 שורות ללא שם או טלפון תקין לא יובאו.');
    expect(db.row('guests', 'ruth')).toMatchObject({
      table_name: 'משפחה',
      table_id: 't1',
      party_size: 4,
      meal_preference: 'טבעוני',
      notes: 'באיחור',
      // Refused by the column's own check, and it took the whole file down with it.
      email: null,
    });
  });

  it('does not touch the seating when the file does not mention it', async () => {
    await upload('שם,טלפון,כמות\nגד כהן,0523334444,2\n');

    expect(db.row('guests', 'gad')).toMatchObject({ party_size: 2, table_name: 'עבודה' });
    expect(db.writes.flatMap((write) => Object.keys((write.values as object[])[0]!))).not.toContain(
      'table_id',
    );
  });

  it('reports a file with no usable number, and a refusal of the database', async () => {
    expect(await upload('שם,טלפון\nדודה,+12125550100\n')).toMatchObject({
      status: 'error',
      details: ['דודה: +12125550100'],
    });

    db.refuse('upsert', 'guests');
    expect((await upload('שם,טלפון\nגד,0523334444\n')).message).toContain('נסו שוב');
  });
});

describe('the invitation’s branding', () => {
  it('hands back what was typed along with the reason it was refused', async () => {
    const branding = {
      primaryColor: '#112233',
      accentColor: '#445566',
      logoUrl: 'http://example.com/logo.png',
      invitationStyle: 'modern',
    };
    const result = await saveBrandingAction(IDLE, formOf({ eventId: 'e1', ...branding }));

    expect(result).toMatchObject({ status: 'error', branding });
    expect(db.writes).toEqual([]);
  });
});

describe('the simple seating table', () => {
  it('writes only the guests whose place changed', async () => {
    const form = formOf({
      eventId: 'e1',
      guestId: ['ruth', 'gad', 'removed-meanwhile'],
      tableName: ['3', 'עבודה', '9'],
      seatNumber: ['', '', ''],
    });

    expect((await saveSeatingAction(IDLE, form)).status).toBe('success');
    expect(db.writes.flatMap((write) => write.ids)).toEqual(['ruth']);
  });
});
