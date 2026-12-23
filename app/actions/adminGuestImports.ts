'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';

import { readGuestContacts } from '@/app/_lib/guestContacts';
import { assertPlatformOwner } from '@/app/_lib/platformAdmin';
import { toGuestRows } from '@/lib/guestRows';
import { createPrivilegedClient } from '@/lib/server/supabase';

function value(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === 'string' ? entry.trim() : '';
}

function path(eventId: string, params: Record<string, string>): string {
  return `/admin/events/${eventId}?${new URLSearchParams(params).toString()}`;
}

export async function adminImportPhoneContactsAction(formData: FormData): Promise<void> {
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

  const contacts = readGuestContacts(formData);
  if (contacts.candidates.length === 0) {
    redirect(
      path(eventId, { error: contacts.source === null ? 'contacts-empty' : 'contacts-none' }),
    );
  }

  const { rows, refused, repeated } = toGuestRows(
    eventId,
    contacts.candidates,
    contacts.source === 'phone' ? 'admin_phone_contacts' : 'admin_pasted_contacts',
  );
  if (rows.length === 0) redirect(path(eventId, { error: 'contacts-invalid' }));
  const { error } = await privileged.from('guests').upsert([...rows], {
    onConflict: 'event_id,phone_normalized',
    ignoreDuplicates: false,
  });
  if (error) redirect(path(eventId, { error: 'contacts-save' }));

  await privileged.from('audit_logs').insert({
    admin_user_id: admin.id,
    action: 'admin_guests_imported',
    entity_type: 'event',
    entity_id: eventId,
    metadata: { count: rows.length, source: contacts.source },
  });

  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/guests`);
  const skipped = contacts.skipped + refused.length + repeated;
  redirect(
    path(eventId, {
      saved: 'contacts',
      count: String(rows.length),
      ...(skipped > 0 ? { skipped: String(skipped) } : {}),
    }),
  );
}
