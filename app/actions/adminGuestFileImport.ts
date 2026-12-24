'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';

import { guestCandidate } from '@/app/_lib/guestContacts';
import { assertPlatformOwner } from '@/app/_lib/platformAdmin';
import { withSeatingTables } from '@/app/_lib/seatingWrites';
import {
  GUEST_FILE_MAX_BYTES,
  GuestImportError,
  importedGuestDetails,
  importGuestsFromFile,
  type GuestImportResult,
} from '@/lib/guestImport';
import { toGuestRows } from '@/lib/guestRows';
import { createPrivilegedClient } from '@/lib/server/supabase';

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === 'string' ? entry.trim() : '';
}

function path(eventId: string, params: Record<string, string>): string {
  return `/admin/events/${eventId}?${new URLSearchParams(params).toString()}`;
}

export async function adminImportGuestFileAction(formData: FormData): Promise<void> {
  const admin = await assertPlatformOwner();
  const eventId = value(formData, 'eventId');
  if (eventId === '') throw new Error('Invalid event id');

  const privileged = createPrivilegedClient() as unknown as SupabaseClient;
  const { data: event } = await privileged
    .from('events')
    .select('id')
    .eq('id', eventId)
    .maybeSingle();
  if (event === null) throw new Error('Event not found');

  const file = formData.get('guestFile');
  if (!(file instanceof File) || file.size === 0) {
    redirect(path(eventId, { error: 'file-empty' }));
  }
  if (file.size > GUEST_FILE_MAX_BYTES) redirect(path(eventId, { error: 'file-large' }));

  let parsed: GuestImportResult;
  try {
    parsed = importGuestsFromFile(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (error) {
    const reason = error instanceof GuestImportError ? error.reason : 'format';
    redirect(path(eventId, { error: `file-${reason}` }));
  }

  const { rows, refused, repeated } = toGuestRows(
    eventId,
    parsed.rows.map((guest) =>
      guestCandidate(guest.fullName, guest.phone, importedGuestDetails(guest, parsed.columns)),
    ),
    `admin_${parsed.source}`,
  );
  if (rows.length === 0) redirect(path(eventId, { error: 'contacts-invalid' }));
  const { error } = await privileged
    .from('guests')
    .upsert(await withSeatingTables(privileged, eventId, rows), {
      onConflict: 'event_id,phone_normalized',
      ignoreDuplicates: false,
    });
  if (error) redirect(path(eventId, { error: 'contacts-save' }));

  await privileged.from('audit_logs').insert({
    admin_user_id: admin.id,
    action: 'admin_guests_imported',
    entity_type: 'event',
    entity_id: eventId,
    metadata: { count: rows.length, source: parsed.source },
  });

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  const skipped = parsed.skipped.length + refused.length + repeated;
  redirect(
    path(eventId, {
      saved: 'file',
      count: String(rows.length),
      ...(skipped > 0 ? { skipped: String(skipped) } : {}),
    }),
  );
}
