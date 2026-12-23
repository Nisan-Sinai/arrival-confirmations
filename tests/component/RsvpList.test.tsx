import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/actions/manageRsvp', () => ({
  updateRsvpAction: vi.fn(),
  deleteRsvpAction: vi.fn(),
}));

const { RsvpList } = await import('@/features/admin/RsvpList');

const reply = {
  id: 'r1',
  full_name: 'דנה לוי',
  phone_normalized: '+972501234567',
  attendance_status: 'attending',
  adults_count: 2,
  children_count: 1,
  babies_count: 0,
  dietary_requirements: 'צמחוני',
  notes: 'נגיע מאוחר',
} as const;

const declined = {
  ...reply,
  id: 'r2',
  full_name: 'יוסי כהן',
  attendance_status: 'not_attending',
  adults_count: 0,
  children_count: 0,
  dietary_requirements: null,
  notes: null,
} as const;

/** Every value in a row has lost its printed caption, so the caption has to be heard. */
describe('RsvpList', () => {
  it('names every value of a reply for a screen reader', () => {
    render(<RsvpList rows={[reply]} eventId="e1" />);

    const row = screen.getByRole('listitem');
    expect(row).toHaveTextContent('שם: דנה לוי');
    expect(row).toHaveTextContent(/טלפון: .*050/);
    expect(row).toHaveTextContent('סטטוס: מגיע');
    expect(row).toHaveTextContent('כמות: 3 (2/1/0)');
    expect(row).toHaveTextContent('תזונה והערות: צמחונינגיע מאוחר');
  });

  it('shows one dash, not two, where a guest left no details', () => {
    render(<RsvpList rows={[declined]} eventId="e1" />);

    expect(screen.getByRole('listitem')).toHaveTextContent(/תזונה והערות: —$/);
  });

  it('asks before deleting, and lets the host back out', async () => {
    const user = userEvent.setup();
    render(<RsvpList rows={[reply, declined]} eventId="e1" />);
    const row = screen.getAllByRole('listitem')[0]!;

    await user.click(within(row).getByRole('button', { name: 'מחיקת התשובה של דנה לוי' }));
    expect(within(row).getByRole('button', { name: 'למחוק?' })).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'ביטול' }));
    expect(within(row).queryByRole('button', { name: 'למחוק?' })).not.toBeInTheDocument();
  });

  it('shows the status that was saved, not the one the row was opened with', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RsvpList rows={[reply]} eventId="e1" />);
    await user.click(screen.getByRole('button', { name: 'עריכת התשובה של דנה לוי' }));
    expect(screen.getByLabelText('סטטוס')).toHaveValue('attending');

    rerender(<RsvpList rows={[{ ...reply, attendance_status: 'maybe' }]} eventId="e1" />);
    expect(screen.getByLabelText('סטטוס')).toHaveValue('maybe');
  });
});
