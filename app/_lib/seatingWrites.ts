import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

/** How many updates travel at once. One at a time, a thousand guests took minutes. */
const UPDATES_AT_ONCE = 10;
/** How many ids fit in one request's address. */
const IDS_AT_ONCE = 100;

function chunks<Item>(items: readonly Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

export interface GuestChange {
  readonly id: string;
  readonly values: Readonly<Record<string, unknown>>;
}

/** Writes changes that differ from guest to guest. False when any of them was refused. */
export async function updateGuestsEach(
  db: SupabaseClient,
  eventId: string,
  changes: readonly GuestChange[],
): Promise<boolean> {
  for (const batch of chunks(changes, UPDATES_AT_ONCE)) {
    const results = await Promise.all(
      batch.map(({ id, values }) =>
        db.from('guests').update(values).eq('event_id', eventId).eq('id', id),
      ),
    );
    if (results.some(({ error }) => error !== null)) return false;
  }
  return true;
}

/** Writes one and the same change to many guests. */
export async function updateGuestsTogether(
  db: SupabaseClient,
  eventId: string,
  guestIds: readonly string[],
  values: Readonly<Record<string, unknown>>,
): Promise<boolean> {
  for (const ids of chunks(guestIds, IDS_AT_ONCE)) {
    const { error } = await db.from('guests').update(values).eq('event_id', eventId).in('id', ids);
    if (error !== null) return false;
  }
  return true;
}

/**
 * The Pro studio's tables by name.
 *
 * A guest carries both the table's name, which their invitation shows, and its id, which
 * the studio counts seats by. The guest list and the import know only the name, so without
 * this a table typed there left the guest "without a table" in the studio, or still
 * holding a seat at the one they had been moved from.
 */
export async function seatingTableIds(
  db: SupabaseClient,
  eventId: string,
): Promise<ReadonlyMap<string, string>> {
  const { data } = await db.from('event_seating_tables').select('id, name').eq('event_id', eventId);
  return new Map(
    ((data ?? []) as { id: string; name: string }[]).map((table) => [table.name.trim(), table.id]),
  );
}

/** Rows on their way into the list, with the studio's table behind any table they name. */
export async function withSeatingTables<Row extends { readonly table_name?: string | null }>(
  db: SupabaseClient,
  eventId: string,
  rows: readonly Row[],
): Promise<(Row & { readonly table_id?: string | null })[]> {
  if (!rows.some((row) => row.table_name !== undefined)) return [...rows];
  const tableIds = await seatingTableIds(db, eventId);
  return rows.map((row) => ({ ...row, table_id: tableIds.get(row.table_name ?? '') ?? null }));
}
