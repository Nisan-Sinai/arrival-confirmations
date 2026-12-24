import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EVENT_TYPES, type EventType } from '@/config/eventTypes';
import { invitationLook } from '@/features/invite/palette';
import { DEFAULT_EVENT_BRANDING, type EventBranding } from '@/lib/premiumEventTools';
import type { PublicEvent } from '@/repositories/eventRepository';

/**
 * The invitation a guest opens.
 *
 * Two defects reached real guests through this component, and both are pinned here.
 *
 * The first was the clock. The countdown target was built by handing a wall-clock string
 * to `TZDate`, which parses it in the *server's* zone; the servers are in UTC, so a 19:30
 * chuppah counted down to 19:30 UTC — two hours after the ceremony in winter, three in
 * summer. The target is asserted as an absolute instant, so the test cannot pass on a
 * machine that happens to share Israel's offset.
 *
 * The second was the artwork: a teddy bear and baby shoes on every invitation, weddings
 * included. The artwork is now the bouquet around the card, one for each kind of event.
 */

vi.mock('@/features/invite/Countdown', () => ({
  Countdown: ({ targetMs }: { targetMs: number }) => (
    <output data-testid="target">{targetMs}</output>
  ),
}));

const { InvitationCard } = await import('@/features/invite/InvitationCard');
const { InvitationStage } = await import('@/features/invite/InvitationStage');

function event(overrides: Partial<PublicEvent> = {}): PublicEvent {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    public_id: 'public-id',
    event_type: 'wedding',
    title: 'החתונה',
    hosts_names: 'משפחת כהן ומשפחת לוי',
    honoree_display_name: 'נועה ואיתי',
    event_date: '2026-12-15',
    ceremony_time: '19:30:00',
    reception_time: '18:30:00',
    venue_name: 'אולמי הדר',
    address: 'דרך השלום 12, תל אביב',
    waze_url: null,
    google_maps_url: null,
    gift_url: null,
    contact_phone: null,
    description: null,
    side_a_label: null,
    side_b_label: null,
    ...overrides,
  };
}

function renderStage(eventType: EventType, branding: Partial<EventBranding> = {}) {
  const chosen = { ...DEFAULT_EVENT_BRANDING, ...branding };
  return render(
    <InvitationStage
      event={event({ event_type: eventType })}
      branding={chosen}
      bouquet={invitationLook(eventType, chosen).bouquet}
      label="ההזמנה"
    />,
  );
}

const flowers = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[data-bouquet]'),
];

describe('InvitationCard countdown target', () => {
  it('counts down to the ceremony in Israel time on a winter date', () => {
    render(<InvitationCard event={event()} />);
    // 19:30 at +02:00.
    expect(Number(screen.getByTestId('target').textContent)).toBe(Date.UTC(2026, 11, 15, 17, 30));
  });

  it('counts down to the ceremony in Israel time on a summer date', () => {
    render(<InvitationCard event={event({ event_date: '2026-08-15' })} />);
    // 19:30 at +03:00.
    expect(Number(screen.getByTestId('target').textContent)).toBe(Date.UTC(2026, 7, 15, 16, 30));
  });

  it('falls back to midday when the host left the ceremony time blank', () => {
    render(<InvitationCard event={event({ ceremony_time: null })} />);
    expect(Number(screen.getByTestId('target').textContent)).toBe(Date.UTC(2026, 11, 15, 10, 0));
  });
});

describe('the flowers on an invitation', () => {
  it('gives every kind of event a bouquet of its own', () => {
    const seen = new Set<string>();
    for (const type of EVENT_TYPES) {
      const { container, unmount } = renderStage(type);
      const bouquets = new Set(flowers(container).map((picture) => picture.dataset['bouquet']));
      expect([...bouquets], type).toEqual([type]);
      seen.add(type);
      unmount();
    }
    expect(seen.size).toBe(EVENT_TYPES.length);
  });

  it('draws as many flowers as the style the host chose', () => {
    for (const [invitationStyle, pictures] of [
      ['classic', 2],
      ['modern', 1],
      ['minimal', 1],
    ] as const) {
      const { container, unmount } = renderStage('wedding', { invitationStyle });
      expect(flowers(container), invitationStyle).toHaveLength(pictures);
      unmount();
    }
  });

  it('hides them from assistive technology, and gives the image no name', () => {
    const { container } = renderStage('wedding');
    for (const picture of flowers(container)) {
      expect(picture).toHaveAttribute('aria-hidden', 'true');
    }
    for (const image of container.querySelectorAll('img')) expect(image).toHaveAttribute('alt', '');
  });
});
