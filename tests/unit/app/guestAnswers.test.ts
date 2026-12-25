import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase, formOf } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;
const cookieJar = new Map<string, string>();

const RUTH = {
  id: 'ruth',
  fullName: 'רות לוי',
  phone: '050-111-2222',
  phoneNormalized: '+972501112222',
  familySide: null,
};

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers({ 'x-forwarded-for': '203.0.113.7' })),
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
      set: (name: string, value: string) => void cookieJar.set(name, value),
    }),
}));
vi.mock('@/lib/server/supabase', () => ({ createPrivilegedClient: () => db.client }));
vi.mock('@/lib/server/currentInvite', () => ({
  getActiveInviteContext: () =>
    Promise.resolve({ sessionId: 's1', event: { id: 'e1', publicId: 'p1' }, guest: RUTH }),
}));
vi.mock('@/app/_lib/eventLicenses', () => ({
  getEventLicense: () => Promise.resolve({ plan: 'basic', status: 'active' }),
  canAcceptRsvp: () => true,
}));

const { submitRsvpAction } = await import('@/app/actions/submitRsvp');
const { submitPersonalRsvpAction } = await import('@/app/actions/submitPersonalRsvp');
const { findGuestReply } = await import('@/app/_lib/guestReply');

const reply = (values: Record<string, unknown> = {}) => ({
  id: 'r1',
  event_id: 'e1',
  guest_id: null,
  phone_normalized: RUTH.phoneNormalized,
  attendance_status: 'attending',
  adults_count: 2,
  children_count: 2,
  babies_count: 0,
  dietary_requirements: 'כשר למהדרין',
  notes: null,
  updated_at: '2026-12-01T10:00:00Z',
  ...values,
});

beforeEach(() => {
  cookieJar.clear();
  db = fakeSupabase({
    events: [{ id: 'e1', is_active: true, created_at: '2026-12-01T00:00:00Z' }],
    rsvps: [],
    idempotency_keys: [],
  });
  db.answer('submit_rsvp', () => ({ outcome: 'created' }));
  db.answer('consume_rate_limit', () => [{ allowed: true }]);
});

const submissions = () =>
  db.calls.filter((call) => call.name === 'submit_rsvp').map((call) => call.args);

const answer = (fields: Record<string, string> = {}) =>
  submitRsvpAction(
    { status: 'idle', message: '', fieldErrors: {} },
    formOf({
      eventId: 'e1',
      fullName: 'רות לוי',
      phone: '050-1112222',
      attendanceStatus: 'attending',
      adultsCount: '2',
      childrenCount: '0',
      babiesCount: '0',
      consent: 'on',
      ...fields,
    }),
  );

describe('the public form', () => {
  it('lets the phone that answered change its answer, and only that phone', async () => {
    expect((await answer()).status).toBe('success');
    const declined = { attendanceStatus: 'not_attending', adultsCount: '0' };
    expect((await answer(declined)).status).toBe('success');
    cookieJar.clear();
    await answer({ attendanceStatus: 'maybe' });

    const [first, second, otherPhone] = submissions();
    expect(second!['p_update_token_hash']).toBe(first!['p_new_update_token_hash']);
    expect(otherPhone!['p_update_token_hash']).not.toBe(first!['p_new_update_token_hash']);
  });

  it('tells a new device that a reply sent from another one is not changed by it', async () => {
    const first = await answer();
    expect(first.note).toContain('ממכשיר אחר');
    expect((await answer({ adultsCount: '3' })).note).toBeUndefined();

    // Word for word the same when there was a reply already, so that it gives nothing away.
    cookieJar.clear();
    db.rows('rsvps').push(reply());
    expect(await answer()).toEqual(first);
  });

  it('counts what one connection sends to an event, whichever numbers it uses', async () => {
    db.answer('consume_rate_limit', ({ p_bucket_key }) => [
      { allowed: !String(p_bucket_key).startsWith('rsvp-source-day:e1:') },
    ]);

    expect((await answer()).status).toBe('error');
    expect(submissions()).toEqual([]);
    const buckets = db.calls.map((call) => String(call.args['p_bucket_key']));
    expect(buckets).toHaveLength(3);
    expect(buckets.join()).not.toContain('203.0.113.7');

    // The same connection's buckets, for another number.
    const before = buckets.filter((bucket) => bucket.startsWith('rsvp-source'));
    await answer({ phone: '052-3334444' });
    const after = db.calls.slice(3).map((call) => call.args['p_bucket_key']);
    expect(after).toEqual(expect.arrayContaining(before));
  });

  it('keeps a key for each number, since a phone answers for more than one relative', async () => {
    await answer();
    await answer({ phone: '052-3334444', fullName: 'סבתא' });

    const [ruth, grandmother] = submissions();
    expect(cookieJar.size).toBe(2);
    expect(ruth!['p_update_token_hash']).not.toBe(grandmother!['p_update_token_hash']);
    // Neither the event nor the number can be read out of the cookie's name.
    expect([...cookieJar.keys()].join()).not.toMatch(/972|e1/);
  });

  it('does not take a return to the first answer for a repeat of it', async () => {
    await answer();
    db.rows('rsvps').push(reply({ updated_at: '2026-12-02T10:00:00Z' }));
    await answer();
    await answer();

    const [first, back, again] = submissions().map((args) => args['p_idempotency_key_hash']);
    expect(back).not.toBe(first);
    expect(again).toBe(back);
  });

  it('forgets the stored result of a reply the host deleted, so the guest can answer again', async () => {
    await answer();
    const key = submissions()[0]!['p_idempotency_key_hash'];
    const stored = { event_id: 'e1', idempotency_key_hash: key };
    db.rows('idempotency_keys').push(
      { id: 'deleted', rsvp_id: null, ...stored },
      { id: 'kept', rsvp_id: 'r9', ...stored },
    );
    await answer();

    expect(db.rows('idempotency_keys').map((row) => row['id'])).toEqual(['kept']);
  });

  it('asks who is coming when nobody was counted', async () => {
    const result = await answer({ adultsCount: '0' });

    expect(result.status).toBe('error');
    expect(Object.keys(result.fieldErrors)).toEqual(['adultsCount']);
    expect(submissions()).toEqual([]);
  });
});

describe('the personal link', () => {
  const confirm = (attendanceStatus: string, attendeeCount = '') =>
    submitPersonalRsvpAction(
      { status: 'idle', message: '' },
      formOf({ attendanceStatus, attendeeCount }),
    );

  it('takes over the answer the same guest gave on the public form', async () => {
    db.rows('rsvps').push(reply());

    expect((await confirm('not_attending')).status).toBe('success');
    expect(db.row('rsvps', 'r1')).toMatchObject({ guest_id: 'ruth' });
    expect(submissions()[0]).toMatchObject({ p_adults: 0, p_dietary: 'כשר למהדרין' });
  });

  it('keeps who is an adult and who a child when the number has not changed', async () => {
    db.rows('rsvps').push(reply());
    await confirm('attending', '4');
    await confirm('attending', '3');

    expect(submissions()[0]).toMatchObject({ p_adults: 2, p_children: 2 });
    expect(submissions()[1]).toMatchObject({ p_adults: 3, p_children: 0 });
  });

  it('saves yes, then no, then yes again as three answers', async () => {
    await confirm('attending', '2');
    db.rows('rsvps').push(reply({ guest_id: 'ruth' }));
    await confirm('not_attending');
    db.row('rsvps', 'r1')!['updated_at'] = '2026-12-02T10:00:00Z';
    await confirm('attending', '2');

    expect(new Set(submissions().map((args) => args['p_idempotency_key_hash'])).size).toBe(3);
  });

  it('does not say thank you when nothing was saved', async () => {
    db.answer('submit_rsvp', () => ({ outcome: 'unauthorised' }));
    expect((await confirm('attending', '1')).status).toBe('error');

    db.rows('rsvps').push(reply());
    db.refuse('update', 'rsvps');
    expect((await confirm('attending', '1')).status).toBe('error');

    db.refuse('select', 'rsvps');
    expect((await confirm('attending', '1')).status).toBe('error');
  });
});

describe('finding the reply of an invited guest', () => {
  it('knows a guest whose number the host corrected since', async () => {
    db.rows('rsvps').push(reply({ guest_id: 'ruth', phone_normalized: '+972500000000' }));
    const { reply: found } = await findGuestReply(db.client as never, 'e1', RUTH);
    expect(found).toMatchObject({ id: 'r1', total: 4 });
  });

  it('leaves alone a reply under the same number that is another guest’s', async () => {
    db.rows('rsvps').push(reply({ guest_id: 'gad' }));
    const { reply: found, failed } = await findGuestReply(db.client as never, 'e1', RUTH);
    expect({ found, failed }).toEqual({ found: null, failed: false });
  });
});
