import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EVENT_TYPES } from '@/config/eventTypes';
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
 * included.
 */

vi.mock('@/features/invite/Countdown', () => ({
  Countdown: ({ targetMs }: { targetMs: number }) => (
    <output data-testid="target">{targetMs}</output>
  ),
}));

const { InvitationCard } = await import('@/features/invite/InvitationCard');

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

const emblem = (container: HTMLElement): string | null | undefined =>
  container.querySelector('[data-emblem]')?.getAttribute('data-emblem');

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

describe('InvitationCard artwork', () => {
  it('draws the teddy bear on a brit', () => {
    const { container } = render(<InvitationCard event={event({ event_type: 'brit_mila' })} />);
    expect(emblem(container)).toBe('nursery');
  });

  it('puts rings, and nothing from the nursery, on a wedding', () => {
    const { container } = render(<InvitationCard event={event({ event_type: 'wedding' })} />);
    expect(emblem(container)).toBe('wedding');
  });

  it('gives a bat mitzvah a scroll and not a bear', () => {
    const { container } = render(<InvitationCard event={event({ event_type: 'bat_mitzvah' })} />);
    expect(emblem(container)).toBe('mitzvah');
  });

  it('hides the drawing from assistive technology on every kind of event', () => {
    for (const type of EVENT_TYPES) {
      const { container, unmount } = render(<InvitationCard event={event({ event_type: type })} />);
      expect(container.querySelector('[data-emblem]'), type).toHaveAttribute('aria-hidden', 'true');
      unmount();
    }
  });
});

describe('InvitationCard content', () => {
  it('names the occasion, the honoree and the hosts', () => {
    render(<InvitationCard event={event()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'חתונה' })).toBeInTheDocument();
    expect(screen.getByText('נועה ואיתי')).toBeInTheDocument();
    expect(screen.getByText('משפחת כהן ומשפחת לוי')).toBeInTheDocument();
    // 15 December 2026 is a Tuesday; the weekday heads the date.
    expect(screen.getByText(/ביום שלישי/)).toBeInTheDocument();
  });

  it('does not head an unlisted occasion with the words the host picked it by', () => {
    render(<InvitationCard event={event({ event_type: 'other' })} />);
    expect(screen.getByRole('heading', { level: 1, name: 'הזמנה' })).toBeInTheDocument();
    expect(screen.queryByText('אירוע אחר')).not.toBeInTheDocument();
  });

  it('runs the sentence of an unlisted occasion straight into the name', () => {
    render(<InvitationCard event={event({ event_type: 'other' })} />);
    const sentence = screen.getByText(/שמחים להזמינכם לאירוע של/);
    expect(sentence.nextElementSibling).toHaveTextContent('נועה ואיתי');
  });
});
