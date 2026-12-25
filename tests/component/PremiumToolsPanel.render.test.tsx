import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/actions/managePremiumTools', () => ({
  importGuestsAction: vi.fn(),
  saveBrandingAction: vi.fn(),
  saveSeatingAction: vi.fn(),
}));
vi.mock('@/app/actions/manageProSeating', () => ({
  saveProTablesAction: vi.fn(),
  saveProGuestSeatingAction: vi.fn(),
  autoSeatGuestsAction: vi.fn(),
  clearUnlockedSeatingAction: vi.fn(),
  restoreSeatingSnapshotAction: vi.fn(),
  saveSeatingSnapshotAction: vi.fn(),
}));

const { PremiumToolsPanel } = await import('@/features/admin/PremiumToolsPanel');

const branding = {
  primaryColor: '#5B3A29',
  accentColor: '#B58B4A',
  logoUrl: null,
  invitationStyle: 'classic',
};

const guest = {
  id: 'g1',
  fullName: 'דוד כהן',
  phone: '050-1234567',
  partySize: 2,
  tableId: null,
  tableName: null,
  seatNumber: null,
  seatingGroup: null,
  familySide: null,
  mealPreference: null,
  accessibilityNeeds: null,
  priority: 0,
  seatLocked: false,
  attendanceStatus: null,
};

describe('PremiumToolsPanel renders on the guest page', () => {
  it('renders the Pro suite without throwing', () => {
    expect(() =>
      render(
        <PremiumToolsPanel
          eventId="e1"
          guests={[guest]}
          branding={branding}
          isPro
          attendeeLimit={2500}
          seatingTables={[]}
          snapshots={[]}
        />,
      ),
    ).not.toThrow();
  });

  it('renders the locked preview without throwing', () => {
    expect(() =>
      render(
        <PremiumToolsPanel
          eventId="e1"
          guests={[guest]}
          branding={branding}
          isPro={false}
          attendeeLimit={1000}
          seatingTables={[]}
          snapshots={[]}
          locked
        />,
      ),
    ).not.toThrow();
  });

  it('keeps each tool behind its own row, and shows them open only behind the glass', () => {
    const props = {
      eventId: 'e1',
      guests: [guest],
      branding,
      isPro: false,
      attendeeLimit: 1000,
      seatingTables: [],
      snapshots: [],
    };
    const open = () =>
      [...document.querySelectorAll<HTMLDetailsElement>('[data-section-disclosure]')].map(
        (details) => details.open,
      );

    const { unmount } = render(<PremiumToolsPanel {...props} />);
    expect(open()).toEqual([false, false, false]);
    unmount();

    render(<PremiumToolsPanel {...props} locked />);
    expect(open()).toEqual([true, true, true]);
    // The preview stays out of reach: nothing in it may take focus or a click.
    expect(document.querySelector('[data-section-disclosure]')?.closest('[inert]')).not.toBeNull();
  });

  /** One line of inputs for each guest, on a page that already lists every guest. */
  describe('the seating table', () => {
    const guests = Array.from({ length: 30 }, (_, i) => ({ ...guest, id: `g${i}` }));
    const props = {
      eventId: 'e1',
      guests,
      branding,
      isPro: false,
      attendeeLimit: 1000,
      seatingTables: [],
      snapshots: [],
    };
    const rows = () => document.querySelectorAll('#tool-seating input[name="tableName"]').length;

    it('is built when its row is first opened, and kept after it closes', () => {
      render(<PremiumToolsPanel {...props} />);
      const row = document.querySelector<HTMLDetailsElement>('#tool-seating details')!;
      expect(rows()).toBe(0);

      row.open = true;
      fireEvent(row, new Event('toggle'));
      expect(rows()).toBe(30);
      fireEvent.change(screen.getAllByLabelText('שולחן עבור דוד כהן')[0]!, {
        target: { value: '7' },
      });

      row.open = false;
      fireEvent(row, new Event('toggle'));
      expect(screen.getAllByLabelText('שולחן עבור דוד כהן')[0]).toHaveValue('7');
    });

    it('shows only the first lines behind the glass', () => {
      render(<PremiumToolsPanel {...props} locked />);
      expect(rows()).toBe(12);
    });
  });
});
