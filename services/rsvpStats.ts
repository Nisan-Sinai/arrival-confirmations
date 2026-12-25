import { EVENT_TIMEZONE } from '@/config/event.config';
import { eventZoneInstant } from '@/lib/eventDate';
import type { Database } from '@/types/database.types';

/**
 * Dashboard arithmetic (§8, §8.1).
 *
 * Pure functions over rows the caller already fetched, so every number the host sees
 * is unit-testable without a database. The response rate in particular is worth
 * isolating: §8.1 is emphatic that it must never be invented, and the rule is easier
 * to get wrong than it looks.
 */

type Rsvp = Database['public']['Tables']['rsvps']['Row'];

export interface RsvpStats {
  readonly total: number;
  readonly attending: number;
  readonly notAttending: number;
  readonly maybe: number;
  readonly adults: number;
  readonly children: number;
  readonly babies: number;
  /** Everyone expected through the door — the number the caterer needs. */
  readonly expectedAttendees: number;
  readonly receivedToday: number;
}

const eventZoneDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day an instant falls on in the event's zone, as `YYYY-MM-DD`. */
const dayKey = (instant: Date): string => eventZoneDay.format(instant);

/**
 * Midnight in the event's zone, so "today" means the host's today (§5).
 *
 * Resolved through the zone rather than a literal offset. This used to append `+03:00`,
 * which is Israel's offset for the summer half of the year only: from late October to
 * late March the country is at +02:00, so "midnight" landed at 23:00 the previous
 * evening and a reply sent in that hour was counted as today's all winter.
 */
function startOfTodayInJerusalem(now: Date): number {
  return eventZoneInstant(dayKey(now));
}

export function computeRsvpStats(rsvps: readonly Rsvp[], now: Date = new Date()): RsvpStats {
  const since = startOfTodayInJerusalem(now);
  const attendingRows = rsvps.filter((r) => r.attendance_status === 'attending');

  return {
    total: rsvps.length,
    attending: attendingRows.length,
    notAttending: rsvps.filter((r) => r.attendance_status === 'not_attending').length,
    maybe: rsvps.filter((r) => r.attendance_status === 'maybe').length,
    // Head counts come only from those actually coming: a declined RSVP carries
    // zeroes by constraint, and a "maybe" would inflate the caterer's number.
    adults: attendingRows.reduce((sum, r) => sum + r.adults_count, 0),
    children: attendingRows.reduce((sum, r) => sum + r.children_count, 0),
    babies: attendingRows.reduce((sum, r) => sum + r.babies_count, 0),
    expectedAttendees: attendingRows.reduce(
      (sum, r) => sum + r.adults_count + r.children_count + r.babies_count,
      0,
    ),
    receivedToday: rsvps.filter((r) => new Date(r.submitted_at).getTime() >= since).length,
  };
}

/**
 * Gives each reply the guest it came from, where the number says who that is.
 *
 * Only a personal link writes `guest_id`. A guest on the list who answered through the
 * event's public link was therefore counted among those who had not, and was sent a
 * reminder to do what they had done.
 */
export function linkRepliesToGuests<Reply extends Pick<Rsvp, 'guest_id' | 'phone_normalized'>>(
  rsvps: readonly Reply[],
  guests: readonly { readonly id: string; readonly phone_normalized: string }[],
): Reply[] {
  const guestByPhone = new Map(guests.map((guest) => [guest.phone_normalized, guest.id]));
  return rsvps.map((reply) => ({
    ...reply,
    guest_id: reply.guest_id ?? guestByPhone.get(reply.phone_normalized) ?? null,
  }));
}

/** How long before the event a host is told who has not answered: the caterer asks soon after. */
const REMINDER_WINDOW_DAYS = 21;

/**
 * How many guests are worth reminding now, and zero when it is too early or too late.
 *
 * `replies` must already carry their guests (see `linkRepliesToGuests`), or whoever
 * answered through the public link is reminded of what they have done.
 */
export function guestsToRemind(
  daysLeft: number | null,
  guests: readonly { readonly id: string; readonly is_active: boolean }[],
  replies: readonly Pick<Rsvp, 'guest_id'>[],
): number {
  if (daysLeft === null || daysLeft < 0 || daysLeft > REMINDER_WINDOW_DAYS) return 0;
  const answered = new Set(replies.map((reply) => reply.guest_id));
  return guests.filter((guest) => guest.is_active && !answered.has(guest.id)).length;
}

/**
 * How many chairs a guest's record takes.
 *
 * The hall was filled by the size of the invitation, so a family of six that answered "two
 * are coming" went on holding six chairs. Whoever has not decided keeps what they were
 * invited for. So does a place the host locked: that is the host's decision and not the
 * reply's.
 */
export function seatsNeeded(
  guest: { readonly partySize: number; readonly seatLocked: boolean },
  reply:
    | Pick<Rsvp, 'attendance_status' | 'adults_count' | 'children_count' | 'babies_count'>
    | undefined,
): number {
  if (reply?.attendance_status === 'attending') {
    return reply.adults_count + reply.children_count + reply.babies_count;
  }
  if (reply?.attendance_status === 'not_attending' && !guest.seatLocked) return 0;
  return guest.partySize;
}

export interface ResponseRate {
  /** Null when there is no guest list — §8.1 forbids inventing a denominator. */
  readonly percentage: number | null;
  readonly responded: number;
  readonly invited: number;
}

/**
 * Response rate (§8.1).
 *
 * Two denominators, in order of how much they can be trusted.
 *
 * A per-guest invite list is the better answer, so it wins when it exists: the
 * denominator is invited *guest records* and the numerator counts only replies linked
 * to one of them. A public submission from somebody who was never on the list is a real
 * reply and appears in every other total, but it must not quietly enter this one —
 * otherwise inviting four people and receiving one reply from a stranger reads as 25%
 * of a set that stranger was never in.
 *
 * Failing that, `expectedGuests` — the number of invitations the host says they sent.
 * This is the case that actually occurs: the product sends one unguessable link
 * forwarded around a WhatsApp group, so there are no guest rows and there never were.
 * Before this fallback existed the tile read "not available" on every event ever
 * created, which is a correct answer to a question nobody could make answerable.
 *
 * And failing both, no percentage at all. §8.1 forbids inventing a denominator, and a
 * host who does not know how many invitations went out is exactly whose number would
 * have to be invented.
 *
 * Revoked and deactivated invitations are excluded from the guest count, because a link
 * the host cancelled is not an outstanding request.
 */
export function computeResponseRate(
  guests: readonly { id: string; is_active: boolean; token_revoked_at: string | null }[],
  rsvps: readonly Pick<Rsvp, 'guest_id'>[],
  expectedGuests: number | null = null,
): ResponseRate {
  const invited = guests.filter((g) => g.is_active && g.token_revoked_at === null);

  if (invited.length > 0) {
    const invitedIds = new Set(invited.map((g) => g.id));
    const responded = new Set(
      rsvps.map((r) => r.guest_id).filter((id): id is string => id !== null && invitedIds.has(id)),
    ).size;

    return {
      percentage: Math.round((responded / invited.length) * 100),
      responded,
      invited: invited.length,
    };
  }

  if (expectedGuests !== null && expectedGuests > 0) {
    // Every reply counts here, because without a guest list there is nothing to match
    // against — the host's own figure is the whole population.
    const responded = rsvps.length;
    return {
      // Capped: more replies than invitations means the link was forwarded further than
      // the host expected, which is a good problem and not a 140% one.
      percentage: Math.min(100, Math.round((responded / expectedGuests) * 100)),
      responded,
      invited: expectedGuests,
    };
  }

  return { percentage: null, responded: 0, invited: 0 };
}

export interface ReplyTrendDay {
  /** The calendar day in the event's zone, as `YYYY-MM-DD`. */
  readonly date: string;
  readonly replies: number;
}

export interface ReplyTrend {
  /** One entry per day, oldest first, ending today — days with no replies included. */
  readonly days: readonly ReplyTrendDay[];
  /** Replies inside the window, which can be fewer than the event's total. */
  readonly total: number;
  /** The busiest day in the window, or null when nothing arrived in it. */
  readonly peak: ReplyTrendDay | null;
}

const DAY_MS = 86_400_000;

/**
 * Replies per day over the last `days` days, for the pace chart on the event page.
 *
 * The totals say where an event stands; this says whether it is still moving. A host
 * deciding when to send a reminder needs exactly that — "four replies a day" and
 * "nothing since Tuesday" are the same total and opposite decisions.
 *
 * Days are bucketed in the event's zone, like every other date here (§5). The window is
 * walked back from *noon* rather than midnight: a daylight-saving change moves the clock
 * by an hour, and an hour either side of noon is still the same calendar day, so no date
 * can be skipped or counted twice at the transition.
 */
export function computeReplyTrend(
  rsvps: readonly Pick<Rsvp, 'submitted_at'>[],
  now: Date = new Date(),
  days = 14,
): ReplyTrend {
  const counts = new Map<string, number>();
  for (const rsvp of rsvps) {
    const key = dayKey(new Date(rsvp.submitted_at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const noonToday = eventZoneInstant(dayKey(now), '12:00:00');
  const window = Array.from({ length: days }, (_, index): ReplyTrendDay => {
    const date = dayKey(new Date(noonToday - (days - 1 - index) * DAY_MS));
    return { date, replies: counts.get(date) ?? 0 };
  });

  const total = window.reduce((sum, day) => sum + day.replies, 0);
  const peak = window.reduce<ReplyTrendDay | null>(
    (best, day) => (day.replies > (best?.replies ?? 0) ? day : best),
    null,
  );

  return { days: window, total, peak };
}
