import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { seatingTableIds } from '@/app/_lib/seatingWrites';
import {
  GUEST_NAME_MAX_LENGTH,
  GUEST_NAME_MIN_LENGTH,
  GUEST_PARTY_MAX,
  isGuestEmail,
} from '@/lib/guestRows';
import { tryNormalizeIsraeliPhone } from '@/lib/phone';
import type { GuestUpdate } from '@/types/guestDatabase.types';

/** The one-guest form, on the host's page and on the platform's. */
export interface GuestForm {
  readonly fullName: string;
  readonly phone: string;
  readonly normalizedPhone: string;
  readonly partySize: number;
  readonly email: string | null;
  readonly tableName: string | null;
  readonly seatNumber: string | null;
  readonly notes: string | null;
}

export type GuestFormRefusal = 'guest-fields' | 'guest-email' | 'guest-phone';

export function readGuestForm(formData: FormData): GuestForm | GuestFormRefusal {
  const text = (key: string, max: number): string | null => {
    const value = formData.get(key);
    const trimmed = typeof value === 'string' ? value.trim().slice(0, max).trim() : '';
    return trimmed === '' ? null : trimmed;
  };

  const fullName = text('fullName', GUEST_NAME_MAX_LENGTH);
  const phone = text('phone', 40);
  const partySize = Number(text('partySize', 10) ?? 1);
  if (
    fullName === null ||
    fullName.length < GUEST_NAME_MIN_LENGTH ||
    phone === null ||
    !Number.isInteger(partySize) ||
    partySize < 1 ||
    partySize > GUEST_PARTY_MAX
  ) {
    return 'guest-fields';
  }
  const email = text('email', 400);
  if (email !== null && !isGuestEmail(email)) return 'guest-email';
  const normalized = tryNormalizeIsraeliPhone(phone);
  if (!normalized.ok) return 'guest-phone';

  return {
    fullName,
    phone,
    normalizedPhone: normalized.value,
    partySize,
    email,
    tableName: text('tableName', 100),
    seatNumber: text('seatNumber', 50),
    notes: text('notes', 1000),
  };
}

/** Another guest of the event with this number, on the list or taken off it. */
export async function findGuestByPhone(
  db: SupabaseClient,
  eventId: string,
  normalizedPhone: string,
  exceptGuestId: string | null,
): Promise<{ readonly id: string; readonly onList: boolean } | null> {
  let query = db
    .from('guests')
    .select('id, is_active')
    .eq('event_id', eventId)
    .eq('phone_normalized', normalizedPhone);
  if (exceptGuestId !== null) query = query.neq('id', exceptGuestId);
  const { data } = await query.maybeSingle();
  return data === null ? null : { id: data.id, onList: data.is_active };
}

/**
 * The columns to write for the form.
 *
 * Adding a guest whose number is already on the list updates that guest, and then a field
 * left empty was not an instruction to erase: the new-guest form starts empty, so adding a
 * cousin twice used to take their table and their notes away.
 */
export async function guestFormColumns(
  db: SupabaseClient,
  eventId: string,
  form: GuestForm,
  onto: 'new' | 'edited' | 'merged' | 'returning',
): Promise<GuestUpdate> {
  const tableId =
    form.tableName === null
      ? null
      : ((await seatingTableIds(db, eventId)).get(form.tableName) ?? null);
  const keep = onto === 'merged';
  return {
    full_name: form.fullName,
    phone: form.phone,
    phone_normalized: form.normalizedPhone,
    party_size: form.partySize,
    is_active: true,
    token_revoked_at: null,
    ...((form.email !== null || !keep) && { email: form.email }),
    ...((form.tableName !== null || !keep) && { table_name: form.tableName, table_id: tableId }),
    ...((form.seatNumber !== null || !keep) && { seat_number: form.seatNumber }),
    ...((form.notes !== null || !keep) && { notes: form.notes }),
    // Someone taken off the list and put back has not arrived at anything yet.
    ...(onto === 'returning' && { checked_in_at: null }),
  };
}
