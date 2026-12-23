import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/actions/adminGuestFileImport', () => ({
  adminImportGuestFileAction: vi.fn(),
}));

vi.mock('@/app/actions/adminGuestImports', () => ({
  adminImportPhoneContactsAction: vi.fn(),
}));

vi.mock('@/app/actions/manageAdminCustomerEvent', () => ({
  adminDeleteGuestAction: vi.fn(),
  adminResetGuestListAction: vi.fn(),
  adminSaveGuestAction: vi.fn(),
}));

vi.mock('@/app/actions/manageGuests', () => ({
  deleteGuestAction: vi.fn(),
  importGuestFileAction: vi.fn(),
  importPhoneContactsAction: vi.fn(),
  resetGuestListAction: vi.fn(),
  saveGuestAction: vi.fn(),
  toggleGuestCheckInAction: vi.fn(),
}));

const { GuestManagementPanel } = await import('@/features/admin/GuestManagementPanel');

const guests = [
  {
    id: 'g1',
    fullName: 'ישראל ישראלי',
    phone: '050-1234567',
    email: 'israel@example.com',
    partySize: 3,
    tableName: 'משפחה',
    seatNumber: '1',
    notes: null,
    checkedInAt: null,
  },
  {
    id: 'g2',
    fullName: 'שרה כהן',
    phone: '052-7654321',
    email: null,
    partySize: 2,
    tableName: 'VIP',
    seatNumber: null,
    notes: null,
    checkedInAt: '2026-07-29T17:05:00.000Z',
  },
] as const;

describe('GuestManagementPanel', () => {
  it('shows a useful list summary', () => {
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    expect(screen.getByText('2 רשומות')).toBeInTheDocument();
    expect(screen.getByText('5 אנשים')).toBeInTheDocument();
    expect(screen.getByText('2 שובצו')).toBeInTheDocument();
  });

  it('filters the guest list by name, phone, email or table', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    await user.type(screen.getByLabelText('חיפוש ברשימה'), 'VIP');

    expect(screen.getByText('שרה כהן')).toBeInTheDocument();
    expect(screen.queryByText('ישראל ישראלי')).not.toBeInTheDocument();
  });

  it('offers a one-click way to clear a search with no results', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    await user.type(screen.getByLabelText('חיפוש ברשימה'), 'לא קיים');
    expect(screen.getByText('לא נמצאו מוזמנים מתאימים')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ניקוי החיפוש' }));
    expect(screen.getByText('ישראל ישראלי')).toBeInTheDocument();
    expect(screen.getByText('שרה כהן')).toBeInTheDocument();
  });

  it('folds the optional fields of a new guest on a phone, and only of a new one', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);
    const table = screen.getByLabelText('שולחן').closest('.max-sm\\:hidden');
    expect(table).not.toBeNull();

    const toggle = screen.getByRole('button', { name: 'אימייל, שולחן, מושב והערות' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(table).not.toHaveClass('max-sm:hidden');

    // A saved table number must never look as though it had been lost.
    await user.click(screen.getByText('ישראל ישראלי'));
    const saved = screen.getByDisplayValue('משפחה');
    expect(saved.closest('.max-sm\\:hidden')).toBeNull();
  });

  it('mounts a row edit form only once the row is opened', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    // The heavy per-row edit form (seven fields, a submit-status hook, a delete form) is
    // not in the DOM while the row is collapsed — rendering one per guest up front is what
    // froze large lists.
    expect(screen.queryByRole('button', { name: 'שמירת שינויים' })).not.toBeInTheDocument();

    await user.click(screen.getByText('ישראל ישראלי'));

    expect(screen.getByRole('button', { name: 'שמירת שינויים' })).toBeInTheDocument();
  });

  it('offers the address book only where the browser can open one', () => {
    const { unmount } = render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    expect(screen.queryByRole('button', { name: 'בחירה מאנשי הקשר בטלפון' })).toBeNull();
    expect(screen.getByText(/בטלפון אנדרואיד, בדפדפן Chrome/)).toBeInTheDocument();
    expect(screen.getByLabelText('הדבקת רשימה')).toBeInTheDocument();
    unmount();

    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { contacts: {} }));
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);
    expect(screen.getByRole('button', { name: 'בחירה מאנשי הקשר בטלפון' })).toBeEnabled();
    vi.unstubAllGlobals();
  });

  it('keeps both forms closed above a list, and open while there is none', () => {
    const forms = () =>
      [...document.querySelectorAll<HTMLDetailsElement>('[data-section-disclosure]')].map(
        (details) => details.open,
      );

    const { unmount } = render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);
    expect(forms()).toEqual([false, false]);
    unmount();

    render(<GuestManagementPanel mode="owner" eventId="e1" guests={[]} />);
    expect(forms()).toEqual([true, true]);
  });

  it('comes back to the guest whose edit was refused, not to the form for a new one', () => {
    render(
      <GuestManagementPanel
        mode="owner"
        eventId="e1"
        guests={guests}
        error="guest-duplicate"
        refusedGuestId="g2"
      />,
    );

    expect(screen.getByDisplayValue('שרה כהן')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('ישראל ישראלי')).toBeNull();
    expect(
      document.querySelector<HTMLDetailsElement>('#manual-add [data-section-disclosure]')?.open,
    ).toBe(false);
  });

  it('refuses a wrong number before it is sent, so nothing typed is lost', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={[]} />);
    const phone = screen.getByLabelText<HTMLInputElement>(/^טלפון/);

    await user.type(phone, '123');
    expect(phone.validationMessage).toBe('מספר הטלפון אינו תקין.');

    await user.clear(phone);
    await user.type(phone, '052-7654321');
    expect(phone).toBeValid();
  });

  it('comes back to the form that was just used', () => {
    const open = (id: string) =>
      document.querySelector<HTMLDetailsElement>(`#${id} [data-section-disclosure]`)?.open;

    const { unmount } = render(
      <GuestManagementPanel mode="owner" eventId="e1" guests={guests} saved="guest-added" />,
    );
    expect([open('manual-add'), open('phone-import')]).toEqual([true, false]);
    unmount();

    const refused = render(
      <GuestManagementPanel mode="owner" eventId="e1" guests={guests} error="guest-save" />,
    );
    expect([open('manual-add'), open('phone-import')]).toEqual([true, false]);
    refused.unmount();

    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} error="file-format" />);
    expect([open('manual-add'), open('phone-import')]).toEqual([false, true]);
  });

  it('offers a guarded reset-all action only when guests exist', async () => {
    const user = userEvent.setup();
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} />);

    const reset = screen.getByRole('button', { name: 'מחיקת כל המוזמנים' });
    expect(reset).toBeInTheDocument();

    // The question is asked by the page, in the page's language, not by `window.confirm`.
    await user.click(reset);
    const dialog = screen.getByRole('dialog', { name: 'למחוק את כל 2 המוזמנים מהאירוע?' });
    expect(dialog).toHaveTextContent('הפעולה תאפס גם נתוני הושבה ומעקב ולא ניתן לבטל אותה.');

    // Cancelling closes it without touching the form.
    await user.click(within(dialog).getByRole('button', { name: 'ביטול' }));
    expect(
      screen.queryByRole('dialog', { name: 'למחוק את כל 2 המוזמנים מהאירוע?' }),
    ).not.toBeInTheDocument();
  });

  it('explains that a repeated phone number was merged into the newer details', () => {
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} saved="guest-merged" />);

    expect(
      screen.getByText('המספר כבר היה ברשימה — הפרטים עודכנו לפי הרשומה החדשה.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['event-draft', /ההזמנה עדיין בטיוטה/],
    ['guest-email', /כתובת האימייל/],
    ['file-columns', /עמודות של שם וטלפון/],
    ['invite-link', /יצירת הקישור האישי נכשלה/],
  ])('has words for %s', (error, words) => {
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={guests} error={error} />);
    expect(screen.getByRole('alert')).toHaveTextContent(words);
  });

  it('turns an empty list into clear next actions', () => {
    render(<GuestManagementPanel mode="owner" eventId="e1" guests={[]} />);

    expect(screen.getByText('עדיין אין מוזמנים ברשימה')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'הוספת מוזמן' })).toHaveAttribute(
      'href',
      '#manual-add',
    );
    expect(screen.getByRole('link', { name: 'ייבוא רשימה' })).toHaveAttribute(
      'href',
      '#phone-import',
    );
    expect(screen.queryByRole('button', { name: 'מחיקת כל המוזמנים' })).not.toBeInTheDocument();
  });
});

/**
 * Arrival check-in.
 *
 * An RSVP is a promise made weeks ahead; on the night the host needs the other number.
 * The control lives in the row header rather than behind the edit panel because it is
 * used standing at a door with a queue behind them.
 */
describe('arrival check-in', () => {
  it('offers the mark to a guest who has not arrived, and reads back the one who has', () => {
    render(<GuestManagementPanel mode="owner" eventId="event-1" guests={guests} />);

    expect(screen.getByRole('button', { name: /סימון הגעה/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^הגיע$/ })).toBeInTheDocument();
  });

  it('announces the arrived state to assistive technology', () => {
    render(<GuestManagementPanel mode="owner" eventId="event-1" guests={guests} />);

    expect(screen.getByRole('button', { name: /סימון הגעה/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: /^הגיע$/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('sends the state it is leaving, so a double tap settles on one answer', () => {
    render(<GuestManagementPanel mode="owner" eventId="event-1" guests={guests} />);

    const unmarked = screen.getByRole('button', { name: /סימון הגעה/ }).closest('form');
    const marked = screen.getByRole('button', { name: /^הגיע$/ }).closest('form');

    expect(unmarked?.querySelector('input[name="checkedIn"]')).toHaveValue('true');
    expect(marked?.querySelector('input[name="checkedIn"]')).toHaveValue('false');
  });

  it('is absent for a platform admin, who is not the one at the door', () => {
    render(<GuestManagementPanel mode="admin" eventId="event-1" guests={guests} />);

    expect(screen.queryByRole('button', { name: /סימון הגעה/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^הגיע$/ })).not.toBeInTheDocument();
  });
});
