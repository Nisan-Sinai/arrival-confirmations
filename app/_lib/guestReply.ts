import 'server-only';

import type { createPrivilegedClient } from '@/lib/server/supabase';
import type { Database } from '@/types/database.types';

type PrivilegedClient = ReturnType<typeof createPrivilegedClient>;
type AttendanceStatus = Database['public']['Enums']['attendance_status'];

/** The answer an invited guest has already given, by whichever door it came in. */
export interface GuestReply {
  readonly id: string;
  readonly guestId: string | null;
  readonly phoneNormalized: string;
  readonly status: AttendanceStatus;
  readonly adults: number;
  readonly children: number;
  readonly babies: number;
  readonly total: number;
  readonly dietaryRequirements: string | null;
  readonly notes: string | null;
  readonly updatedAt: string;
}

interface InvitedGuest {
  readonly id: string;
  readonly phone: string;
  readonly phoneNormalized: string;
}

/**
 * Finds the reply that belongs to an invited guest.
 *
 * Looking for `guest_id` alone missed two ordinary histories, and in both the guest was
 * thanked for a change that was never saved:
 *
 *   * They answered through the event's public link first, so the row carries their number
 *     and no guest.
 *   * The host corrected their number afterwards, so the row carries the guest and the old
 *     number.
 *
 * A reply under their number that belongs to another guest is not theirs, and is left out.
 */
export async function findGuestReply(
  db: PrivilegedClient,
  eventId: string,
  guest: Pick<InvitedGuest, 'id' | 'phoneNormalized'>,
): Promise<{ readonly reply: GuestReply | null; readonly failed: boolean }> {
  const { data, error } = await db
    .from('rsvps')
    .select(
      'id, guest_id, phone_normalized, attendance_status, adults_count, children_count, babies_count, dietary_requirements, notes, updated_at',
    )
    .eq('event_id', eventId)
    .or(`guest_id.eq.${guest.id},phone_normalized.eq."${guest.phoneNormalized}"`);
  if (error) return { reply: null, failed: true };

  const own = data.filter((row) => row.guest_id === null || row.guest_id === guest.id);
  const row = own.find((item) => item.phone_normalized === guest.phoneNormalized) ?? own[0];
  if (row === undefined) return { reply: null, failed: false };

  return {
    failed: false,
    reply: {
      id: row.id,
      guestId: row.guest_id,
      phoneNormalized: row.phone_normalized,
      status: row.attendance_status,
      adults: row.adults_count,
      children: row.children_count,
      babies: row.babies_count,
      total: row.adults_count + row.children_count + row.babies_count,
      dietaryRequirements: row.dietary_requirements,
      notes: row.notes,
      updatedAt: row.updated_at,
    },
  };
}

/**
 * Ties the reply to the guest and to the number they have now.
 *
 * `submit_rsvp` finds a reply by number and lets a personal invitation change only one that
 * is already its own. This is what makes it so, and it happens on the guest's own answer,
 * behind a valid personal session.
 */
export async function adoptGuestReply(
  db: PrivilegedClient,
  reply: GuestReply,
  guest: InvitedGuest,
): Promise<boolean> {
  if (reply.guestId === guest.id && reply.phoneNormalized === guest.phoneNormalized) return true;
  const { error } = await db
    .from('rsvps')
    .update({ guest_id: guest.id, phone: guest.phone, phone_normalized: guest.phoneNormalized })
    .eq('id', reply.id);
  return error === null;
}

/**
 * How the people coming divide up, given that the personal page asks only how many.
 *
 * Someone who told the public form "two adults, two children, one of us eats kosher
 * lemehadrin" and then confirms four on their personal link has changed nothing, and the
 * caterer's children's meals must not become adults' ones over it.
 */
export function splitAttendees(
  total: number,
  reply: GuestReply | null,
): { readonly adults: number; readonly children: number; readonly babies: number } {
  return reply !== null && reply.total === total
    ? { adults: reply.adults, children: reply.children, babies: reply.babies }
    : { adults: total, children: 0, babies: 0 };
}

/**
 * Clears the stored result of a first answer whose reply the host has since deleted.
 *
 * A guest who then answers again, the same way and within the day, sends the very request
 * that is on record. It was met with the old result, "saved", and with no reply to show
 * for it. Call it only when the guest has no reply: a request still being saved is not
 * visible here, and one that was saved is tied to its reply.
 */
export async function forgetDeletedReply(
  db: PrivilegedClient,
  eventId: string,
  idempotencyKeyHash: string,
): Promise<void> {
  await db
    .from('idempotency_keys')
    .delete()
    .eq('event_id', eventId)
    .eq('idempotency_key_hash', idempotencyKeyHash)
    .is('rsvp_id', null);
}
