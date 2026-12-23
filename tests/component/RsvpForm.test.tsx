import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RsvpFormState } from '@/app/actions/submitRsvp';

/**
 * The guest-facing form, exercised as a guest uses it (§6, §9).
 *
 * These specs are all about one failure, and it is the most expensive one this product
 * has: React resets an uncontrolled form once its action resolves. A guest who mistyped
 * a phone number used to get the form back empty — name, head counts and dietary note
 * gone — with a red message pointing at the single field they had got wrong. On a phone,
 * at a bus stop, that is not a correction; that is an abandonment, and the host never
 * learns the guest tried.
 *
 * The Server Action is stubbed because it is server code — it reaches Supabase, hashes
 * an idempotency key and consumes a rate limit. What is under test here is what the
 * component does with the state the action returns, which is exactly the seam the stub
 * sits on.
 */

const actionResult = { current: { status: 'idle', message: '', fieldErrors: {} } as RsvpFormState };

vi.mock('@/app/actions/submitRsvp', () => ({
  submitRsvpAction: (_state: RsvpFormState, _formData: FormData) =>
    Promise.resolve(actionResult.current),
}));

const { RsvpForm } = await import('@/features/rsvp/RsvpForm');

function renderForm() {
  return render(<RsvpForm eventId="event-1" sideALabel="צד החתן" sideBLabel="צד הכלה" />);
}

const submit = () => screen.getByRole('button', { name: 'שליחת אישור הגעה' });

beforeEach(() => {
  actionResult.current = { status: 'idle', message: '', fieldErrors: {} };
});

describe('RsvpForm', () => {
  /**
   * The heading is split into animated words, and this asserts it still announces as one.
   *
   * Worth a test of its own because of where it sits: this is the page a family sends to
   * its guests, and the split puts every word behind `aria-hidden` with the sentence
   * carried by a single visually hidden node. Get that wrong and a screen reader reads a
   * heading of disconnected fragments — on the one screen in the product that has to work
   * for someone who was handed a link and nothing else. Every other assertion in this file
   * and in the e2e suite matches the submit *button*, so nothing was covering it.
   */
  it('announces its heading as one phrase', () => {
    renderForm();

    expect(screen.getByRole('heading', { name: 'אישור הגעה' })).toBeInTheDocument();
  });

  it('shows the two family sides the event was configured with', () => {
    renderForm();

    expect(screen.getByRole('option', { name: 'צד החתן' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'צד הכלה' })).toBeInTheDocument();
  });

  it('starts on "we will be there", with the head counts showing', () => {
    renderForm();

    expect(screen.getByRole('radio', { name: 'נגיע בשמחה' })).toBeChecked();
    expect(screen.getByLabelText('מבוגרים')).toHaveValue(1);
  });

  /** Counts are meaningless once a guest has declined, and asking for them is noise. */
  it('hides the head counts once a guest says they cannot come', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));

    expect(screen.getByLabelText('מבוגרים')).not.toBeVisible();
  });

  /** One mistaken tap used to turn a family of five back into one adult. */
  it('gives back what was filled in when a guest changes their mind', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole('button', { name: 'עוד מבוגרים' }));
    await user.selectOptions(screen.getByLabelText('צד משפחה'), 'side_b');
    await user.type(screen.getByLabelText('דרישות תזונה'), 'ללא גלוטן');

    await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));
    await user.click(screen.getByRole('radio', { name: 'נגיע בשמחה' }));

    expect(screen.getByLabelText('מבוגרים')).toHaveValue(2);
    expect(screen.getByText('סה״כ 2 אורחים')).toBeInTheDocument();
    expect(screen.getByLabelText('צד משפחה')).toHaveValue('side_b');
    expect(screen.getByLabelText('דרישות תזונה')).toHaveValue('ללא גלוטן');
  });

  /** Dietary needs can reveal a medical condition: a decline must not carry them along. */
  it('sends neither counts nor dietary details with a decline', async () => {
    const user = userEvent.setup();
    const { container } = renderForm();
    await user.type(screen.getByLabelText('דרישות תזונה'), 'ללא גלוטן');

    await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));

    const sent = new FormData(container.querySelector('form')!);
    expect(sent.get('attendanceStatus')).toBe('not_attending');
    for (const name of ['adultsCount', 'childrenCount', 'familySide', 'dietaryRequirements']) {
      expect(sent.has(name)).toBe(false);
    }
  });

  it('says so when the head count is not a whole number', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.clear(screen.getByLabelText('מבוגרים'));
    await user.type(screen.getByLabelText('מבוגרים'), '1.5');

    expect(screen.getByText('מספר האורחים צריך להיות מספר שלם')).toBeInTheDocument();
  });

  it('asks whether they are coming before asking who they are', () => {
    renderForm();

    const answer = screen.getByRole('radio', { name: 'נגיע בשמחה' });
    const name = screen.getByLabelText(/שם מלא/);
    expect(answer.compareDocumentPosition(name)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  /** The buttons write to an uncontrolled input, which `onChange` never hears about. */
  it('adds up the head count as the steppers move', async () => {
    const user = userEvent.setup();
    renderForm();
    expect(screen.getByText('סה״כ אורח אחד')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'עוד מבוגרים' }));
    await user.click(screen.getByRole('button', { name: 'עוד ילדים' }));

    expect(screen.getByText('סה״כ 3 אורחים')).toBeInTheDocument();
  });

  it('does not ask a guest who is not coming what they eat or whose side they are on', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));

    expect(screen.getByLabelText('דרישות תזונה')).not.toBeVisible();
    expect(screen.getByLabelText('צד משפחה')).not.toBeVisible();
    expect(screen.getByLabelText('הערות')).toBeInTheDocument();
  });

  describe('after a rejected submission', () => {
    it('takes the guest to the first field that needs fixing', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { phone: 'מספר הטלפון אינו תקין', consent: 'יש לאשר' },
      };
      renderForm();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByLabelText(/טלפון/)).toHaveFocus();
      });
    });

    /** A folded section must never be where a guest's own words, or an error, disappear. */
    it.each([
      ['an error inside', { notes: 'ההערה ארוכה מדי' }, ''],
      ['something already typed', { phone: 'מספר הטלפון אינו תקין' }, 'ללא גלוטן'],
    ])('unfolds the optional questions when there is %s', async (_case, fieldErrors, dietary) => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors,
        values: {
          fullName: 'רות לוי',
          phone: '0501234567',
          attendanceStatus: 'attending',
          adultsCount: '2',
          childrenCount: '0',
          babiesCount: '0',
          familySide: '',
          dietaryRequirements: dietary,
          notes: '',
        },
      };
      renderForm();
      const extras = screen.getByLabelText('הערות').closest('details');
      expect(extras).not.toHaveAttribute('open');

      await user.click(submit());

      await waitFor(() => expect(extras).toHaveAttribute('open'));
      expect(screen.getByText('סה״כ 2 אורחים')).toBeInTheDocument();
    });

    it('redraws every field with what the guest typed', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { phone: 'מספר הטלפון אינו תקין' },
        values: {
          fullName: 'ישראל ישראלי',
          phone: '05012',
          attendanceStatus: 'attending',
          adultsCount: '3',
          childrenCount: '2',
          babiesCount: '1',
          familySide: 'side_b',
          dietaryRequirements: 'ללא גלוטן',
          notes: 'נגיע קצת מאוחר',
        },
      };
      renderForm();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByLabelText(/שם מלא/)).toHaveValue('ישראל ישראלי');
      });
      expect(screen.getByLabelText(/טלפון/)).toHaveValue('05012');
      expect(screen.getByLabelText('מבוגרים')).toHaveValue(3);
      expect(screen.getByLabelText('ילדים')).toHaveValue(2);
      expect(screen.getByLabelText('תינוקות')).toHaveValue(1);
      expect(screen.getByLabelText('צד משפחה')).toHaveValue('side_b');
      expect(screen.getByLabelText('דרישות תזונה')).toHaveValue('ללא גלוטן');
      expect(screen.getByLabelText('הערות')).toHaveValue('נגיע קצת מאוחר');
    });

    /**
     * The subtler half of the same bug. React resets the radio to its default, so the
     * component's mirrored `status` said `not_attending` while the DOM said `attending`
     * — leaving the head counts hidden under a selection that no longer existed, with
     * no way to get them back short of reloading and starting over.
     */
    it('keeps the counts hidden when the rejected answer was a decline', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { fullName: 'נא למלא שם מלא' },
        values: {
          fullName: '',
          phone: '0501234567',
          attendanceStatus: 'not_attending',
          adultsCount: '0',
          childrenCount: '0',
          babiesCount: '0',
          familySide: '',
          dietaryRequirements: '',
          notes: '',
        },
      };
      renderForm();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByRole('radio', { name: 'לא נוכל להגיע' })).toBeChecked();
      });
      expect(screen.getByLabelText('מבוגרים')).not.toBeVisible();
    });

    it('offers the usual starting numbers after a rejected decline, not empty boxes', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { fullName: 'נא למלא שם מלא' },
        // What the action really echoes: disabled fields are not submitted at all.
        values: {
          fullName: '',
          phone: '0501234567',
          attendanceStatus: 'not_attending',
          adultsCount: '',
          childrenCount: '',
          babiesCount: '',
          familySide: '',
          dietaryRequirements: '',
          notes: '',
        },
      };
      renderForm();
      await user.click(submit());
      await waitFor(() => expect(screen.getByLabelText('מבוגרים')).not.toBeVisible());

      await user.click(screen.getByRole('radio', { name: 'נגיע בשמחה' }));

      expect(screen.getByLabelText('מבוגרים')).toHaveValue(1);
      expect(screen.getByText('סה״כ אורח אחד')).toBeInTheDocument();
    });

    it('reopens the counts when the rejected answer was an acceptance', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { phone: 'מספר הטלפון אינו תקין' },
        values: {
          fullName: 'רות לוי',
          phone: 'x',
          attendanceStatus: 'maybe',
          adultsCount: '2',
          childrenCount: '0',
          babiesCount: '0',
          familySide: '',
          dietaryRequirements: '',
          notes: '',
        },
      };
      renderForm();

      await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));
      expect(screen.getByLabelText('מבוגרים')).not.toBeVisible();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByLabelText('מבוגרים')).toHaveValue(2);
      });
    });

    /** §9: an error has to be bound to its field, not left as loose red text nearby. */
    it('binds the message to the field it is about', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: '',
        fieldErrors: { phone: 'מספר הטלפון אינו תקין' },
      };
      renderForm();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByLabelText(/טלפון/)).toHaveAttribute('aria-invalid', 'true');
      });
      expect(screen.getByLabelText(/טלפון/)).toHaveAccessibleDescription(/מספר הטלפון אינו תקין/);
    });

    it('shows a form-level failure as an alert', async () => {
      const user = userEvent.setup();
      actionResult.current = {
        status: 'error',
        message: 'נשלחו יותר מדי בקשות. נסו שוב בעוד מספר דקות.',
        fieldErrors: {},
      };
      renderForm();

      await user.click(submit());

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('נשלחו יותר מדי בקשות');
      });
    });
  });

  it('replaces the form with a confirmation once the answer is in', async () => {
    const user = userEvent.setup();
    actionResult.current = {
      status: 'success',
      message: 'אישור ההגעה שלכם נקלט. מחכים לראותכם!',
      fieldErrors: {},
    };
    renderForm();

    await user.click(submit());

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'תודה רבה!' })).toBeInTheDocument();
    });
    expect(screen.getByText('אישור ההגעה שלכם נקלט. מחכים לראותכם!')).toBeInTheDocument();
    expect(screen.queryByLabelText(/שם מלא/)).not.toBeInTheDocument();
  });

  /**
   * §6.1. The honeypot has to stay reachable to a bot filling every input and
   * unreachable to a guest — hidden with `display:none` it is skipped by the bots it
   * exists to catch, and left in the tab order it traps a keyboard user in a field
   * labelled "do not fill this in".
   */
  it('keeps the honeypot out of the tab order', () => {
    renderForm();

    const honeypot = screen.getByLabelText('אל תמלאו שדה זה');
    expect(honeypot).toHaveAttribute('tabindex', '-1');
    expect(honeypot).toHaveAttribute('autocomplete', 'off');
  });
});

/**
 * The success state, which used to be a dead end.
 *
 * A guest who has just promised to come is the one person on the page most likely to
 * want the date in their calendar, and the entry sits at the top of the invitation —
 * above a form they have already scrolled past and submitted. These specs hold the
 * second offer in place.
 */
describe('the confirmation', () => {
  const calendar = {
    uid: 'demo1234',
    title: 'ברית מילה — יונתן',
    date: '2026-07-29',
    time: '19:00:00',
    venueName: 'אולמי הדר',
    address: 'רחוב הרצל 1, נתניה',
  } as const;

  it('offers the calendar entry once the answer is in', async () => {
    const user = userEvent.setup();
    actionResult.current = { status: 'success', message: 'תודה!', fieldErrors: {} };
    render(
      <RsvpForm eventId="event-1" sideALabel="צד החתן" sideBLabel="צד הכלה" calendar={calendar} />,
    );

    // Reached by submitting rather than by initial state: `useActionState` starts at
    // `INITIAL_STATE` and only takes the stubbed result once an action has run.
    await user.click(submit());

    await waitFor(() => {
      expect(screen.getByText('תודה!')).toBeInTheDocument();
    });
    expect(screen.getByText(/יומן/)).toBeInTheDocument();
  });

  it('does not offer a calendar entry to a guest who is not coming', async () => {
    const user = userEvent.setup();
    actionResult.current = { status: 'success', message: 'תודה שעדכנתם', fieldErrors: {} };
    render(
      <RsvpForm eventId="event-1" sideALabel="צד החתן" sideBLabel="צד הכלה" calendar={calendar} />,
    );

    await user.click(screen.getByRole('radio', { name: 'לא נוכל להגיע' }));
    await user.click(submit());

    await waitFor(() => {
      expect(screen.getByText('תודה שעדכנתם')).toBeInTheDocument();
    });
    expect(screen.queryByText(/יומן/)).not.toBeInTheDocument();
  });

  it('does not offer it before the guest has answered', () => {
    render(
      <RsvpForm eventId="event-1" sideALabel="צד החתן" sideBLabel="צד הכלה" calendar={calendar} />,
    );

    expect(screen.queryByText(/יומן/)).not.toBeInTheDocument();
  });

  it('still renders the confirmation when no calendar details were passed', async () => {
    const user = userEvent.setup();
    actionResult.current = { status: 'success', message: 'תודה!', fieldErrors: {} };
    renderForm();

    await user.click(submit());

    await waitFor(() => {
      expect(screen.getByText('תודה!')).toBeInTheDocument();
    });
    expect(screen.queryByText(/יומן/)).not.toBeInTheDocument();
  });
});
