'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';

import { guestCandidate, readGuestContacts } from '@/app/_lib/guestContacts';
import { findGuestByPhone, guestFormColumns, readGuestForm } from '@/app/_lib/guestForm';
import {
  GUEST_FILE_MAX_BYTES,
  GuestImportError,
  importGuestsFromFile,
  type GuestImportResult,
} from '@/lib/guestImport';
import { toGuestRows } from '@/lib/guestRows';
import { createPrivilegedClient, createUserClient } from '@/lib/server/supabase';
import type { GuestInsert } from '@/types/guestDatabase.types';

function optional(value: FormDataEntryValue | null): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text === '' ? null : text;
}

function eventPath(eventId: string, params: Record<string, string> = {}): string {
  const search = new URLSearchParams(params);
  const suffix = search.size === 0 ? '' : `?${search.toString()}`;
  return `/dashboard/events/${eventId}/guests${suffix}`;
}

async function requireOwnedEvent(eventId: string): Promise<SupabaseClient | null> {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) return null;

  const guestDb = supabase as unknown as SupabaseClient;
  const { data, error } = await guestDb.from('events').select('id').eq('id', eventId).maybeSingle();
  return error === null && data !== null ? guestDb : null;
}

export async function saveGuestAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  const guestId = optional(formData.get('guestId'));
  if (eventId === null) throw new Error('Invalid guest request');
  // An edit that was refused names its guest, so the page comes back with that row open
  // instead of a closed list and a message about nobody in particular.
  const refused = (error: string) =>
    eventPath(eventId, guestId === null ? { error } : { error, guest: guestId });
  const form = readGuestForm(formData);
  if (typeof form === 'string') redirect(refused(form));

  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');

  const other = await findGuestByPhone(supabase, eventId, form.normalizedPhone, guestId);
  if (guestId !== null && other !== null) redirect(refused('guest-duplicate'));
  const existingId = guestId ?? other?.id ?? null;
  const onto =
    guestId !== null ? 'edited' : other === null ? 'new' : other.onList ? 'merged' : 'returning';
  const columns = await guestFormColumns(supabase, eventId, form, onto);

  const guests = supabase.from('guests');
  const { data, error } = await (
    existingId === null
      ? guests.insert({ ...columns, event_id: eventId, import_source: 'manual' })
      : guests.update(columns).eq('event_id', eventId).eq('id', existingId)
  ).select('id');
  if (error || data === null || data.length === 0) redirect(refused('guest-save'));

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  const saved =
    onto === 'edited' ? 'guest-updated' : onto === 'merged' ? 'guest-merged' : 'guest-added';
  redirect(eventPath(eventId, { saved }));
}

export async function resetGuestListAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  if (eventId === null) throw new Error('Invalid guest reset request');

  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');

  const now = new Date().toISOString();
  const privileged = createPrivilegedClient() as unknown as SupabaseClient;
  const { error: sessionError } = await privileged
    .from('invite_sessions')
    .update({ revoked_at: now })
    .eq('event_id', eventId)
    .is('revoked_at', null);
  if (sessionError) redirect(eventPath(eventId, { error: 'guests-reset' }));

  const { data, error } = await supabase
    .from('guests')
    .update({
      is_active: false,
      email: null,
      party_size: 1,
      family_side: null,
      table_id: null,
      table_name: null,
      seat_number: null,
      seating_group: null,
      meal_preference: null,
      accessibility_needs: null,
      seating_priority: 0,
      seat_locked: false,
      notes: null,
      checked_in_at: null,
      import_source: null,
      invite_token_hash: null,
      token_expires_at: null,
      token_revoked_at: now,
      invite_link_issued_at: null,
      invite_first_opened_at: null,
      invite_last_opened_at: null,
      invite_open_count: 0,
      invite_last_response_at: null,
      invite_last_response_status: null,
    })
    .eq('event_id', eventId)
    .eq('is_active', true)
    .select('id');
  if (error || data === null) redirect(eventPath(eventId, { error: 'guests-reset' }));

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  redirect(eventPath(eventId, { saved: 'guests-reset', count: String(data.length) }));
}

export async function deleteGuestAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  const guestId = optional(formData.get('guestId'));
  if (eventId === null || guestId === null) throw new Error('Invalid guest deletion');

  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');
  const { data, error } = await supabase
    .from('guests')
    .update({ is_active: false, token_revoked_at: new Date().toISOString() })
    .eq('event_id', eventId)
    .eq('id', guestId)
    .select('id');
  if (error || data === null || data.length === 0) {
    redirect(eventPath(eventId, { error: 'guest-delete' }));
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  redirect(eventPath(eventId, { saved: 'guest-deleted' }));
}

/** Rows the host should hear about, as search parameters for the page they return to. */
function importedPath(eventId: string, saved: string, count: number, skipped: number): string {
  return eventPath(eventId, {
    saved,
    count: String(count),
    ...(skipped > 0 ? { skipped: String(skipped) } : {}),
  });
}

async function upsertGuests(
  supabase: SupabaseClient,
  rows: readonly GuestInsert[],
): Promise<boolean> {
  const { error } = await supabase.from('guests').upsert([...rows], {
    onConflict: 'event_id,phone_normalized',
    ignoreDuplicates: false,
  });
  return error === null;
}

export async function importPhoneContactsAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  if (eventId === null) throw new Error('Invalid contact import');
  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');

  const contacts = readGuestContacts(formData);
  if (contacts.candidates.length === 0) {
    const error = contacts.source === null ? 'contacts-empty' : 'contacts-none';
    redirect(eventPath(eventId, { error }));
  }

  const { rows, refused, repeated } = toGuestRows(
    eventId,
    contacts.candidates,
    contacts.source === 'phone' ? 'phone_contacts' : 'pasted_contacts',
  );
  if (rows.length === 0) redirect(eventPath(eventId, { error: 'contacts-invalid' }));
  if (!(await upsertGuests(supabase, rows))) {
    redirect(eventPath(eventId, { error: 'contacts-save' }));
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  redirect(
    importedPath(eventId, 'contacts', rows.length, contacts.skipped + refused.length + repeated),
  );
}

export async function importGuestFileAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  if (eventId === null) throw new Error('Invalid guest file import');
  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');

  const file = formData.get('guestFile');
  if (!(file instanceof File) || file.size === 0) {
    redirect(eventPath(eventId, { error: 'file-empty' }));
  }
  if (file.size > GUEST_FILE_MAX_BYTES) redirect(eventPath(eventId, { error: 'file-large' }));

  let parsed: GuestImportResult;
  try {
    parsed = importGuestsFromFile(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (error) {
    const reason = error instanceof GuestImportError ? error.reason : 'format';
    redirect(eventPath(eventId, { error: `file-${reason}` }));
  }

  const { rows, refused, repeated } = toGuestRows(
    eventId,
    parsed.rows.map((guest) => guestCandidate(guest.fullName, guest.phone)),
    parsed.source,
  );
  if (rows.length === 0) redirect(eventPath(eventId, { error: 'contacts-invalid' }));
  if (!(await upsertGuests(supabase, rows))) {
    redirect(eventPath(eventId, { error: 'contacts-save' }));
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  redirect(
    importedPath(eventId, 'file', rows.length, parsed.skipped.length + refused.length + repeated),
  );
}

/**
 * Marks a guest as arrived, or takes the mark back.
 *
 * The only write in this file that happens while the host is standing at a door with a
 * queue behind them, which is what shapes it:
 *
 *   * It is a toggle rather than two actions. The mistake it has to survive is tapping
 *     the wrong row, and the fix for that must be tapping it again — not finding an undo
 *     somewhere else while people wait.
 *   * `checked_in_at` is a timestamp rather than a boolean, so the list can later be read
 *     as an arrival order. Clearing it writes `null`, which the column's comment defines
 *     as unmarked rather than absent.
 *   * `is_active` is not filtered on. A guest removed from the list after the invitations
 *     went out can still turn up, and refusing to record that would leave the host with a
 *     count they know is wrong.
 */
export async function toggleGuestCheckInAction(formData: FormData): Promise<void> {
  const eventId = optional(formData.get('eventId'));
  const guestId = optional(formData.get('guestId'));
  if (eventId === null || guestId === null) throw new Error('Invalid check-in');

  // The client sends the state it believes it is leaving, so a double tap on a slow
  // connection settles on one answer rather than flipping twice.
  const checkedIn = formData.get('checkedIn') === 'true';

  const supabase = await requireOwnedEvent(eventId);
  if (supabase === null) redirect('/dashboard');

  const { data, error } = await supabase
    .from('guests')
    .update({ checked_in_at: checkedIn ? new Date().toISOString() : null })
    .eq('event_id', eventId)
    .eq('id', guestId)
    .select('id');

  if (error || data === null || data.length === 0) {
    redirect(eventPath(eventId, { error: 'guest-check-in' }));
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  redirect(eventPath(eventId, { saved: checkedIn ? 'guest-arrived' : 'guest-unarrived' }));
}
