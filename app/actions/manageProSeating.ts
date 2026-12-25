'use server';

import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';

import { getEventLicense } from '@/app/_lib/eventLicenses';
import { updateGuestsEach, updateGuestsTogether, type GuestChange } from '@/app/_lib/seatingWrites';
import {
  autoAssignGuests,
  familySideLabel,
  TABLE_SHAPES,
  type ProSeatingGuest,
  type ProSeatingTable,
  type TableShape,
} from '@/lib/proSeating';
import { fetchAllRows } from '@/lib/server/allRows';
import { createUserClient } from '@/lib/server/supabase';
import { linkRepliesToGuests, seatsNeeded } from '@/services/rsvpStats';

export interface ProSeatingState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly details?: readonly string[];
}

interface OwnedProContext {
  readonly db: SupabaseClient;
  readonly eventId: string;
  readonly userId: string;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function valueAt(values: readonly FormDataEntryValue[], index: number): string {
  const value = values[index];
  return typeof value === 'string' ? value.trim() : '';
}

function boundedText(value: string, maxLength: number): string | null {
  const normalized = value.trim();
  return normalized === '' ? null : normalized.slice(0, maxLength);
}

function integer(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function isTableShape(value: string): value is TableShape {
  return TABLE_SHAPES.includes(value as TableShape);
}

async function requireOwnedProEvent(eventId: string): Promise<OwnedProContext | null> {
  if (eventId === '') return null;
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) return null;

  const db = supabase as unknown as SupabaseClient;
  const { data: event } = await db.from('events').select('id').eq('id', eventId).maybeSingle();
  if (event === null) return null;

  const license = await getEventLicense(eventId);
  if (license.plan !== 'pro' || license.status !== 'active') return null;

  return { db, eventId, userId: user.id };
}

function denied(): ProSeatingState {
  return {
    status: 'error',
    message: 'סטודיו ההושבה המתקדם זמין במסלול Pro פעיל בלבד.',
  };
}

function readSeatingGuests({ db, eventId }: OwnedProContext): Promise<Record<string, unknown>[]> {
  return fetchAllRows<Record<string, unknown>>('guests', (from, to) =>
    db
      .from('guests')
      .select(
        'id, full_name, phone_normalized, party_size, table_id, table_name, seat_number, seating_group, family_side, meal_preference, accessibility_needs, seating_priority, seat_locked',
      )
      .eq('event_id', eventId)
      .eq('is_active', true)
      .order('id')
      .range(from, to),
  );
}

function revalidate(eventId: string): void {
  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
}

export async function saveProTablesAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();

  const ids = formData.getAll('tableId');
  const names = formData.getAll('tableName');
  const shapes = formData.getAll('tableShape');
  const capacities = formData.getAll('tableCapacity');
  const zones = formData.getAll('tableZone');
  const notes = formData.getAll('tableNotes');
  const lengths = [names.length, shapes.length, capacities.length, zones.length, notes.length];
  if (lengths.some((length) => length !== ids.length)) {
    return { status: 'error', message: 'נתוני השולחנות אינם תקינים.' };
  }

  const normalizedNames = names
    .map((_, index) => valueAt(names, index).toLocaleLowerCase('he'))
    .filter((name) => name !== '');
  if (new Set(normalizedNames).size !== normalizedNames.length) {
    return { status: 'error', message: 'לכל שולחן חייב להיות שם ייחודי.' };
  }

  // A guest carries the name of their table as well as its id, and the name is what their
  // invitation shows. Both have to follow when a table is renamed or removed.
  const { data: currentTables, error: currentError } = await context.db
    .from('event_seating_tables')
    .select('id, name')
    .eq('event_id', eventId);
  if (currentError) return { status: 'error', message: 'קריאת השולחנות נכשלה.' };
  const currentNames = new Map(
    (currentTables as { id: string; name: string }[]).map((table) => [table.id, table.name]),
  );
  const followTable = async (tableId: string, values: Record<string, null | string>) => {
    const { error } = await context.db
      .from('guests')
      .update(values)
      .eq('event_id', eventId)
      .eq('table_id', tableId);
    return error === null;
  };

  let saved = 0;
  let deleted = 0;
  for (let index = 0; index < ids.length; index += 1) {
    const id = valueAt(ids, index);
    const name = valueAt(names, index).slice(0, 80).trim();
    if (name === '') {
      if (id !== '') {
        const freed = { table_id: null, table_name: null, seat_number: null };
        if (!(await followTable(id, freed))) {
          return { status: 'error', message: 'מחיקת שולחן נכשלה.' };
        }
        const { error } = await context.db
          .from('event_seating_tables')
          .delete()
          .eq('event_id', eventId)
          .eq('id', id);
        if (error) return { status: 'error', message: 'מחיקת שולחן נכשלה.' };
        deleted += 1;
      }
      continue;
    }

    const shapeValue = valueAt(shapes, index);
    const capacity = integer(valueAt(capacities, index), 0);
    if (!isTableShape(shapeValue) || capacity < 1 || capacity > 100) {
      return {
        status: 'error',
        message: `השולחן ${name} מכיל צורה או קיבולת שאינן תקינות.`,
      };
    }

    const payload = {
      event_id: eventId,
      name,
      shape: shapeValue,
      capacity,
      zone: boundedText(valueAt(zones, index), 80),
      notes: boundedText(valueAt(notes, index), 500),
      sort_order: index,
      updated_at: new Date().toISOString(),
    };
    const query =
      id === ''
        ? context.db.from('event_seating_tables').insert(payload)
        : context.db
            .from('event_seating_tables')
            .update(payload)
            .eq('event_id', eventId)
            .eq('id', id);
    const { error } = await query;
    if (error) {
      return {
        status: 'error',
        message: `שמירת השולחן ${name} נכשלה. ודאו שאין שם כפול.`,
      };
    }
    if (id !== '' && currentNames.get(id) !== name) {
      if (!(await followTable(id, { table_name: name }))) {
        return { status: 'error', message: `השם החדש של ${name} לא נשמר אצל המוזמנים.` };
      }
    }
    saved += 1;
  }

  revalidate(eventId);
  return {
    status: 'success',
    message: `נשמרו ${saved} שולחנות${deleted > 0 ? ` ונמחקו ${deleted}` : ''}.`,
  };
}

export async function saveProGuestSeatingAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();

  const guestIds = formData.getAll('guestId');
  const tableIds = formData.getAll('guestTableId');
  const seatNumbers = formData.getAll('guestSeatNumber');
  const groups = formData.getAll('guestGroup');
  const meals = formData.getAll('guestMeal');
  const accessibility = formData.getAll('guestAccessibility');
  const priorities = formData.getAll('guestPriority');
  const locked = formData.getAll('guestLocked');
  const lengths = [
    tableIds.length,
    seatNumbers.length,
    groups.length,
    meals.length,
    accessibility.length,
    priorities.length,
    locked.length,
  ];
  if (lengths.some((length) => length !== guestIds.length)) {
    return { status: 'error', message: 'נתוני המוזמנים אינם תקינים.' };
  }

  const { data: rawTables, error: tablesError } = await context.db
    .from('event_seating_tables')
    .select('id, name')
    .eq('event_id', eventId);
  if (tablesError) return { status: 'error', message: 'קריאת השולחנות נכשלה.' };
  const tableNames = new Map(
    ((rawTables ?? []) as { id: string; name: string }[]).map((table) => [table.id, table.name]),
  );

  const current = new Map(
    (await readSeatingGuests(context)).map((guest) => [String(guest['id']), guest]),
  );
  const changes: GuestChange[] = [];
  for (let index = 0; index < guestIds.length; index += 1) {
    const guestId = valueAt(guestIds, index);
    const tableIdValue = valueAt(tableIds, index);
    const tableId = tableIdValue === '' ? null : tableIdValue;
    if (guestId === '' || (tableId !== null && !tableNames.has(tableId))) {
      return { status: 'error', message: 'נבחר שולחן שאינו שייך לאירוע.' };
    }
    const priority = integer(valueAt(priorities, index), 0);
    if (priority < 0 || priority > 10) {
      return { status: 'error', message: 'עדיפות הושבה חייבת להיות בין 0 ל-10.' };
    }
    const guest = current.get(guestId);
    // Taken off the list since the page was opened.
    if (guest === undefined) continue;

    const values = {
      table_id: tableId,
      // A name with no table of the studio's behind it came from the guest list. It is kept
      // until the host picks a table here.
      table_name:
        tableId !== null
          ? tableNames.get(tableId)
          : guest['table_id'] === null
            ? guest['table_name']
            : null,
      seat_number: boundedText(valueAt(seatNumbers, index), 40),
      seating_group: boundedText(valueAt(groups, index), 120),
      meal_preference: boundedText(valueAt(meals, index), 120),
      accessibility_needs: boundedText(valueAt(accessibility, index), 500),
      seating_priority: priority,
      seat_locked: valueAt(locked, index) === 'true',
    };
    // The form carries every guest it shows, and a host changes three.
    if (Object.entries(values).some(([key, value]) => guest[key] !== value)) {
      changes.push({ id: guestId, values });
    }
  }
  if (!(await updateGuestsEach(context.db, eventId, changes))) {
    return { status: 'error', message: 'שמירת הושבת המוזמנים נכשלה.' };
  }

  revalidate(eventId);
  return {
    status: 'success',
    message:
      changes.length === 0
        ? 'לא היו שינויים לשמור.'
        : changes.length === 1
          ? 'נשמרו פרטי ההושבה של מוזמן אחד.'
          : `נשמרו פרטי ההושבה של ${changes.length} מוזמנים.`,
  };
}

export async function autoSeatGuestsAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();

  const [{ data: rawTables, error: tablesError }, rawGuests, replies] = await Promise.all([
    context.db
      .from('event_seating_tables')
      .select('id, name, shape, capacity, zone, notes, sort_order')
      .eq('event_id', eventId)
      .order('sort_order'),
    readSeatingGuests(context),
    fetchAllRows('replies', (from, to) =>
      context.db
        .from('rsvps')
        .select(
          'id, guest_id, phone_normalized, attendance_status, adults_count, children_count, babies_count',
        )
        .eq('event_id', eventId)
        .order('id')
        .range(from, to),
    ),
  ]);
  if (tablesError) return { status: 'error', message: 'טעינת נתוני ההושבה נכשלה.' };
  const replyByGuest = new Map(
    linkRepliesToGuests(
      replies,
      rawGuests.map((row) => ({
        id: String(row['id']),
        phone_normalized: String(row['phone_normalized']),
      })),
    ).map((reply) => [reply.guest_id, reply]),
  );

  const tables = ((rawTables ?? []) as Record<string, unknown>[]).map(
    (row) =>
      ({
        id: String(row['id']),
        name: String(row['name']),
        shape: row['shape'] as TableShape,
        capacity: Number(row['capacity']),
        zone: typeof row['zone'] === 'string' ? row['zone'] : null,
        notes: typeof row['notes'] === 'string' ? row['notes'] : null,
        sortOrder: Number(row['sort_order']),
      }) satisfies ProSeatingTable,
  );
  if (tables.length === 0) {
    return { status: 'error', message: 'יש ליצור לפחות שולחן אחד לפני הושבה אוטומטית.' };
  }

  const guests = rawGuests.map(
    (row) =>
      ({
        id: String(row['id']),
        fullName: String(row['full_name']),
        partySize: seatsNeeded(
          { partySize: Number(row['party_size']), seatLocked: row['seat_locked'] === true },
          replyByGuest.get(String(row['id'])),
        ),
        tableId: typeof row['table_id'] === 'string' ? row['table_id'] : null,
        tableName: typeof row['table_name'] === 'string' ? row['table_name'] : null,
        seatNumber: typeof row['seat_number'] === 'string' ? row['seat_number'] : null,
        seatingGroup: typeof row['seating_group'] === 'string' ? row['seating_group'] : null,
        familySide: typeof row['family_side'] === 'string' ? row['family_side'] : null,
        mealPreference: typeof row['meal_preference'] === 'string' ? row['meal_preference'] : null,
        accessibilityNeeds:
          typeof row['accessibility_needs'] === 'string' ? row['accessibility_needs'] : null,
        priority: Number(row['seating_priority']),
        seatLocked: row['seat_locked'] === true,
      }) satisfies ProSeatingGuest,
  );
  // A chair kept for a family that said it is not coming is one somebody else is missing.
  // A place the host locked is the host's decision, whatever the reply.
  const invited = guests.filter((guest) => guest.partySize > 0);
  const result = autoAssignGuests(tables, invited);

  // Seated first and cleared after, so that a failure half way leaves people at a table
  // instead of leaving the whole event without one.
  const locked = new Set(guests.filter((guest) => guest.seatLocked).map((guest) => guest.id));
  const seated = result.assignments.filter(({ guestId }) => !locked.has(guestId));
  for (const table of tables) {
    const guestIds = seated
      .filter((assignment) => assignment.tableId === table.id)
      .map((assignment) => assignment.guestId);
    const place = { table_id: table.id, table_name: table.name, seat_number: null };
    if (!(await updateGuestsTogether(context.db, eventId, guestIds, place))) {
      return { status: 'error', message: 'שמירת ההושבה האוטומטית נכשלה.' };
    }
  }
  const seatedIds = new Set(seated.map(({ guestId }) => guestId));
  const standing = guests
    .filter((guest) => !guest.seatLocked && !seatedIds.has(guest.id))
    .map((guest) => guest.id);
  const nowhere = { table_id: null, table_name: null, seat_number: null };
  if (!(await updateGuestsTogether(context.db, eventId, standing, nowhere))) {
    return { status: 'error', message: 'איפוס ההושבה הקודמת נכשל.' };
  }

  revalidate(eventId);
  const details: string[] = [];
  if (result.unassignedGuestIds.length > 0) {
    details.push(`${result.unassignedGuestIds.length} משפחות לא שובצו בגלל חוסר מקום.`);
  }
  const absent = guests.length - invited.length;
  if (absent > 0) {
    details.push(
      absent === 1
        ? 'מוזמן אחד שהשיב שלא יגיע לא שובץ.'
        : `${absent} מוזמנים שהשיבו שלא יגיעו לא שובצו.`,
    );
  }
  if (result.splitGroups.length > 0) {
    details.push(`קבוצות שפוצלו: ${result.splitGroups.map(familySideLabel).join(', ')}`);
  }
  return {
    status: 'success',
    message: `הושבו אוטומטית ${result.assignments.length} רשומות מוזמנים. מקומות נעולים נשמרו.`,
    details,
  };
}

export async function clearUnlockedSeatingAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();

  const { error } = await context.db
    .from('guests')
    .update({ table_id: null, table_name: null, seat_number: null })
    .eq('event_id', eventId)
    .eq('is_active', true)
    .eq('seat_locked', false);
  if (error) return { status: 'error', message: 'איפוס ההושבה נכשל.' };

  revalidate(eventId);
  return { status: 'success', message: 'כל המקומות שאינם נעולים אופסו.' };
}

const SNAPSHOT_TABLE_COLUMNS = 'id, name, shape, capacity, zone, notes, sort_order';

/** What a restore puts back, and no more: names and phone numbers stay in the guest list. */
const SNAPSHOT_GUEST_COLUMNS = ['id', 'table_id', 'table_name', 'seat_number', 'seat_locked'];

async function writeSnapshot(context: OwnedProContext, label: string): Promise<boolean> {
  const [{ data: tables, error: tablesError }, guests] = await Promise.all([
    context.db
      .from('event_seating_tables')
      .select(SNAPSHOT_TABLE_COLUMNS)
      .eq('event_id', context.eventId)
      .order('sort_order'),
    readSeatingGuests(context),
  ]);
  if (tablesError) return false;

  const { error } = await context.db.from('event_seating_snapshots').insert({
    event_id: context.eventId,
    label,
    created_by: context.userId,
    layout: {
      tables: tables ?? [],
      guests: guests.map((guest) =>
        Object.fromEntries(SNAPSHOT_GUEST_COLUMNS.map((column) => [column, guest[column]])),
      ),
    },
  });
  return error === null;
}

const snapshotTime = () =>
  new Intl.DateTimeFormat('he-IL', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(new Date());

export async function saveSeatingSnapshotAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();

  const label = boundedText(text(formData, 'snapshotLabel'), 120) ?? `סידור ${snapshotTime()}`;
  if (!(await writeSnapshot(context, label))) {
    return { status: 'error', message: 'שמירת נקודת השחזור נכשלה.' };
  }

  revalidate(eventId);
  return { status: 'success', message: `נקודת השחזור „${label}” נשמרה.` };
}

/** Puts the tables and the places back the way a restore point kept them. */
export async function restoreSeatingSnapshotAction(
  _previous: ProSeatingState,
  formData: FormData,
): Promise<ProSeatingState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedProEvent(eventId);
  if (context === null) return denied();
  const { db } = context;

  const [{ data: snapshot }, { data: currentTables, error: tablesError }, currentGuests] =
    await Promise.all([
      db
        .from('event_seating_snapshots')
        .select('label, layout')
        .eq('event_id', eventId)
        .eq('id', text(formData, 'snapshotId'))
        .maybeSingle(),
      db.from('event_seating_tables').select('id, name').eq('event_id', eventId),
      readSeatingGuests(context),
    ]);
  if (snapshot === null || tablesError) {
    return { status: 'error', message: 'נקודת השחזור לא נמצאה.' };
  }

  // The way back from the way back, taken before anything is touched.
  if (!(await writeSnapshot(context, `לפני שחזור ${snapshotTime()}`))) {
    return { status: 'error', message: 'שמירת המצב הנוכחי נכשלה, ולכן דבר לא שונה.' };
  }
  const interrupted: ProSeatingState = {
    status: 'error',
    message: 'השחזור נעצר באמצע. המצב הקודם שמור בנקודת השחזור „לפני שחזור”, ואפשר לחזור אליו.',
  };

  const { tables, guests } = snapshot.layout as {
    readonly tables: readonly { readonly id: string; readonly name: string }[];
    readonly guests: readonly Record<string, unknown>[];
  };
  const savedTables = new Map(tables.map((table) => [table.id, table]));
  const nowTables = currentTables as { id: string; name: string }[];

  const added = nowTables.filter(({ id }) => !savedTables.has(id)).map(({ id }) => id);
  if (added.length > 0) {
    const { error: freeError } = await db
      .from('guests')
      .update({ table_id: null, table_name: null, seat_number: null })
      .eq('event_id', eventId)
      .in('table_id', added);
    if (freeError) return interrupted;
    const { error } = await db
      .from('event_seating_tables')
      .delete()
      .eq('event_id', eventId)
      .in('id', added);
    if (error) return interrupted;
  }

  // Two tables that traded names cannot trade them back one at a time, because a name is
  // taken once in an event. Each one that changed steps aside to a name of its own first.
  for (const { id, name } of nowTables) {
    const saved = savedTables.get(id);
    if (saved === undefined || saved.name === name) continue;
    const { error } = await db
      .from('event_seating_tables')
      .update({ name: id })
      .eq('event_id', eventId)
      .eq('id', id);
    if (error) return interrupted;
  }
  if (tables.length > 0) {
    const { error } = await db.from('event_seating_tables').upsert(
      tables.map((table) => ({
        ...table,
        event_id: eventId,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'id' },
    );
    if (error) return interrupted;
  }

  const savedGuests = new Map(guests.map((guest) => [guest['id'], guest]));
  const changes: GuestChange[] = [];
  let newer = 0;
  for (const guest of currentGuests) {
    const saved = savedGuests.get(guest['id']);
    if (saved === undefined) {
      newer += 1;
      continue;
    }
    const values = {
      table_id: saved['table_id'],
      table_name: saved['table_name'],
      seat_number: saved['seat_number'],
      seat_locked: saved['seat_locked'],
    };
    // Compared with nothing for a table that was removed just now, along with its guests.
    const freed = added.includes(String(guest['table_id']));
    const differs = Object.entries(values).some(
      ([key, value]) => (freed && key !== 'seat_locked' ? null : guest[key]) !== value,
    );
    if (differs) changes.push({ id: String(guest['id']), values });
  }
  if (!(await updateGuestsEach(db, eventId, changes))) return interrupted;

  revalidate(eventId);
  return {
    status: 'success',
    message: `הסידור „${snapshot.label}” שוחזר. המצב שלפני השחזור נשמר גם הוא.`,
    ...(newer > 0 && {
      details: [
        newer === 1
          ? 'מוזמן אחד נוסף לרשימה אחרי שהסידור נשמר, ולכן מקומו לא שונה.'
          : `${newer} מוזמנים נוספו לרשימה אחרי שהסידור נשמר, ולכן מקומם לא שונה.`,
      ],
    }),
  };
}
