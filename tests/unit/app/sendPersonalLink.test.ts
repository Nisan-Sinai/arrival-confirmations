import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;

vi.mock('@/lib/server/supabase', () => ({
  createUserClient: () => Promise.resolve(db.client),
  createPrivilegedClient: () => db.client,
}));

const { GET } = await import('@/app/share/guest/[guestId]/route');

function setUp(event: Record<string, unknown>) {
  db = fakeSupabase({
    events: [{ id: 'e1', owner_user_id: 'host-1', title: 'החתונה', is_active: true, ...event }],
    guests: [
      {
        id: 'ruth',
        event_id: 'e1',
        full_name: 'רות לוי',
        phone_normalized: '+972501112222',
        is_active: true,
        invite_token_hash: 'the link she has',
      },
    ],
    invite_sessions: [],
    audit_logs: [],
  });
}

const share = (query = '') =>
  GET(new Request(`https://rsvp.example/share/guest/ruth${query}`), {
    params: Promise.resolve({ guestId: 'ruth' }),
  });

describe('sending a personal link', () => {
  beforeEach(() => setUp({}));

  it('prepares a WhatsApp message with a link of the guest’s own', async () => {
    const response = await share('?format=json');
    const { whatsappUrl } = (await response.json()) as { whatsappUrl: string };

    expect(new URL(whatsappUrl).searchParams.get('phone')).toBe('972501112222');
    expect(new URL(whatsappUrl).searchParams.get('text')).toContain('https://rsvp.example/invite/');
    expect(db.row('guests', 'ruth')!['invite_token_hash']).not.toBe('the link she has');
  });

  it('sends the same link again, and leaves whoever has it open where they are', async () => {
    const link = async () => {
      const { whatsappUrl } = (await (await share('?format=json')).json()) as {
        whatsappUrl: string;
      };
      return /\/invite\/[\w-]{43}/.exec(new URL(whatsappUrl).searchParams.get('text')!)![0];
    };
    db.rows('invite_sessions').push({ id: 'before', guest_id: 'ruth', revoked_at: null });

    const first = await link();
    // The link before this one was another link, so whoever holds it is let go.
    expect(db.row('invite_sessions', 'before')!['revoked_at']).not.toBeNull();

    db.rows('invite_sessions').push({ id: 'now', guest_id: 'ruth', revoked_at: null });
    expect(await link()).toBe(first);
    expect(db.row('invite_sessions', 'now')!['revoked_at']).toBeNull();

    // A corrected number: the first one's owner is left with nothing.
    db.row('guests', 'ruth')!['phone_normalized'] = '+972503334444';
    expect(await link()).not.toBe(first);
    expect(db.row('invite_sessions', 'now')!['revoked_at']).not.toBeNull();
  });

  it('goes back to the guest list when the link could not be saved', async () => {
    db.refuse('update', 'guests');

    expect((await share()).headers.get('location')).toBe(
      'https://rsvp.example/dashboard/events/e1/guests?error=invite-link',
    );
  });

  it('refuses while the event is a draft, and leaves the link the guest has alone', async () => {
    setUp({ is_active: false });

    const asked = await share('?format=json');
    expect(asked.status).toBe(409);
    expect(await asked.json()).toEqual({ error: 'event_unpublished' });

    const opened = await share();
    expect(opened.headers.get('location')).toBe(
      'https://rsvp.example/dashboard/events/e1/guests?error=event-draft',
    );
    expect(db.writes).toEqual([]);
  });

  it('gives nothing away about another host’s guest', async () => {
    setUp({ owner_user_id: 'host-2', is_active: false });

    expect((await share()).headers.get('location')).toBe('https://rsvp.example/dashboard');
    expect(db.writes).toEqual([]);
  });
});
