import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/app/actions/submitPersonalRsvp', () => ({
  submitPersonalRsvpAction: vi.fn(async () => ({ status: 'idle', message: '' })),
}));

import { submitPersonalRsvpAction, type PersonalRsvpState } from '@/app/actions/submitPersonalRsvp';
import { PersonalRsvpButtons } from '@/features/rsvp/PersonalRsvpButtons';

const submitAction = vi.mocked(submitPersonalRsvpAction);

describe('PersonalRsvpButtons', () => {
  beforeEach(() => {
    submitAction.mockReset().mockResolvedValue({ status: 'idle', message: '' });
  });

  it('lets a personal invite choose and submit how many people are attending', async () => {
    render(
      <PersonalRsvpButtons
        guestName="אבי"
        partySize={1}
        currentStatus={null}
        currentAttendeeCount={null}
      />,
    );

    expect(screen.getByText('שלב 1: כמה אנשים מגיעים?')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'שלב 2: מה התשובה שלכם?' })).toBeInTheDocument();
    // Nothing answered yet, so the floating "reply" link still has a job to do.
    expect(document.querySelector('[data-rsvp-answered]')).toBeNull();

    const countInput = screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' });
    expect(countInput).toHaveValue(1);
    expect(countInput).toHaveAttribute('min', '1');
    expect(countInput).toHaveAttribute('max', '30');
    fireEvent.click(screen.getByRole('button', { name: 'עוד אנשים' }));
    expect(countInput).toHaveValue(2);

    fireEvent.click(screen.getByRole('button', { name: /^מגיע\/ה/ }));

    await waitFor(() => expect(submitAction).toHaveBeenCalledTimes(1));
    const submittedFormData = submitAction.mock.calls[0]?.[1];
    expect(submittedFormData?.get('attendeeCount')).toBe('2');
    expect(submittedFormData?.get('attendanceStatus')).toBe('attending');
  });

  it('restores the count from an existing attending response', () => {
    render(
      <PersonalRsvpButtons
        guestName="אבי"
        partySize={1}
        currentStatus="attending"
        currentAttendeeCount={5}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' })).toHaveValue(5);
    const currentSelection = screen.getByText('מגיע/ה', { selector: 'strong' }).closest('p');
    expect(currentSelection).toHaveTextContent('מגיע/ה · 5 אנשים');
    expect(document.querySelector('[data-rsvp-answered]')).not.toBeNull();
    const selectedAnswer = screen.getByRole('button', { name: /^מגיע\/ה/ });
    expect(selectedAnswer).toHaveAttribute('aria-pressed', 'true');
    expect(selectedAnswer.querySelector('svg')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^לא מגיע\/ה/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('uses the host party size as the initial suggestion when available', () => {
    render(
      <PersonalRsvpButtons
        guestName="משפחת כהן"
        partySize={6}
        currentStatus={null}
        currentAttendeeCount={null}
      />,
    );

    expect(screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' })).toHaveValue(6);
  });

  it('does not decrement below one person', () => {
    render(
      <PersonalRsvpButtons
        guestName="אבי"
        partySize={1}
        currentStatus={null}
        currentAttendeeCount={null}
      />,
    );

    const countInput = screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' });
    fireEvent.click(screen.getByRole('button', { name: 'פחות אנשים' }));

    expect(countInput).toHaveValue(1);
  });

  it('does not increment above thirty people', () => {
    render(
      <PersonalRsvpButtons
        guestName="משפחת כהן"
        partySize={30}
        currentStatus="attending"
        currentAttendeeCount={30}
      />,
    );

    const countInput = screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' });
    fireEvent.click(screen.getByRole('button', { name: 'עוד אנשים' }));

    expect(countInput).toHaveValue(30);
  });

  it('disables the count controls and answers while the response is pending', async () => {
    let resolveSubmission!: (state: PersonalRsvpState) => void;
    const pendingSubmission = new Promise<PersonalRsvpState>((resolve) => {
      resolveSubmission = resolve;
    });
    submitAction.mockReturnValue(pendingSubmission);

    render(
      <PersonalRsvpButtons
        guestName="אבי"
        partySize={1}
        currentStatus={null}
        currentAttendeeCount={null}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^מגיע\/ה/ }));

    expect(await screen.findByRole('status')).toHaveTextContent('שומר את הבחירה');
    const countInput = screen.getByRole('spinbutton', { name: 'שלב 1: כמה אנשים מגיעים?' });
    const incrementButton = screen.getByRole('button', { name: 'עוד אנשים' });
    expect(countInput).toBeDisabled();
    expect(incrementButton).toBeDisabled();
    expect(screen.getByRole('button', { name: /^מגיע\/ה/ })).toBeDisabled();

    fireEvent.click(incrementButton);
    expect(countInput).toHaveValue(1);

    await act(async () => {
      resolveSubmission({ status: 'idle', message: '' });
      await pendingSubmission;
    });
  });
});
