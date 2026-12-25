import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase, formOf } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/server/supabase', () => ({ createUserClient: () => Promise.resolve(db.client) }));
vi.mock('@/app/_lib/eventLicenses', () => ({
  getEventLicense: () => Promise.resolve({ plan: 'pro', status: 'active' }),
}));

const {
  autoSeatGuestsAction,
  restoreSeatingSnapshotAction,
  saveProGuestSeatingAction,
  saveProTablesAction,
  saveSeatingSnapshotAction,
} = await import('@/app/actions/manageProSeating');

const IDLE = { status: 'idle', message: '' } as const;

const table = (id: string, name: string, capacity = 10) => ({
  id,
  name,
  capacity,
  event_id: 'e1',
  shape: 'round',
  zone: null,
  notes: null,
  sort_order: Number(id.slice(1)),
});

const guest = (id: string, values: Record<string, unknown> = {}) => ({
  id,
  event_id: 'e1',
  is_active: true,
  full_name: id,
  phone_normalized: `+9725${id}`,
  party_size: 1,
  table_id: null,
  table_name: null,
  seat_number: null,
  seating_group: null,
  family_side: null,
  meal_preference: null,
  accessibility_needs: null,
  seating_priority: 0,
  seat_locked: false,
  ...values,
});

function setUp(tables: Record<string, unknown>[], guests: Record<string, unknown>[]) {
  db = fakeSupabase({
    events: [{ id: 'e1', created_at: '2026-12-01T00:00:00Z' }],
    event_seating_tables: tables,
    guests,
    rsvps: [],
  });
}

beforeEach(() => setUp([table('t1', 'חברים'), table('t2', 'משפחה')], []));

const tablesForm = (rows: readonly (readonly [string, string])[]) =>
  formOf({
    eventId: 'e1',
    tableId: rows.map(([id]) => id),
    tableName: rows.map(([, name]) => name),
    tableShape: rows.map(() => 'round'),
    tableCapacity: rows.map(() => '10'),
    tableZone: rows.map(() => ''),
    tableNotes: rows.map(() => ''),
  });

const seatingForm = (rows: readonly (readonly [string, string, string?])[]) =>
  formOf({
    eventId: 'e1',
    guestId: rows.map(([id]) => id),
    guestTableId: rows.map(([, tableId]) => tableId),
    guestMeal: rows.map(([, , meal = '']) => meal),
    guestSeatNumber: rows.map(() => ''),
    guestGroup: rows.map(() => ''),
    guestAccessibility: rows.map(() => ''),
    guestPriority: rows.map(() => '0'),
    guestLocked: rows.map(() => 'false'),
  });

const guestWrites = () => db.writes.filter((write) => write.table === 'guests');

describe('the tables', () => {
  beforeEach(() =>
    setUp(
      [table('t1', 'חברים'), table('t2', 'משפחה')],
      [
        guest('ruth', { table_id: 't1', table_name: 'חברים', seat_number: '3' }),
        guest('gad', { table_id: 't2', table_name: 'משפחה' }),
      ],
    ),
  );

  it('carry a new name through to the people seated at them', async () => {
    const form = tablesForm([
      ['t1', 'חברים מהצבא'],
      ['t2', 'משפחה'],
    ]);

    expect((await saveProTablesAction(IDLE, form)).status).toBe('success');
    expect(db.row('guests', 'ruth')).toMatchObject({ table_id: 't1', table_name: 'חברים מהצבא' });
    // The table whose name stayed is nobody's news.
    expect(guestWrites()).toHaveLength(1);
  });

  it('free their guests before they are removed', async () => {
    const form = tablesForm([
      ['t1', ''],
      ['t2', 'משפחה'],
      ['', 'עבודה'],
    ]);

    expect((await saveProTablesAction(IDLE, form)).message).toBe('נשמרו 2 שולחנות ונמחקו 1.');
    expect(db.row('guests', 'ruth')).toMatchObject({
      table_id: null,
      table_name: null,
      seat_number: null,
    });
    expect(db.rows('event_seating_tables').map((row) => row['name'])).toEqual(['משפחה', 'עבודה']);
  });

  it('stay when their guests could not be freed', async () => {
    db.refuse('update', 'guests');

    expect((await saveProTablesAction(IDLE, tablesForm([['t1', '']]))).status).toBe('error');
    expect(db.row('event_seating_tables', 't1')).toBeDefined();
  });
});

describe('the guest list of the studio', () => {
  beforeEach(() =>
    setUp(
      [table('t1', 'חברים')],
      [guest('ruth'), guest('gad'), guest('typed', { table_name: 'שולחן כבוד' })],
    ),
  );

  it('writes the guests who changed and nobody else', async () => {
    const form = seatingForm([
      ['ruth', 't1', 'טבעוני'],
      ['gad', ''],
      ['typed', ''],
      ['removed-meanwhile', ''],
    ]);

    expect((await saveProGuestSeatingAction(IDLE, form)).message).toBe(
      'נשמרו פרטי ההושבה של מוזמן אחד.',
    );
    expect(guestWrites().flatMap((write) => write.ids)).toEqual(['ruth']);
    expect(db.row('guests', 'ruth')).toMatchObject({
      table_name: 'חברים',
      meal_preference: 'טבעוני',
    });
    // Typed on the guest list, with no table of the studio's behind it.
    expect(db.row('guests', 'typed')).toMatchObject({ table_name: 'שולחן כבוד' });
  });

  it('counts them, says when there were none, and refuses a table of another event', async () => {
    const both = seatingForm([
      ['ruth', 't1'],
      ['gad', 't1'],
    ]);
    expect((await saveProGuestSeatingAction(IDLE, both)).message).toContain('2 מוזמנים');
    expect((await saveProGuestSeatingAction(IDLE, both)).message).toBe('לא היו שינויים לשמור.');

    const foreign = seatingForm([['ruth', 'someone-elses']]);
    expect((await saveProGuestSeatingAction(IDLE, foreign)).status).toBe('error');
  });

  it('says so when a change was not saved', async () => {
    db.refuse('update', 'guests');
    expect((await saveProGuestSeatingAction(IDLE, seatingForm([['ruth', 't1']]))).status).toBe(
      'error',
    );
  });
});

describe('automatic seating', () => {
  const seat = () => autoSeatGuestsAction(IDLE, formOf({ eventId: 'e1' }));

  it('leaves out whoever answered that they are not coming, by either door', async () => {
    setUp(
      [table('t1', 'חברים')],
      [
        guest('coming'),
        guest('personal', { table_id: 't1', table_name: 'חברים' }),
        guest('public'),
        guest('kept', { table_id: 't1', table_name: 'חברים', seat_locked: true }),
      ],
    );
    const no = { event_id: 'e1', attendance_status: 'not_attending' };
    db.rows('rsvps').push(
      { id: 'r1', guest_id: 'personal', phone_normalized: 'old number', ...no },
      { id: 'r2', guest_id: null, phone_normalized: '+9725public', ...no },
      { id: 'r3', guest_id: 'kept', phone_normalized: '+9725kept', ...no },
    );

    const result = await seat();

    expect(result.details).toEqual(['2 מוזמנים שהשיבו שלא יגיעו לא שובצו.']);
    expect(db.row('guests', 'coming')).toMatchObject({ table_id: 't1', table_name: 'חברים' });
    expect(db.row('guests', 'personal')).toMatchObject({ table_id: null, table_name: null });
    expect(db.row('guests', 'public')).toMatchObject({ table_id: null });
    // The host locked this place, whatever the reply.
    expect(db.row('guests', 'kept')).toMatchObject({ table_id: 't1' });
  });

  it('reaches every guest of an event larger than one request returns', async () => {
    const guests = Array.from({ length: 1_200 }, (_, index) =>
      guest(`g${String(index).padStart(4, '0')}`),
    );
    setUp(
      Array.from({ length: 12 }, (_, index) => table(`t${index + 1}`, `שולחן ${index + 1}`, 100)),
      guests,
    );

    expect((await seat()).message).toContain('1200');
    expect(db.rows('guests').filter((row) => row['table_id'] === null)).toEqual([]);
    // One request for each hundred guests, where there used to be one for each guest.
    expect(guestWrites().length).toBeLessThanOrEqual(24);
  });

  it('gives a family the chairs it answered for, and not the ones it was invited to', async () => {
    setUp(
      [table('t1', 'חברים', 4)],
      [guest('six', { party_size: 6 }), guest('two', { party_size: 2 })],
    );
    db.rows('rsvps').push({
      id: 'r1',
      event_id: 'e1',
      guest_id: 'six',
      phone_normalized: '+9725six',
      attendance_status: 'attending',
      adults_count: 2,
      children_count: 0,
      babies_count: 0,
    });

    expect((await seat()).details).toEqual([]);
    expect(db.rows('guests').map((row) => row['table_id'])).toEqual(['t1', 't1']);
  });

  it('asks for a table first, and reports a refusal', async () => {
    setUp([], [guest('ruth')]);
    expect((await seat()).message).toContain('שולחן אחד');

    setUp([table('t1', 'חברים')], [guest('ruth')]);
    db.refuse('update', 'guests');
    expect((await seat()).status).toBe('error');
  });
});

describe('restore points', () => {
  const save = () =>
    saveSeatingSnapshotAction(IDLE, formOf({ eventId: 'e1', snapshotLabel: 'לאולם' }));
  const restore = (id = String(db.rows('event_seating_snapshots')[0]!['id'])) =>
    restoreSeatingSnapshotAction(IDLE, formOf({ eventId: 'e1', snapshotId: id }));
  const seated = (id: string) => {
    const row = db.row('guests', id)!;
    return [row['table_id'], row['table_name'], row['seat_number'], row['seat_locked']];
  };

  beforeEach(async () => {
    setUp(
      [table('t1', 'חברים'), table('t2', 'משפחה')],
      [
        guest('ruth', { table_id: 't1', table_name: 'חברים', seat_number: '3', seat_locked: true }),
        guest('gad', { table_id: 't2', table_name: 'משפחה' }),
        guest('noa'),
      ],
    );
    await save();
  });

  it('keep the places and not the people’s details', () => {
    const layout = JSON.stringify(db.rows('event_seating_snapshots')[0]!['layout']);
    expect(layout).toContain('"seat_number":"3"');
    expect(layout).not.toMatch(/full_name|phone/);
  });

  it('bring back tables that traded names, were removed or were added since', async () => {
    // t1 took the name of t2, which was removed; t3 is new, and so is one guest.
    db.rows('event_seating_tables').splice(1, 1, table('t3', 'חדש'));
    Object.assign(db.row('event_seating_tables', 't1')!, { name: 'משפחה', capacity: 4 });
    Object.assign(db.row('guests', 'ruth')!, { table_name: 'משפחה', seat_locked: false });
    Object.assign(db.row('guests', 'gad')!, { table_id: 't3', table_name: 'חדש' });
    Object.assign(db.row('guests', 'noa')!, { table_id: 't3', table_name: 'חדש' });
    db.rows('guests').push(guest('late', { table_id: 't1', table_name: 'משפחה' }));

    const result = await restore();

    expect(result.status).toBe('success');
    expect(result.message).toContain('„לאולם” שוחזר');
    expect(result.details).toEqual([
      'מוזמן אחד נוסף לרשימה אחרי שהסידור נשמר, ולכן מקומו לא שונה.',
    ]);
    const tables = db.rows('event_seating_tables');
    expect(tables.map((row) => [row['id'], row['name'], row['capacity']]).sort()).toEqual([
      ['t1', 'חברים', 10],
      ['t2', 'משפחה', 10],
    ]);
    expect(seated('ruth')).toEqual(['t1', 'חברים', '3', true]);
    expect(seated('gad')).toEqual(['t2', 'משפחה', null, false]);
    expect(seated('noa')).toEqual([null, null, null, false]);
  });

  it('can be undone, because the arrangement of the moment is saved first', async () => {
    Object.assign(db.row('guests', 'noa')!, { table_id: 't2', table_name: 'משפחה' });
    await restore();
    expect(seated('noa')[0]).toBeNull();

    const [, before] = db.rows('event_seating_snapshots');
    expect(before!['label']).toContain('לפני שחזור');
    await restore(String(before!['id']));
    expect(seated('noa')).toEqual(['t2', 'משפחה', null, false]);
  });

  it('change nothing when there is none by that name, or no way back could be saved', async () => {
    expect((await restore('someone-elses')).message).toBe('נקודת השחזור לא נמצאה.');

    const writes = db.writes.length;
    db.refuse('insert', 'event_seating_snapshots');
    expect((await restore()).message).toContain('דבר לא שונה');
    expect((await save()).status).toBe('error');
    expect(db.writes).toHaveLength(writes);
  });

  it.each([
    ['update', 'guests'],
    ['delete', 'event_seating_tables'],
    ['update', 'event_seating_tables'],
    ['upsert', 'event_seating_tables'],
  ] as const)('say so when the %s of %s was refused half way', async (kind, name) => {
    db.rows('event_seating_tables').push(table('t3', 'חדש'));
    db.row('event_seating_tables', 't1')!['name'] = 'אחר';
    db.row('guests', 'noa')!['table_id'] = 't3';
    db.refuse(kind, name);

    expect((await restore()).message).toContain('השחזור נעצר באמצע');
  });
});
