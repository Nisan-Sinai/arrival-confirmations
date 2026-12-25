import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;
let plan = { plan: 'premium', status: 'active' };
const send = vi.fn(
  (_config: unknown, _message: { recipientPhone: string; invitationUrl: string | null }) =>
    Promise.resolve({ providerMessageId: 'wamid.1' }),
);

vi.mock('@/lib/server/supabase', () => ({ createPrivilegedClient: () => db.client }));
vi.mock('@/app/_lib/platformWhatsAppSettings', () => ({
  loadPlatformWhatsAppSettings: () => Promise.resolve(null),
}));
vi.mock('@/app/_lib/whatsappCloud', () => ({
  readWhatsAppCloudConfig: () => ({ config: {}, missing: [] }),
  sendWhatsAppTemplate: send,
}));
vi.mock('@/app/_lib/eventLicenses', async (original) => ({
  ...(await original<typeof import('@/app/_lib/eventLicenses')>()),
  getEventLicenses: (ids: string[]) => Promise.resolve(new Map(ids.map((id) => [id, plan]))),
}));

const { GET } = await import('@/app/api/cron/whatsapp-reminders/route');

const EVENT = { id: 'e1', title: 'החתונה', is_active: true };
const RUTH = {
  id: 'ruth',
  event_id: 'e1',
  full_name: 'רות לוי',
  phone_normalized: '+972501112222',
  is_active: true,
};

function queue(message: Record<string, unknown> = {}) {
  db = fakeSupabase({
    guests: [{ ...RUTH }],
    invite_sessions: [],
    event_messages: [
      {
        id: 'm1',
        event_id: 'e1',
        guest_id: 'ruth',
        recipient_phone: '+972599999999',
        message_kind: 'reminder',
        message_note: null,
        attempt_count: 0,
        status: 'pending',
        scheduled_for: '2026-01-01T00:00:00Z',
        events: EVENT,
        guests: RUTH,
        ...message,
      },
    ],
  });
}

const run = (secret = 'the-secret') =>
  GET(
    new Request('https://rsvp.example/api/cron/whatsapp-reminders', {
      headers: { authorization: `Bearer ${secret}` },
    }),
  );

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 'the-secret');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://rsvp.example');
  send.mockClear();
  plan = { plan: 'premium', status: 'active' };
  queue();
});

describe('the queue of WhatsApp messages', () => {
  it('writes to the number on the guest list, whatever number the row holds', async () => {
    expect(await (await run()).json()).toEqual({ processed: 1, sent: 1, failed: 0 });
    expect(send.mock.calls[0]![1].recipientPhone).toBe('+972501112222');
    expect(send.mock.calls[0]![1].invitationUrl).toContain('https://rsvp.example/invite/');
    expect(db.row('event_messages', 'm1')).toMatchObject({ status: 'sent' });
  });

  it('sends thanks without a link, and after the invitation was taken down as well', async () => {
    queue({ message_kind: 'thanks', events: { ...EVENT, is_active: false } });

    expect(await (await run()).json()).toEqual({ processed: 1, sent: 1, failed: 0 });
    expect(send.mock.calls[0]![1].invitationUrl).toBeNull();
  });

  it('does not send a reminder whose link could not be saved', async () => {
    db.rows('guests').length = 0;

    expect(await (await run()).json()).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(db.row('event_messages', 'm1')).toMatchObject({
      error_message: 'invite_token_write_failed',
    });
  });

  it.each([
    ['premium_required', {}, { plan: 'basic', status: 'active' }],
    ['premium_required', {}, { plan: 'pro', status: 'cancelled' }],
    ['guest_not_on_list', { guests: { ...RUTH, is_active: false } }, undefined],
    ['guest_not_on_list', { guests: { ...RUTH, event_id: 'e2' } }, undefined],
    ['invalid_phone', { guests: { ...RUTH, phone_normalized: '+12025550123' } }, undefined],
    ['event_unpublished', { events: { ...EVENT, is_active: false } }, undefined],
    ['invalid_queue_row', { guests: null }, undefined],
    ['invalid_queue_row', { message_kind: 'advert' }, undefined],
  ])('sends nothing and says why: %s', async (reason, message, onPlan) => {
    if (onPlan !== undefined) plan = onPlan;
    queue(message);

    expect(await (await run()).json()).toEqual({ processed: 1, sent: 0, failed: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(db.row('event_messages', 'm1')).toMatchObject({
      status: 'failed',
      error_message: reason,
    });
  });

  it('answers nobody without the secret', async () => {
    expect((await run('a-guess')).status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });
});
