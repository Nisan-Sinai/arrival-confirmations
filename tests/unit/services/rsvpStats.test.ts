import { describe, expect, it } from 'vitest';

import {
  computeReplyTrend,
  computeResponseRate,
  computeRsvpStats,
  guestsToRemind,
  linkRepliesToGuests,
  seatsNeeded,
} from '@/services/rsvpStats';
import type { Database } from '@/types/database.types';

type Rsvp = Database['public']['Tables']['rsvps']['Row'];

/**
 * Dashboard arithmetic (§8, §8.1).
 *
 * These numbers had no test at all, which is the wrong place in this codebase to have
 * a gap: `expectedAttendees` is the figure a host reads out to a caterer, and
 * `computeResponseRate` is the one §8.1 is emphatic must never be invented. Both are
 * pure functions, so there was never a reason not to cover them.
 */

let sequence = 0;

/**
 * A row with every column present, so the fixture cannot drift from the schema.
 *
 * The return type is annotated and there is deliberately no `as Rsvp` cast. An earlier
 * version had one, and it did precisely what a cast does: it silenced the compiler
 * while the fixture carried `consent_given` and `consent_given_at`, two columns that do
 * not exist — the real one is `consent`. The tests passed, the fixture was wrong, and
 * the comment above it was a claim the code was not backing. Without the cast, a column
 * renamed in a migration fails here at compile time, which is what this was always
 * supposed to do.
 */
function rsvp(overrides: Partial<Rsvp> = {}): Rsvp {
  sequence += 1;
  return {
    id: `rsvp-${sequence}`,
    event_id: 'event-1',
    guest_id: null,
    full_name: 'אורח בדיקה',
    phone: '+972501234567',
    phone_normalized: '+972501234567',
    family_side: null,
    attendance_status: 'attending',
    adults_count: 2,
    children_count: 0,
    babies_count: 0,
    dietary_requirements: null,
    notes: null,
    consent: true,
    source: 'public_form',
    submitted_at: '2026-08-01T09:00:00Z',
    updated_at: '2026-08-01T09:00:00Z',
    update_token_hash: null,
    update_token_expires_at: null,
    ...overrides,
  };
}

describe('computeRsvpStats', () => {
  it('counts each answer into its own bucket', () => {
    const stats = computeRsvpStats([
      rsvp({ attendance_status: 'attending' }),
      rsvp({ attendance_status: 'attending' }),
      rsvp({ attendance_status: 'maybe' }),
      rsvp({ attendance_status: 'not_attending', adults_count: 0 }),
    ]);

    expect(stats.total).toBe(4);
    expect(stats.attending).toBe(2);
    expect(stats.maybe).toBe(1);
    expect(stats.notAttending).toBe(1);
  });

  /**
   * The rule that matters most here. A "maybe" is not a seat, and counting one would
   * overstate the caterer's number by however many people are undecided — which is
   * exactly the population most likely to reply "maybe" and then not come.
   */
  it('takes head counts only from those actually coming', () => {
    const stats = computeRsvpStats([
      rsvp({ attendance_status: 'attending', adults_count: 2, children_count: 3, babies_count: 1 }),
      rsvp({ attendance_status: 'maybe', adults_count: 4, children_count: 4, babies_count: 4 }),
      rsvp({ attendance_status: 'not_attending', adults_count: 0 }),
    ]);

    expect(stats.adults).toBe(2);
    expect(stats.children).toBe(3);
    expect(stats.babies).toBe(1);
    expect(stats.expectedAttendees).toBe(6);
  });

  it('reports zeroes for an event with no replies rather than NaN', () => {
    const stats = computeRsvpStats([]);
    expect(stats.total).toBe(0);
    expect(stats.expectedAttendees).toBe(0);
    expect(stats.receivedToday).toBe(0);
  });

  describe('receivedToday', () => {
    // "Today" is the host's today in Asia/Jerusalem (§5), never the server's.
    const now = new Date('2026-08-15T12:00:00+03:00');

    it('counts a reply submitted earlier the same Israeli day', () => {
      const stats = computeRsvpStats([rsvp({ submitted_at: '2026-08-15T06:00:00+03:00' })], now);
      expect(stats.receivedToday).toBe(1);
    });

    it('excludes a reply from the day before', () => {
      const stats = computeRsvpStats([rsvp({ submitted_at: '2026-08-14T23:30:00+03:00' })], now);
      expect(stats.receivedToday).toBe(0);
    });

    /**
     * 22:00 UTC is already 01:00 the next day in Jerusalem. A reply sent then belongs
     * to the host's today, and a naive UTC comparison would file it under yesterday.
     */
    it('uses the Israeli day boundary, not the UTC one', () => {
      const stats = computeRsvpStats([rsvp({ submitted_at: '2026-08-14T22:30:00Z' })], now);
      expect(stats.receivedToday).toBe(1);
    });
  });
});

describe('computeResponseRate', () => {
  const guest = (
    id: string,
    overrides: Partial<{ is_active: boolean; token_revoked_at: string | null }> = {},
  ) => ({
    id,
    is_active: true,
    token_revoked_at: null,
    ...overrides,
  });

  /**
   * §8.1 forbids inventing a denominator. With no guest list, "one reply" is not
   * 100% — it is a number with nothing to be a proportion of.
   */
  it('returns no percentage at all when there is no guest list', () => {
    const rate = computeResponseRate([], [rsvp({ guest_id: null })]);
    expect(rate.percentage).toBeNull();
    expect(rate.invited).toBe(0);
    expect(rate.responded).toBe(0);
  });

  it('divides replies by invitations', () => {
    const rate = computeResponseRate(
      [guest('g1'), guest('g2'), guest('g3'), guest('g4')],
      [rsvp({ guest_id: 'g1' }), rsvp({ guest_id: 'g2' })],
    );
    expect(rate.percentage).toBe(50);
    expect(rate.invited).toBe(4);
    expect(rate.responded).toBe(2);
  });

  /**
   * A public submission with no matching guest row is a real reply and appears in the
   * totals, but it must not quietly enter the numerator — otherwise a host who
   * invited four people and received one anonymous reply reads 25% from a guest who
   * was never on the list.
   */
  it('ignores a public reply that matches no invited guest', () => {
    const rate = computeResponseRate(
      [guest('g1'), guest('g2')],
      [rsvp({ guest_id: null }), rsvp({ guest_id: 'someone-else' }), rsvp({ guest_id: 'g1' })],
    );
    expect(rate.responded).toBe(1);
    expect(rate.percentage).toBe(50);
  });

  it('counts a guest once even if they replied twice', () => {
    const rate = computeResponseRate(
      [guest('g1'), guest('g2')],
      [rsvp({ guest_id: 'g1' }), rsvp({ guest_id: 'g1' })],
    );
    expect(rate.responded).toBe(1);
    expect(rate.percentage).toBe(50);
  });

  /** A link the host cancelled is not an outstanding request, so it leaves the denominator. */
  it('excludes deactivated and revoked invitations from the denominator', () => {
    const rate = computeResponseRate(
      [
        guest('g1'),
        guest('g2', { is_active: false }),
        guest('g3', { token_revoked_at: '2026-08-01T00:00:00Z' }),
      ],
      [rsvp({ guest_id: 'g1' })],
    );
    expect(rate.invited).toBe(1);
    expect(rate.percentage).toBe(100);
  });

  /**
   * The case the tile actually hits. Nothing in this product creates a `guests` row —
   * the personal-invite-link flow was specified and never built — so before the host's
   * own figure became a fallback, the response rate read "not available" on every event
   * that has ever existed. These assertions are that fallback.
   */
  describe('when the host says how many invitations they sent', () => {
    it('divides replies by that number', () => {
      const rate = computeResponseRate([], [rsvp(), rsvp(), rsvp()], 12);
      expect(rate.percentage).toBe(25);
      expect(rate.invited).toBe(12);
      expect(rate.responded).toBe(3);
    });

    it('counts every reply, because there is no list to match against', () => {
      // guest_id is null on a public submission, which is all of them here.
      const rate = computeResponseRate([], [rsvp({ guest_id: null }), rsvp({ guest_id: null })], 4);
      expect(rate.percentage).toBe(50);
    });

    /**
     * The link is forwarded around a WhatsApp group, so more replies than invitations
     * is normal rather than an error. "137% responded" would look like a bug in the
     * product to the one host it happens to.
     */
    it('caps at 100 when the link travelled further than the host expected', () => {
      const rate = computeResponseRate([], [rsvp(), rsvp(), rsvp(), rsvp(), rsvp()], 3);
      expect(rate.percentage).toBe(100);
      expect(rate.responded).toBe(5);
    });

    it('still reports nothing when the host left the field empty', () => {
      expect(computeResponseRate([], [rsvp()], null).percentage).toBeNull();
    });

    it('refuses zero as a denominator rather than dividing by it', () => {
      expect(computeResponseRate([], [rsvp()], 0).percentage).toBeNull();
    });

    /** A real invite list is a better answer than an estimate, so it wins. */
    it('prefers real guest rows over the host’s estimate', () => {
      const rate = computeResponseRate(
        [guest('g1'), guest('g2')],
        [rsvp({ guest_id: 'g1' })],
        1000,
      );
      expect(rate.invited).toBe(2);
      expect(rate.percentage).toBe(50);
    });
  });

  it('rounds to a whole percentage', () => {
    const rate = computeResponseRate(
      [guest('g1'), guest('g2'), guest('g3')],
      [rsvp({ guest_id: 'g1' })],
    );
    // 1/3 is 33.33…, and a dashboard showing "33.333333%" is a bug in presentation.
    expect(rate.percentage).toBe(33);
  });
});

describe('receivedToday across the winter clock', () => {
  /**
   * Israel is at +02:00 from late October to late March. "Midnight" used to be built
   * with a literal `+03:00`, which put it at 23:00 the evening before for half the
   * year — so a reply sent in that last hour of yesterday was reported as today's.
   */
  const now = new Date('2026-12-15T12:00:00+02:00');

  it('does not count the last hour of yesterday as today', () => {
    const stats = computeRsvpStats([rsvp({ submitted_at: '2026-12-14T23:30:00+02:00' })], now);
    expect(stats.receivedToday).toBe(0);
  });

  it('counts a reply from just after midnight', () => {
    const stats = computeRsvpStats([rsvp({ submitted_at: '2026-12-15T00:05:00+02:00' })], now);
    expect(stats.receivedToday).toBe(1);
  });
});

describe('computeReplyTrend', () => {
  const now = new Date('2026-08-15T12:00:00+03:00');

  it('returns one entry per day, oldest first, ending today', () => {
    const trend = computeReplyTrend([], now, 5);
    expect(trend.days.map((day) => day.date)).toEqual([
      '2026-08-11',
      '2026-08-12',
      '2026-08-13',
      '2026-08-14',
      '2026-08-15',
    ]);
    expect(trend.days.every((day) => day.replies === 0)).toBe(true);
    expect(trend.total).toBe(0);
    // Nothing arrived, so there is no busiest day to name.
    expect(trend.peak).toBeNull();
  });

  it('defaults to a fortnight', () => {
    const trend = computeReplyTrend([], now);
    expect(trend.days).toHaveLength(14);
    expect(trend.days[0]!.date).toBe('2026-08-02');
    expect(trend.days[13]!.date).toBe('2026-08-15');
  });

  it('buckets replies by the day they arrived in Jerusalem, not in UTC', () => {
    const trend = computeReplyTrend(
      [
        rsvp({ submitted_at: '2026-08-14T09:00:00+03:00' }),
        rsvp({ submitted_at: '2026-08-14T18:00:00+03:00' }),
        // 22:30 UTC on the 14th is already 01:30 on the 15th in Jerusalem.
        rsvp({ submitted_at: '2026-08-14T22:30:00Z' }),
      ],
      now,
      3,
    );
    expect(trend.days).toEqual([
      { date: '2026-08-13', replies: 0 },
      { date: '2026-08-14', replies: 2 },
      { date: '2026-08-15', replies: 1 },
    ]);
    expect(trend.total).toBe(3);
    expect(trend.peak).toEqual({ date: '2026-08-14', replies: 2 });
  });

  it('leaves replies older than the window out of the total', () => {
    const trend = computeReplyTrend(
      [
        rsvp({ submitted_at: '2026-07-01T09:00:00+03:00' }),
        rsvp({ submitted_at: '2026-08-15T09:00:00+03:00' }),
      ],
      now,
      7,
    );
    expect(trend.total).toBe(1);
    expect(trend.peak).toEqual({ date: '2026-08-15', replies: 1 });
  });

  it('names the earliest of two equally busy days as the peak', () => {
    const trend = computeReplyTrend(
      [
        rsvp({ submitted_at: '2026-08-13T09:00:00+03:00' }),
        rsvp({ submitted_at: '2026-08-15T09:00:00+03:00' }),
      ],
      now,
      3,
    );
    expect(trend.peak).toEqual({ date: '2026-08-13', replies: 1 });
  });

  /**
   * The window must hold every calendar day exactly once across a clock change. Israel
   * moved its clocks back on 25 October 2026, a 25-hour day; stepping back in 24-hour
   * strides from midnight would land on the same date twice there.
   */
  it('neither skips nor repeats a day across the autumn clock change', () => {
    const trend = computeReplyTrend([], new Date('2026-10-27T12:00:00+02:00'), 5);
    expect(trend.days.map((day) => day.date)).toEqual([
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
      '2026-10-26',
      '2026-10-27',
    ]);
  });

  it('holds every day across the spring clock change too', () => {
    // Clocks went forward on 27 March 2026, a 23-hour day.
    const trend = computeReplyTrend([], new Date('2026-03-29T12:00:00+03:00'), 4);
    expect(trend.days.map((day) => day.date)).toEqual([
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
    ]);
  });
});

describe('linkRepliesToGuests', () => {
  const guests = [
    { id: 'ruth', phone_normalized: '+972501112222' },
    { id: 'gad', phone_normalized: '+972523334444' },
  ];

  it('knows a guest on the list who answered through the public link', () => {
    const [byPhone, byLink, stranger] = linkRepliesToGuests(
      [
        rsvp({ phone_normalized: '+972501112222' }),
        // Their number has been corrected since, and the link says who it was.
        rsvp({ guest_id: 'gad', phone_normalized: '+972501112222' }),
        rsvp({ phone_normalized: '+972549999999' }),
      ],
      guests,
    );

    expect(byPhone!.guest_id).toBe('ruth');
    expect(byLink!.guest_id).toBe('gad');
    expect(stranger!.guest_id).toBeNull();
  });
});

describe('seatsNeeded', () => {
  const family = { partySize: 6, seatLocked: false };
  const said = (attendance_status: 'attending' | 'maybe' | 'not_attending', adults = 0) => ({
    attendance_status,
    adults_count: adults,
    children_count: adults === 0 ? 0 : 1,
    babies_count: 0,
  });

  it('counts who is coming, once they have said so', () => {
    expect(seatsNeeded(family, said('attending', 2))).toBe(3);
    expect(seatsNeeded(family, said('not_attending'))).toBe(0);
  });

  it('counts who was invited until then, and in a place the host locked', () => {
    expect(seatsNeeded(family, undefined)).toBe(6);
    expect(seatsNeeded(family, said('maybe'))).toBe(6);
    expect(seatsNeeded({ ...family, seatLocked: true }, said('not_attending'))).toBe(6);
  });
});

describe('guestsToRemind', () => {
  const guests = [
    { id: 'g1', is_active: true },
    { id: 'g2', is_active: true },
    { id: 'g3', is_active: false },
  ];

  it('counts who is on the list and has not answered', () => {
    expect(guestsToRemind(10, guests, [{ guest_id: 'g1' }, { guest_id: null }])).toBe(1);
    expect(guestsToRemind(10, guests, [{ guest_id: 'g1' }, { guest_id: 'g2' }])).toBe(0);
  });

  it('speaks up in the last three weeks, up to the day itself', () => {
    expect([22, 21, 0, -1, null].map((days) => guestsToRemind(days, guests, []))).toEqual([
      0, 2, 2, 0, 0,
    ]);
  });
});
