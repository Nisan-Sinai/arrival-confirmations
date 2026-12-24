import { beforeEach, describe, expect, it, vi } from 'vitest';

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

const { saveGuestAction, importPhoneContactsAction, importGuestFileAction } =
  await import('@/app/actions/manageGuests');

const RUTH = {
  id: 'ruth',
  event_id: 'e1',
  full_name: 'רות לוי',
  phone: '050-111-2222',
  phone_normalized: '+972501112222',
  party_size: 4,
  email: 'ruth@example.com',
  table_name: 'חברים',
  table_id: 't1',
  seat_number: '3',
  notes: 'צמחונית',
  is_active: true,
  checked_in_at: '2026-12-01T10:00:00Z',
};

beforeEach(() => {
  db = fakeSupabase({
    events: [{ id: 'e1' }],
    event_seating_tables: [
      { id: 't1', event_id: 'e1', name: 'חברים' },
      { id: 't2', event_id: 'e1', name: 'משפחה ' },
    ],
    guests: [{ ...RUTH }],
  });
});

const guest = (fields: Record<string, string>) =>
  formOf({ eventId: 'e1', fullName: 'גד כהן', phone: '0523334444', ...fields });

describe('one guest, by hand', () => {
  it('adds a guest and finds the studio table behind the name', async () => {
    const path = await redirectOf(saveGuestAction(guest({ tableName: 'משפחה', partySize: '2' })));

    expect(path).toContain('saved=guest-added');
    expect(db.rows('guests')[1]).toMatchObject({
      full_name: 'גד כהן',
      phone_normalized: '+972523334444',
      party_size: 2,
      table_name: 'משפחה',
      table_id: 't2',
      import_source: 'manual',
    });
  });

  it('keeps the table that was typed even when the studio cannot be asked about it', async () => {
    db.refuse('select', 'event_seating_tables');
    await redirectOf(saveGuestAction(guest({ tableName: 'משפחה' })));

    expect(db.rows('guests')[1]).toMatchObject({ table_name: 'משפחה', table_id: null });
  });

  it('keeps what the form left empty when the number is already on the list', async () => {
    const form = guest({ fullName: 'רות ומשה לוי', phone: '+972 50 111 2222', partySize: '5' });

    expect(await redirectOf(saveGuestAction(form))).toContain('saved=guest-merged');
    expect(db.rows('guests')).toHaveLength(1);
    expect(db.row('guests', 'ruth')).toMatchObject({
      full_name: 'רות ומשה לוי',
      party_size: 5,
      email: 'ruth@example.com',
      table_name: 'חברים',
      table_id: 't1',
      seat_number: '3',
      notes: 'צמחונית',
      checked_in_at: RUTH.checked_in_at,
    });
  });

  it('takes the new details over the old ones when it does have them', async () => {
    const details = { email: 'new@example.com', tableName: '12', seatNumber: '1', notes: 'כשר' };
    await redirectOf(saveGuestAction(guest({ phone: '0501112222', ...details })));

    expect(db.row('guests', 'ruth')).toMatchObject({
      email: 'new@example.com',
      table_name: '12',
      // Not a table of the studio's, so no seat is held at the one they came from.
      table_id: null,
      seat_number: '1',
      notes: 'כשר',
    });
  });

  it('brings back a guest who was taken off the list, not yet arrived', async () => {
    db.row('guests', 'ruth')!['is_active'] = false;

    const path = await redirectOf(saveGuestAction(guest({ phone: '0501112222' })));

    expect(path).toContain('saved=guest-added');
    expect(db.row('guests', 'ruth')).toMatchObject({
      is_active: true,
      checked_in_at: null,
      notes: null,
    });
  });

  it('empties a field the host emptied while editing', async () => {
    const form = guest({ guestId: 'ruth', fullName: 'רות לוי', phone: '0501112222', notes: ' ' });

    expect(await redirectOf(saveGuestAction(form))).toContain('saved=guest-updated');
    expect(db.row('guests', 'ruth')).toMatchObject({ notes: null, table_name: null });
    expect(db.row('guests', 'ruth')).toMatchObject({ checked_in_at: RUTH.checked_in_at });
  });

  it.each([
    [{ fullName: 'א' }, 'guest-fields'],
    [{ fullName: '' }, 'guest-fields'],
    [{ phone: '' }, 'guest-fields'],
    [{ partySize: '51' }, 'guest-fields'],
    [{ partySize: '0' }, 'guest-fields'],
    [{ partySize: '1.5' }, 'guest-fields'],
    [{ email: 'dana@home' }, 'guest-email'],
    [{ phone: '12345' }, 'guest-phone'],
  ])('refuses %o with %s, before the database does', async (fields, error) => {
    expect(await redirectOf(saveGuestAction(guest(fields)))).toContain(`error=${error}`);
    expect(db.writes).toEqual([]);
  });

  it('names the guest whose edit was refused, and will not take another one’s number', async () => {
    db.rows('guests').push({ ...RUTH, id: 'gad', phone_normalized: '+972523334444' });

    const path = await redirectOf(saveGuestAction(guest({ guestId: 'ruth' })));

    expect(path).toContain('error=guest-duplicate');
    expect(path).toContain('guest=ruth');
  });

  it('says so when the database refuses', async () => {
    db.refuse('insert', 'guests');
    expect(await redirectOf(saveGuestAction(guest({})))).toContain('error=guest-save');
  });
});

describe('a list from the phone, or pasted', () => {
  const paste = (pastedContacts: string) =>
    importPhoneContactsAction(formOf({ eventId: 'e1', pastedContacts }));

  it('adds the new ones without setting the others back to one person', async () => {
    const path = await redirectOf(
      paste('רות לוי 050-1112222\nגד כהן, 052-333-4444\nשורה בלי מספר'),
    );

    expect(path).toContain('saved=contacts');
    expect(path).toContain('count=2');
    expect(path).toContain('skipped=1');
    expect(db.row('guests', 'ruth')).toMatchObject({ party_size: 4, table_id: 't1' });
    expect(db.rows('guests')[1]).toMatchObject({ full_name: 'גד כהן' });
  });

  it('prefers the contacts picked on the phone, and passes over the ones it cannot use', async () => {
    const contactsJson = JSON.stringify([
      { name: 'גד כהן', phone: '052-3334444' },
      { name: '', phone: '0501234567' },
      { phone: '0501234567' },
      { name: 'בלי מספר' },
      'לא איש קשר',
      null,
    ]);
    const path = await redirectOf(
      importPhoneContactsAction(formOf({ eventId: 'e1', contactsJson, pastedContacts: 'x' })),
    );

    expect(path).toContain('count=1');
    expect(db.rows('guests')[1]).toMatchObject({ import_source: 'phone_contacts' });
  });

  it.each([
    [{}, 'contacts-empty'],
    [{ contactsJson: '{not json', pastedContacts: '' }, 'contacts-empty'],
    [{ contactsJson: '{"name":"א"}' }, 'contacts-empty'],
    [{ contactsJson: '[{"name":"דודה","phone":"+1 212 555 0100"}]' }, 'contacts-invalid'],
    [{ pastedContacts: 'רק מילים' }, 'contacts-none'],
    [{ pastedContacts: 'דנה +1 212 555 0100' }, 'contacts-'],
  ])('explains %o', async (fields, error) => {
    const form = formOf({ eventId: 'e1', ...fields });
    expect(await redirectOf(importPhoneContactsAction(form))).toContain(`error=${error}`);
    expect(db.writes).toEqual([]);
  });
});

describe('a list from a file', () => {
  const upload = (csv: string) =>
    importGuestFileAction(formOf({ eventId: 'e1', guestFile: new File([csv], 'guests.csv') }));

  it('takes names and numbers, and leaves what is known about a guest alone', async () => {
    const path = await redirectOf(upload('שם,טלפון,שולחן\nרות לוי-כץ,0501112222,משפחה\n'));

    expect(path).toContain('saved=file');
    expect(db.row('guests', 'ruth')).toMatchObject({
      full_name: 'רות לוי-כץ',
      party_size: 4,
      notes: 'צמחונית',
      table_id: 't1',
    });
  });

  it.each([
    ['אבא,אמא\n1,2\n', 'file-columns'],
    ['שם,טלפון\n,\n', 'file-rows'],
  ])('says what is wrong with %j', async (csv, error) => {
    expect(await redirectOf(upload(csv))).toContain(`error=${error}`);
  });
});
