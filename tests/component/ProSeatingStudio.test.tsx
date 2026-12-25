import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { ProSeatingGuest, ProSeatingTable } from '@/lib/proSeating';

const saveSeating = vi.fn(async (_state: unknown, _form: FormData) => ({
  status: 'success' as const,
  message: 'נשמר',
}));

vi.mock('@/app/actions/manageProSeating', () => ({
  saveProTablesAction: vi.fn(),
  saveProGuestSeatingAction: saveSeating,
  autoSeatGuestsAction: vi.fn(),
  clearUnlockedSeatingAction: vi.fn(),
  restoreSeatingSnapshotAction: vi.fn(),
  saveSeatingSnapshotAction: vi.fn(),
}));

const { ProSeatingStudio } = await import('@/features/admin/ProSeatingStudio');
const { VisualSeatingFloor } = await import('@/features/admin/VisualSeatingFloor');

const tables: readonly ProSeatingTable[] = [
  {
    id: 't1',
    name: 'חברים',
    shape: 'round',
    capacity: 10,
    zone: null,
    notes: null,
    sortOrder: 0,
  },
];

function guest(id: string, values: Partial<ProSeatingGuest> = {}): ProSeatingGuest {
  return {
    id,
    fullName: `אורח ${id}`,
    partySize: 1,
    tableId: null,
    tableName: null,
    seatNumber: null,
    seatingGroup: null,
    familySide: null,
    mealPreference: null,
    accessibilityNeeds: null,
    priority: 0,
    seatLocked: false,
    ...values,
  };
}

const studio = (guests: readonly ProSeatingGuest[]) => (
  <ProSeatingStudio eventId="e1" guests={guests} tables={tables} snapshots={[]} />
);

describe('the guest table of the studio', () => {
  /** An automatic seating changed the list under this form, which still said "no table". */
  it('shows the seats the server holds now, so that saving does not take them away', () => {
    const { rerender } = render(studio([guest('1')]));
    expect(screen.getByLabelText('שולחן עבור אורח 1')).toHaveValue('');

    rerender(studio([guest('1', { tableId: 't1', tableName: 'חברים', seatLocked: true })]));
    expect(screen.getByLabelText('שולחן עבור אורח 1')).toHaveValue('t1');
    expect(screen.getByLabelText('נעילת מקום עבור אורח 1')).toHaveValue('true');
  });

  it('draws fifty guests at a time, and prints all of them', async () => {
    const user = userEvent.setup();
    render(studio(Array.from({ length: 120 }, (_, index) => guest(String(index + 1)))));
    const shown = () => screen.getAllByLabelText(/^שולחן עבור/).length;
    const pages = within(screen.getByRole('navigation', { name: 'עמודי המוזמנים' }));

    expect(shown()).toBe(50);
    expect(pages.getByRole('button', { name: 'הקודמים' })).toBeDisabled();

    await user.click(pages.getByRole('button', { name: 'הבאים' }));
    await user.click(pages.getByRole('button', { name: 'הבאים' }));
    expect(shown()).toBe(20);
    expect(pages.getByRole('button', { name: 'הבאים' })).toBeDisabled();
    expect(pages.getByText('101 עד 120 מתוך 120')).toBeInTheDocument();

    // A search starts from its own first page.
    await user.type(screen.getByLabelText('חיפוש מוזמן, קבוצה או שולחן'), 'אורח 7');
    expect(screen.getByLabelText('שולחן עבור אורח 7')).toBeInTheDocument();

    const printed = document.querySelector('table.print\\:table tbody')!;
    expect(printed.children).toHaveLength(120);
  });
});

describe('the floor map', () => {
  it('sends the guests who were moved, and nobody else', async () => {
    const user = userEvent.setup();
    render(<VisualSeatingFloor eventId="e1" guests={[guest('1'), guest('2')]} tables={tables} />);

    await user.click(screen.getByRole('button', { name: /^אורח 2,/ }));
    await user.click(screen.getByRole('button', { name: /שיבוץ המוזמן הנבחר אל חברים/ }));
    await user.click(screen.getByRole('button', { name: /שמירת מפת האולם/ }));

    expect(await screen.findByText('נשמר')).toBeInTheDocument();
    const form = saveSeating.mock.calls[0]![1];
    expect(form.getAll('guestId')).toEqual(['2']);
    expect(form.getAll('guestTableId')).toEqual(['t1']);
  });

  it('follows the server when the seating changes, and keeps its message', () => {
    const { rerender } = render(
      <VisualSeatingFloor eventId="e1" guests={[guest('1')]} tables={tables} />,
    );
    const seated = [guest('1', { tableId: 't1', tableName: 'חברים' })];
    rerender(<VisualSeatingFloor eventId="e1" guests={seated} tables={tables} />);

    expect(document.querySelectorAll('input[name="guestId"]')).toHaveLength(0);
    expect(screen.queryAllByText(/1\/10/).length).toBeGreaterThan(0);
  });
});
