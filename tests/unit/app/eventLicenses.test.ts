import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase } from '../../setup/fakeSupabase';

let db: ReturnType<typeof fakeSupabase>;
vi.mock('@/lib/server/supabase', () => ({ createPrivilegedClient: () => db.client }));

const {
  canAcceptRsvp,
  getEventLicense,
  getEventLicenses,
  hasPremiumTools,
  recordEventLicense,
  replyQuota,
} = await import('@/app/_lib/eventLicenses');

const recorded = (plan: string, status = 'active', more: Record<string, unknown> = {}) => ({
  id: `${plan}-${status}`,
  entity_type: 'event_license',
  entity_id: 'e1',
  admin_user_id: 'owner',
  created_at: '2026-12-01T00:00:00Z',
  metadata: { plan, status, ...more } as unknown,
});
const licensed = (...rows: ReturnType<typeof recorded>[]) => {
  db = fakeSupabase({ audit_logs: rows });
  return getEventLicense('e1');
};

beforeEach(() => {
  db = fakeSupabase({ audit_logs: [] });
});

describe('the plan of an event', () => {
  it('is the trial until one is recorded, whatever else is known about the event', async () => {
    expect(await licensed()).toMatchObject({ plan: 'trial', status: 'trial' });
    expect(await licensed(recorded('legacy'))).toMatchObject({ plan: 'trial', status: 'trial' });
  });

  it('opens the advanced tools for Premium and Pro, while they are on', async () => {
    expect(hasPremiumTools(await licensed(recorded('premium')))).toBe(true);
    expect(hasPremiumTools(await licensed(recorded('pro')))).toBe(true);
    expect(hasPremiumTools(await licensed(recorded('pro', 'cancelled')))).toBe(false);
    expect(hasPremiumTools(await licensed(recorded('basic')))).toBe(false);
    expect(hasPremiumTools(await licensed())).toBe(false);
  });
});

describe('the record of a plan', () => {
  const row = {
    eventId: 'e1',
    adminUserId: 'owner',
    plan: 'premium',
    status: 'active',
    priceAgorot: 19_900,
    paymentMethod: 'bit',
    paymentReference: '4821',
    notes: 'שולם',
  } as const;

  it('is read back as it was written', async () => {
    await recordEventLicense(row);

    expect(await getEventLicense('e1')).toMatchObject({
      plan: 'premium',
      status: 'active',
      priceAgorot: 19_900,
      paymentMethod: 'bit',
      paymentReference: '4821',
      notes: 'שולם',
      changedBy: 'owner',
    });
    db.refuse('insert', 'audit_logs');
    await expect(recordEventLicense(row)).rejects.toThrow('event license write failed');
  });

  it('counts only where it can be understood', async () => {
    const unreadable = { ...recorded('pro'), metadata: 'pro' };
    db = fakeSupabase({
      audit_logs: [unreadable, { ...recorded('pro'), entity_id: null }, recorded('pro', 'odd')],
    });
    expect(await getEventLicense('e1')).toMatchObject({ plan: 'trial' });

    const odd = await licensed(
      recorded('basic', 'active', { payment_method: 'shells', payment_reference: ' ' }),
    );
    expect(odd).toMatchObject({ paymentMethod: null, paymentReference: null, priceAgorot: 0 });
  });

  it('leaves an event on the trial when the plans cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db = fakeSupabase({ audit_logs: [recorded('pro')] });
    db.refuse('select', 'audit_logs');

    expect(await getEventLicense('e1')).toMatchObject({ plan: 'trial' });
    expect(log).toHaveBeenCalledOnce();
    expect((await getEventLicenses([])).size).toBe(0);
  });
});

describe('the room left for replies', () => {
  it('is reported before it runs out', async () => {
    const basic = await licensed(recorded('basic'));
    expect(replyQuota(basic, 239).state).toBe('open');
    expect(replyQuota(basic, 240)).toEqual({ used: 240, limit: 300, state: 'near' });
    expect(replyQuota(basic, 300).state).toBe('full');
    expect(replyQuota(await licensed(), 8).state).toBe('near');
  });

  it('is closed while the plan is not on', async () => {
    for (const status of ['pending_payment', 'cancelled', 'refunded']) {
      expect(replyQuota(await licensed(recorded('pro', status)), 0).state).toBe('closed');
    }
  });
});

describe('taking in a reply', () => {
  it('stops at the limit, except for whoever has answered already', async () => {
    const basic = await licensed(recorded('basic'));
    expect(canAcceptRsvp(basic, 299, false)).toBe(true);
    expect(canAcceptRsvp(basic, 300, false)).toBe(false);
    expect(canAcceptRsvp(basic, 300, true)).toBe(true);
  });

  it('knows no such thing as a paid trial', async () => {
    expect(canAcceptRsvp(await licensed(recorded('trial')), 0, false)).toBe(false);
  });
});
