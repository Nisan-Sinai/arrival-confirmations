'use server';

import { cookies, headers } from 'next/headers';

import { canAcceptRsvp, getEventLicense } from '@/app/_lib/eventLicenses';
import { forgetDeletedReply } from '@/app/_lib/guestReply';
import { appConfig } from '@/config/event.config';
import { UI_MESSAGES } from '@/config/messages';
import { resolveClientIpHash } from '@/lib/server/ip';
import { isWellFormedRawToken } from '@/lib/server/inviteSession';
import { createPrivilegedClient } from '@/lib/server/supabase';
import { hashIdentity, hashToken, issueToken, TOKEN_PURPOSES } from '@/lib/server/tokens';
import { parseRsvpSubmission, toFieldErrors } from '@/schemas/rsvp';

/** What the guest typed, echoed back verbatim so a rejection does not empty the form. */
export interface RsvpFormValues {
  readonly fullName: string;
  readonly phone: string;
  readonly attendanceStatus: string;
  readonly adultsCount: string;
  readonly childrenCount: string;
  readonly babiesCount: string;
  readonly familySide: string;
  readonly dietaryRequirements: string;
  readonly notes: string;
}

export interface RsvpFormState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly fieldErrors: Record<string, string>;
  readonly values?: RsvpFormValues;
  readonly note?: string;
}

const RATE_LIMIT_PER_WINDOW = 5;
const RATE_LIMIT_WINDOW_SECONDS = 300;

/**
 * What one connection may send to one event, whichever numbers it answers for. Room enough
 * for a family on one router, and for an office that was invited together.
 */
const SOURCE_LIMITS = [
  { name: 'hour', limit: 60, seconds: 60 * 60 },
  { name: 'day', limit: 200, seconds: 24 * 60 * 60 },
] as const;

const raw = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
};

function submittedValues(formData: FormData): RsvpFormValues {
  return {
    fullName: raw(formData, 'fullName'),
    phone: raw(formData, 'phone'),
    attendanceStatus: raw(formData, 'attendanceStatus'),
    adultsCount: raw(formData, 'adultsCount'),
    childrenCount: raw(formData, 'childrenCount'),
    babiesCount: raw(formData, 'babiesCount'),
    familySide: raw(formData, 'familySide'),
    dietaryRequirements: raw(formData, 'dietaryRequirements'),
    notes: raw(formData, 'notes'),
  };
}

/**
 * One cookie for each event and number, since a phone answers for more than one relative.
 * Neither can be read out of the name.
 */
function replyCookieName(eventId: string, phone: string): string {
  return `ac_rsvp_${hashIdentity(`${eventId}:${phone}`, TOKEN_PURPOSES.update).slice(0, 24)}`;
}

function successMessage(status: string): string {
  if (status === 'attending') return UI_MESSAGES.rsvp.successAttending;
  if (status === 'not_attending') return UI_MESSAGES.rsvp.successNotAttending;
  return UI_MESSAGES.rsvp.successMaybe;
}

export async function submitRsvpAction(
  _previous: RsvpFormState,
  formData: FormData,
): Promise<RsvpFormState> {
  const values = submittedValues(formData);
  const eventId = formData.get('eventId');
  if (typeof eventId !== 'string' || eventId === '') {
    return { status: 'error', message: UI_MESSAGES.errors.genericBody, fieldErrors: {}, values };
  }

  const parsed = parseRsvpSubmission({
    fullName: formData.get('fullName'),
    phone: formData.get('phone'),
    attendanceStatus: formData.get('attendanceStatus'),
    adultsCount: formData.get('adultsCount'),
    childrenCount: formData.get('childrenCount'),
    babiesCount: formData.get('babiesCount'),
    familySide: formData.get('familySide'),
    dietaryRequirements: formData.get('dietaryRequirements'),
    notes: formData.get('notes'),
    consent: formData.get('consent') === 'on',
    company: formData.get('company') ?? '',
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: '',
      fieldErrors: toFieldErrors(parsed.error),
      values,
    };
  }
  const submission = parsed.data;
  const supabase = createPrivilegedClient();

  const { data: event, error: eventError } = await supabase
    .from('events')
    .select('id')
    .eq('id', eventId)
    .eq('is_active', true)
    .maybeSingle();
  if (eventError || event === null) {
    return { status: 'error', message: UI_MESSAGES.errors.genericBody, fieldErrors: {}, values };
  }

  const [license, countResult, existingResult] = await Promise.all([
    getEventLicense(event.id),
    supabase.from('rsvps').select('id', { count: 'exact', head: true }).eq('event_id', event.id),
    supabase
      .from('rsvps')
      .select('id, updated_at')
      .eq('event_id', event.id)
      .eq('phone_normalized', submission.phone)
      .maybeSingle(),
  ]);

  if (countResult.error || existingResult.error) {
    console.error('event plan check failed', {
      countCode: countResult.error?.code,
      existingCode: existingResult.error?.code,
    });
    return { status: 'error', message: UI_MESSAGES.rsvp.unknownError, fieldErrors: {}, values };
  }

  if (!canAcceptRsvp(license, countResult.count ?? 0, existingResult.data !== null)) {
    return {
      status: 'error',
      message: 'האירוע אינו מקבל כרגע אישורי הגעה נוספים. יש לפנות לבעלי האירוע.',
      fieldErrors: {},
      values,
    };
  }

  const { hash: ipHash } = resolveClientIpHash(await headers());
  const limits = await Promise.all([
    supabase.rpc('consume_rate_limit', {
      p_bucket_key: `rsvp:${ipHash}:${hashIdentity(submission.phone, TOKEN_PURPOSES.rateLimit)}`,
      p_limit: RATE_LIMIT_PER_WINDOW,
      p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
    }),
    ...SOURCE_LIMITS.map(({ name, limit, seconds }) =>
      supabase.rpc('consume_rate_limit', {
        p_bucket_key: `rsvp-source-${name}:${event.id}:${ipHash}`,
        p_limit: limit,
        p_window_seconds: seconds,
      }),
    ),
  ]);

  if (limits.some(({ data }) => data?.[0]?.allowed === false)) {
    return { status: 'error', message: UI_MESSAGES.rsvp.rateLimited, fieldErrors: {}, values };
  }

  const fingerprint = hashIdentity(
    JSON.stringify([
      submission.phone,
      submission.fullName,
      submission.familySide,
      submission.attendanceStatus,
      submission.adultsCount,
      submission.childrenCount,
      submission.babiesCount,
      submission.dietaryRequirements,
      submission.notes,
      // What is being replaced, so that going back to an earlier answer is a new request
      // rather than a repeat of the one that first gave it.
      existingResult.data?.updated_at ?? null,
    ]),
    TOKEN_PURPOSES.idempotency,
  );
  const idempotencyKeyHash = hashIdentity(
    `${event.id}:${submission.phone}:${fingerprint}`,
    TOKEN_PURPOSES.idempotency,
  );

  if (existingResult.data === null) {
    await forgetDeletedReply(supabase, event.id, idempotencyKeyHash);
  }

  // Lets the device that sent a reply change it. The reply stays closed to everyone else
  // who knows the number, and the answer they get is the same, so nothing tells them that
  // there was a reply to change.
  const cookieStore = await cookies();
  const cookieName = replyCookieName(event.id, submission.phone);
  const held = cookieStore.get(cookieName)?.value;
  const knownDevice = isWellFormedRawToken(held);
  const updateToken = knownDevice
    ? { raw: held, hash: hashToken(held, TOKEN_PURPOSES.update) }
    : issueToken(TOKEN_PURPOSES.update);

  const { data: result, error } = await supabase.rpc('submit_rsvp', {
    p_event_id: event.id,
    p_guest_id: null,
    p_full_name: submission.fullName,
    p_phone: submission.phone,
    p_phone_normalized: submission.phone,
    p_family_side: submission.familySide,
    p_attendance_status: submission.attendanceStatus,
    p_adults: submission.adultsCount,
    p_children: submission.childrenCount,
    p_babies: submission.babiesCount,
    p_dietary: submission.dietaryRequirements,
    p_notes: submission.notes,
    p_consent: submission.consent,
    p_source: 'public_form',
    p_idempotency_key_hash: idempotencyKeyHash,
    p_request_fingerprint: fingerprint,
    p_update_token_hash: updateToken.hash,
    p_new_update_token_hash: updateToken.hash,
    p_update_token_ttl_days: appConfig.updateTokenTtlDays,
    p_idempotency_ttl_hours: appConfig.idempotencyTtlHours,
  });

  if (error) {
    console.error('submit_rsvp failed', { code: error.code });
    return { status: 'error', message: UI_MESSAGES.rsvp.unknownError, fieldErrors: {}, values };
  }

  const outcome = (result as { outcome?: string } | null)?.outcome;
  if (outcome === 'idempotency_conflict' || outcome === 'event_unavailable') {
    return { status: 'error', message: UI_MESSAGES.rsvp.unknownError, fieldErrors: {}, values };
  }

  cookieStore.set(cookieName, updateToken.raw, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/e',
    maxAge: appConfig.updateTokenTtlDays * 24 * 60 * 60,
  });

  return {
    status: 'success',
    message: successMessage(submission.attendanceStatus),
    fieldErrors: {},
    // Said to everyone who answers from a new device, so that it does not tell a stranger
    // whether the number had answered before.
    ...(knownDevice ? {} : { note: UI_MESSAGES.rsvp.otherDeviceNote }),
  };
}
