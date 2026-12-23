'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import type { SupabaseClient } from '@supabase/supabase-js';

import { canAcceptRsvp, getEventLicense } from '@/app/_lib/eventLicenses';
import {
  adoptGuestReply,
  findGuestReply,
  forgetDeletedReply,
  splitAttendees,
} from '@/app/_lib/guestReply';
import { isMonetizedEvent } from '@/app/_lib/plans';
import { appConfig } from '@/config/event.config';
import { resolveClientIpHash } from '@/lib/server/ip';
import { getActiveInviteContext } from '@/lib/server/currentInvite';
import { createPrivilegedClient } from '@/lib/server/supabase';
import { hashIdentity, issueToken, TOKEN_PURPOSES } from '@/lib/server/tokens';

export interface PersonalRsvpState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly selected?: 'attending' | 'not_attending' | 'maybe';
  readonly attendeeCount?: number;
}

const RATE_LIMIT_PER_WINDOW = 10;
const RATE_LIMIT_WINDOW_SECONDS = 300;

function attendanceStatus(
  value: FormDataEntryValue | null,
): 'attending' | 'not_attending' | 'maybe' | null {
  return value === 'attending' || value === 'not_attending' || value === 'maybe' ? value : null;
}

function attendeeCount(value: FormDataEntryValue | null): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 30 ? parsed : null;
}

function successMessage(
  status: 'attending' | 'not_attending' | 'maybe',
  attendingPeople: number,
): string {
  if (status === 'attending') {
    return attendingPeople === 1
      ? 'תודה! סימנו שיגיע אדם אחד.'
      : `תודה! סימנו שיגיעו ${attendingPeople} אנשים.`;
  }
  if (status === 'not_attending') return 'תודה על העדכון. סימנו שלא תוכלו להגיע.';
  return 'תודה! סימנו שעדיין אינכם בטוחים.';
}

export async function submitPersonalRsvpAction(
  _previous: PersonalRsvpState,
  formData: FormData,
): Promise<PersonalRsvpState> {
  const selected = attendanceStatus(formData.get('attendanceStatus'));
  if (selected === null) {
    return { status: 'error', message: 'יש לבחור אחת משלוש האפשרויות.' };
  }

  const requestedAttendeeCount = attendeeCount(formData.get('attendeeCount'));
  if (selected === 'attending' && requestedAttendeeCount === null) {
    return {
      status: 'error',
      message: 'יש לבחור כמה אנשים מגיעים.',
      selected,
    };
  }

  const context = await getActiveInviteContext();
  if (context === null) {
    return {
      status: 'error',
      message: 'הקישור האישי אינו תקף עוד. בקשו מבעלי האירוע לשלוח קישור חדש.',
      selected,
    };
  }

  const privileged = createPrivilegedClient();
  const { data: eventRow, error: eventError } = await privileged
    .from('events')
    .select('id, created_at')
    .eq('id', context.event.id)
    .eq('is_active', true)
    .maybeSingle();
  if (eventError || eventRow === null) {
    return { status: 'error', message: 'האירוע אינו זמין כרגע.', selected };
  }

  const fallback = isMonetizedEvent(eventRow.created_at) ? 'trial' : 'legacy';
  const [license, countResult, { reply, failed: replyFailed }] = await Promise.all([
    getEventLicense(eventRow.id, fallback),
    privileged
      .from('rsvps')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', eventRow.id),
    findGuestReply(privileged, eventRow.id, context.guest),
  ]);
  if (countResult.error || replyFailed) {
    return { status: 'error', message: 'שמירת האישור נכשלה. נסו שוב.', selected };
  }
  if (!canAcceptRsvp(license, countResult.count ?? 0, reply !== null)) {
    return {
      status: 'error',
      message: 'האירוע אינו מקבל כרגע אישורי הגעה נוספים. פנו לבעלי האירוע.',
      selected,
    };
  }

  const { hash: ipHash } = resolveClientIpHash(await headers());
  const bucket = `personal-rsvp:${ipHash}:${context.guest.id}`;
  const { data: limit } = await privileged.rpc('consume_rate_limit', {
    p_bucket_key: bucket,
    p_limit: RATE_LIMIT_PER_WINDOW,
    p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
  });
  if (limit?.[0]?.allowed === false) {
    return {
      status: 'error',
      message: 'בוצעו יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
      selected,
    };
  }

  if (reply !== null && !(await adoptGuestReply(privileged, reply, context.guest))) {
    return { status: 'error', message: 'שמירת האישור נכשלה. נסו שוב.', selected };
  }

  const attendingPeople = selected === 'attending' ? (requestedAttendeeCount ?? 1) : 0;
  const people = splitAttendees(attendingPeople, reply);
  // The answer being replaced is part of what makes this request itself. Without it, a
  // guest who said yes, then no, then yes again repeated their first request to the letter:
  // the stored result came back, the page said thank you, and the "no" stayed.
  const fingerprint = hashIdentity(
    JSON.stringify([context.sessionId, selected, attendingPeople, reply?.updatedAt ?? null]),
    TOKEN_PURPOSES.idempotency,
  );
  const idempotencyKeyHash = hashIdentity(
    `${context.event.id}:${context.guest.id}:${fingerprint}`,
    TOKEN_PURPOSES.idempotency,
  );
  if (reply === null) await forgetDeletedReply(privileged, eventRow.id, idempotencyKeyHash);
  const updateToken = issueToken(TOKEN_PURPOSES.update);

  const { data: result, error } = await privileged.rpc('submit_rsvp', {
    p_event_id: context.event.id,
    p_guest_id: context.guest.id,
    p_full_name: context.guest.fullName,
    p_phone: context.guest.phone,
    p_phone_normalized: context.guest.phoneNormalized,
    p_family_side: context.guest.familySide,
    p_attendance_status: selected,
    p_adults: people.adults,
    p_children: people.children,
    p_babies: people.babies,
    p_dietary: reply?.dietaryRequirements ?? null,
    p_notes: reply?.notes ?? null,
    p_consent: true,
    p_source: 'personal_link',
    p_idempotency_key_hash: idempotencyKeyHash,
    p_request_fingerprint: fingerprint,
    p_update_token_hash: null,
    p_new_update_token_hash: updateToken.hash,
    p_update_token_ttl_days: appConfig.updateTokenTtlDays,
    p_idempotency_ttl_hours: appConfig.idempotencyTtlHours,
  });

  if (error) {
    return { status: 'error', message: 'שמירת האישור נכשלה. נסו שוב.', selected };
  }
  const outcome = (result as { outcome?: string } | null)?.outcome;
  if (
    outcome === 'idempotency_conflict' ||
    outcome === 'event_unavailable' ||
    outcome === 'invitation_invalid' ||
    // The number answers for another guest on the list. Thanking this one would be untrue.
    outcome === 'unauthorised'
  ) {
    return { status: 'error', message: 'לא ניתן לשמור את האישור דרך הקישור הזה.', selected };
  }

  const trackingDb = privileged as unknown as SupabaseClient;
  await trackingDb.rpc('record_guest_invite_response', {
    p_guest_id: context.guest.id,
    p_event_id: context.event.id,
    p_status: selected,
  });

  revalidatePath('/invite');
  revalidatePath(`/dashboard/events/${context.event.id}`);
  revalidatePath(`/dashboard/events/${context.event.id}/guests`);
  revalidatePath(`/admin/events/${context.event.id}`);

  return {
    status: 'success',
    message: successMessage(selected, attendingPeople),
    selected,
    attendeeCount: selected === 'attending' ? attendingPeople : undefined,
  };
}
