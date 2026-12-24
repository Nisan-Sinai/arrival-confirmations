'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import {
  submitRsvpAction,
  type RsvpFormState,
  type RsvpFormValues,
} from '@/app/actions/submitRsvp';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CheckboxField, Field, Input, RadioCard, Select, Textarea } from '@/components/ui/field';
import { Alert } from '@/components/ui/feedback';
import { Icon, type IconName } from '@/components/ui/icons';
import { Rule } from '@/components/ui/layout';
import { NumberStepper } from '@/components/ui/stepper';
import { useFocusInvalid } from '@/components/ui/use-focus-invalid';
import { UI_MESSAGES } from '@/config/messages';
import { AddToCalendar } from '@/features/invite/AddToCalendar';
import { Sprig, type Bouquet } from '@/features/flowers/Flowers';

/**
 * The public RSVP form (§6, §9).
 *
 * `useActionState` keeps the whole thing working before hydration: the browser posts
 * the form natively and the Server Action still runs. That matters here more than in
 * most apps — a guest on a weak connection at a venue should be able to answer before
 * the JavaScript finishes loading.
 */

/**
 * Declared here rather than beside the action: a 'use server' module may only export
 * async functions, so a plain object exported from it arrives as undefined on the
 * client and the first render crashes reading state.fieldErrors.
 */
const INITIAL_STATE: RsvpFormState = { status: 'idle', message: '', fieldErrors: {} };

const COUNT_FIELDS = [
  { name: 'adultsCount', label: 'מבוגרים', fallback: '1' },
  { name: 'childrenCount', label: 'ילדים', fallback: '0' },
  { name: 'babiesCount', label: 'תינוקות', fallback: '0' },
] as const;

const STATUS_OPTIONS: readonly {
  value: string;
  label: string;
  description: string;
  icon: IconName;
}[] = [
  { value: 'attending', label: 'נגיע בשמחה', description: 'נשמור לכם מקום', icon: 'heart' },
  { value: 'maybe', label: 'עדיין לא בטוח', description: 'אפשר לעדכן אחר כך', icon: 'help-circle' },
  { value: 'not_attending', label: 'לא נוכל להגיע', description: 'תודה שהודעתם', icon: 'x' },
];

/** The head count currently in the steppers, read from the DOM because they are uncontrolled. */
function countGuests(fieldset: HTMLFieldSetElement): number {
  return [...fieldset.querySelectorAll<HTMLInputElement>('input[type="number"]')].reduce(
    (sum, input) => sum + Number(input.value),
    0,
  );
}

/**
 * What a stepper holds when it is next drawn. `||` and not `??`: a decline is submitted
 * without its counts and echoed back with them empty, and a guest who then changes their
 * mind should meet the usual starting numbers rather than three blank boxes.
 */
function startingCount(values: RsvpFormValues | undefined, field: (typeof COUNT_FIELDS)[number]) {
  return values?.[field.name] || field.fallback;
}

function initialTotal(values: RsvpFormValues | undefined): number {
  return COUNT_FIELDS.reduce((sum, field) => sum + Number(startingCount(values, field)), 0);
}

function totalLabel(total: number): string {
  // The server refuses half a guest, so the line under the boxes must not round it away.
  if (!Number.isInteger(total)) return 'מספר האורחים צריך להיות מספר שלם';
  if (total === 0) return 'עדיין לא נבחרו אורחים';
  return total === 1 ? 'סה״כ אורח אחד' : `סה״כ ${total} אורחים`;
}

interface RsvpFormProps {
  readonly eventId: string;
  readonly sideALabel: string;
  readonly sideBLabel: string;
  /**
   * Everything needed to offer the calendar entry once the answer is in.
   *
   * Optional because the form has one other caller — the component test — and a
   * required prop there would be four lines of fixture for a branch it is not testing.
   * Absent, the success card is what it was.
   */
  readonly calendar?: {
    readonly uid: string;
    readonly title: string;
    readonly date: string;
    readonly time: string | null;
    readonly venueName: string;
    readonly address: string;
  };
  /** The invitation's flowers, handed to a guest who says yes. */
  readonly bouquet?: Bouquet;
}

export function RsvpForm({ eventId, sideALabel, sideBLabel, calendar, bouquet }: RsvpFormProps) {
  const [state, formAction, isPending] = useActionState<RsvpFormState, FormData>(
    submitRsvpAction,
    INITIAL_STATE,
  );
  const successHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.status !== 'success') return;
    const heading = successHeading.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }, [state.status]);

  const form = useFocusInvalid(state);

  /**
   * Which answer is selected, mirrored into state only because the count fields are
   * shown or hidden by it.
   *
   * The reconciliation below is React's documented "adjusting state when a prop
   * changes" pattern, and it is here for a specific failure: React resets the form's
   * DOM once the action resolves, so a guest who selected "we cannot come" and then
   * tripped validation got the radio back at its default while this state still said
   * `not_attending` — the counters stayed hidden under a selection that no longer
   * existed. Re-seeding from the echoed submission keeps the two in step.
   */
  const submittedStatus = state.values?.attendanceStatus;
  const [status, setStatus] = useState('attending');
  const [total, setTotal] = useState(() => initialTotal(undefined));
  /**
   * Bumped once per echoed submission, and used as a `key` on the one control that
   * cannot redraw without being remounted — see the family-side field below.
   */
  const [submissionKey, setSubmissionKey] = useState(0);
  const [seenSubmission, setSeenSubmission] = useState<RsvpFormValues | undefined>(undefined);
  if (state.values !== seenSubmission) {
    setSeenSubmission(state.values);
    setSubmissionKey((n) => n + 1);
    if (state.values !== undefined) setTotal(initialTotal(state.values));
    if (submittedStatus !== undefined && submittedStatus !== '') setStatus(submittedStatus);
  }

  if (state.status === 'success') {
    return (
      <Card padding="lg" className="border-success/30 text-center">
        {/* Read by `RsvpJumpLink`, which stops asking for an answer once there is one. */}
        <span data-rsvp-answered hidden />
        {/*
          The ring settles, then the tick draws itself.

          A guest has just told a family they are coming. The answer to that used to be a
          static glyph appearing at once, which reads like a receipt. Both classes carry
          real durations, so the `prefers-reduced-motion` override in `globals.css`
          collapses them and the mark simply appears for anyone who asked for stillness.
        */}
        {/* A yes is handed the flowers from the invitation. A no gets the tick alone: it is
            an answer worth thanking, not one worth celebrating at. */}
        {status === 'attending' && bouquet !== undefined && (
          <Sprig
            bouquet={bouquet}
            eager
            sizes="9rem"
            className="paint-in mx-auto -mt-2 mb-1 w-34 [--paint-from:50%_100%]"
          />
        )}
        <div aria-hidden="true" className="flex items-center justify-center">
          <span className="bg-success text-success-foreground confirm-ring flex size-16 items-center justify-center rounded-full">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-7"
            >
              <path className="confirm-tick" d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
        </div>
        {/* §9: aria-live so a screen reader announces the outcome after submission. */}
        <div aria-live="polite">
          {/* The scroll margin keeps the flowers and the tick above it in view as well. */}
          <h2
            ref={successHeading}
            tabIndex={-1}
            className="text-h2 text-primary mt-6 scroll-mt-80 scroll-mb-40"
          >
            {UI_MESSAGES.rsvp.successTitle}
          </h2>
          <p className="text-muted-foreground mt-3 leading-relaxed">{state.message}</p>
        </div>

        {/*
          The one thing to offer a guest who has just said yes.

          This card used to end at the rule below — a tick, a sentence, and nothing to do.
          But the moment someone has just told a family they are coming is exactly the
          moment the date is worth saving, and the calendar entry was already built and
          sitting on the invitation further up the page. A guest who has scrolled down,
          filled in a form and submitted it is not going to scroll back for it.

          Which matters because this is the product's whole job. Every reply is a promise
          made weeks before the day, against a date the guest has written down nowhere.
          An entry in their calendar is the difference between a confirmed guest and one
          who meant to come.

          Not for someone who has just said they cannot: being offered a reminder for a
          party they are sorry to miss reads as though nobody listened to the answer.
        */}
        {calendar !== undefined && status !== 'not_attending' && (
          <div className="mt-7 flex justify-center">
            <AddToCalendar
              uid={calendar.uid}
              title={calendar.title}
              date={calendar.date}
              time={calendar.time}
              venueName={calendar.venueName}
              address={calendar.address}
            />
          </div>
        )}

        <Rule className="mt-8" />

        <p className="text-muted-foreground mt-5 text-sm leading-relaxed">
          התוכניות השתנו? פותחים שוב את הקישור מאותו מכשיר ושולחים את הטופס עם אותו מספר טלפון,
          והתשובה מתעדכנת. ממכשיר אחר, או אם כבר עניתם בעבר ממקום אחר, פנו לבעלי האירוע.
        </p>
      </Card>
    );
  }

  const error = (field: string) => state.fieldErrors[field];
  const previous = state.values;

  /**
   * Counts are meaningless once a guest has declined, so they are hidden rather than left
   * to be filled in and then rejected by a constraint they cannot see.
   *
   * Hidden and disabled, not removed. These inputs are uncontrolled, so taking them out of
   * the page threw away what was in them: a guest who tapped "cannot come" by mistake and
   * went back got "one adult" where they had entered a family of five. Disabled fields are
   * never submitted, so a decline still sends no counts and no dietary details.
   */
  const declined = status === 'not_attending';

  const extrasOpen =
    error('dietaryRequirements') !== undefined ||
    error('notes') !== undefined ||
    (previous?.dietaryRequirements ?? '') !== '' ||
    (previous?.notes ?? '') !== '';

  return (
    <Card padding="lg" className="relative">
      <div className="text-center">
        <p className="text-eyebrow text-accent-strong font-semibold">נשמח לדעת</p>
        <h2 className="text-h2 text-primary mt-2">אישור הגעה</h2>
      </div>

      <Rule className="my-7" />

      <form ref={form} action={formAction} className="space-y-6" noValidate>
        <input type="hidden" name="eventId" value={eventId} />
        {/*
          §6.1 honeypot. Hidden without display:none, which many bots skip — they only
          fill fields they believe a human can see.

          Clipped to nothing rather than pushed to left-[-9999px]. The negative offset
          worked but widened the document to 10,359px, so every page scrolled sideways
          on a phone; the clip achieves the same concealment inside the layout.
        */}
        <div
          aria-hidden="true"
          className="absolute h-px w-px overflow-hidden"
          style={{ clipPath: 'inset(50%)' }}
        >
          <label htmlFor="rsvp-company">אל תמלאו שדה זה</label>
          <input id="rsvp-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        {/* A radiogroup rather than a select: three options are faster to tap than a
            dropdown, and the choice stays visible while the rest is filled in. */}
        <fieldset>
          <legend className="text-primary text-sm font-semibold">
            האם תגיעו?
            <span aria-hidden="true" className="text-accent-strong ms-1">
              *
            </span>
            <span className="sr-only"> (שדה חובה)</span>
          </legend>
          <div className="mt-2 space-y-2.5">
            {STATUS_OPTIONS.map((option) => (
              <RadioCard
                key={option.value}
                name="attendanceStatus"
                value={option.value}
                label={option.label}
                description={option.description}
                icon={<Icon name={option.icon} />}
                defaultChecked={option.value === status}
                onChange={setStatus}
              />
            ))}
          </div>
          {error('attendanceStatus') !== undefined && (
            <p role="alert" className="text-destructive mt-1.5 text-sm font-medium">
              {error('attendanceStatus')}
            </p>
          )}
        </fieldset>

        {/* `onInput` rather than `onChange`: the stepper buttons write the value and
            dispatch a native `input` event, which React's `onChange` drops as a repeat. */}
        <fieldset
          hidden={declined}
          disabled={declined}
          onInput={(event) => setTotal(countGuests(event.currentTarget))}
        >
          <legend className="text-primary text-sm font-semibold">כמה תגיעו?</legend>
          {/* Steppers rather than bare number inputs: two 44px buttons need neither a
                keyboard nor the tiny native spinner, which matters on a phone held by a
                guest who may be seventy. The input inside is unchanged. */}
          {/* On a phone each count is one line, label beside its stepper, inside a single
                frame. Three side by side left the number itself ~10px wide at 360px, and
                three stacked under their labels filled half a screen. */}
          <div className="border-input max-sm:divide-border mt-2 grid grid-cols-1 max-sm:divide-y max-sm:rounded-xl max-sm:border sm:grid-cols-3 sm:gap-3">
            {COUNT_FIELDS.map((field) => (
              <Field
                key={field.name}
                label={field.label}
                error={error(field.name)}
                className="max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:px-3.5 max-sm:py-2 max-sm:[&>div]:mt-0 max-sm:[&>p]:w-full"
              >
                <NumberStepper
                  name={field.name}
                  min={0}
                  max={30}
                  defaultValue={startingCount(previous, field)}
                  decrementLabel={`פחות ${field.label}`}
                  incrementLabel={`עוד ${field.label}`}
                  className="max-sm:w-40"
                />
              </Field>
            ))}
          </div>
          <p aria-live="polite" className="text-muted-foreground mt-2 text-sm">
            {totalLabel(total)}
          </p>
        </fieldset>

        <Field label="שם מלא" required error={error('fullName')}>
          <Input
            name="fullName"
            type="text"
            autoComplete="name"
            enterKeyHint="next"
            placeholder="ישראל ישראלי"
            defaultValue={previous?.fullName ?? ''}
          />
        </Field>

        <Field label="טלפון" required error={error('phone')} hint="לעדכונים על האירוע בלבד">
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="done"
            dir="ltr"
            placeholder="050-1234567"
            // Typed left-to-right but aligned to the start of an RTL line, so the
            // field reads in the same column as every other label on the form.
            className="text-start"
            defaultValue={previous?.phone ?? ''}
          />
        </Field>

        <div hidden={declined}>
          <Field label="צד משפחה">
            {/*
              The `key` is what makes this field survive a rejection, and it is the only
              control on the form that needs one. React applies `defaultValue` to a
              `<select>` at mount and never again, and it resets the form once the action
              resolves — so a changed default reaches the text inputs but leaves this one
              sitting on "לא רלוונטי". Making it controlled does not help either: the
              reset lands after the re-render and puts it back. Remounting per submission
              re-applies the default as a `selected` attribute, which is what the reset
              itself then restores, so the two stop fighting.

              The guest-visible bug: someone picks "צד הכלה", mistypes their phone, and
              gets the form back with the side silently cleared. They resubmit without
              noticing and the host seats them with the wrong family.
            */}
            <Select
              key={submissionKey}
              name="familySide"
              disabled={declined}
              defaultValue={previous?.familySide ?? ''}
            >
              <option value="">לא רלוונטי</option>
              <option value="side_a">{sideALabel}</option>
              <option value="side_b">{sideBLabel}</option>
              <option value="other">אחר</option>
            </Select>
          </Field>
        </div>

        {/*
          The optional questions, folded.

          Most guests have nothing to say here, and two empty boxes between them and the
          button read as two more things to do. A native `<details>`, so it opens without
          JavaScript and its fields are submitted whether it is open or not. It opens by
          itself when there is something inside to see: text the guest already typed, or an
          error on one of its fields.

          Someone who is not coming is never asked what they eat. Dietary needs can reveal
          a medical condition, so they are only collected where they have a use.
        */}
        <details
          open={extrasOpen}
          className="group border-border bg-card/60 open:bg-card rounded-xl border"
        >
          <summary className="text-primary flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-xl px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
            <Icon
              name="chevron-down"
              strokeWidth={2}
              className="text-accent-strong size-4 shrink-0 transition-transform duration-(--duration-base) group-open:rotate-180"
            />
            <span>
              <span className="block text-sm font-semibold">
                {declined ? 'הוספת ברכה או הערה' : 'דרישות תזונה והערות'}
              </span>
              <span className="text-muted-foreground block text-xs">לא חובה</span>
            </span>
          </summary>
          <div className="space-y-5 px-3.5 pt-2 pb-4">
            <div hidden={declined}>
              <Field
                label="דרישות תזונה"
                error={error('dietaryRequirements')}
                hint="צמחוני, ללא גלוטן, אלרגיות — כל מה שחשוב שנדע"
              >
                <Input
                  name="dietaryRequirements"
                  type="text"
                  disabled={declined}
                  maxLength={500}
                  defaultValue={previous?.dietaryRequirements ?? ''}
                />
              </Field>
            </div>
            <Field label="הערות" error={error('notes')}>
              <Textarea
                name="notes"
                rows={3}
                maxLength={1000}
                defaultValue={previous?.notes ?? ''}
              />
            </Field>
          </div>
        </details>

        <CheckboxField name="consent" required error={error('consent')}>
          אני מאשר/ת שהפרטים שמסרתי — כולל דרישות תזונה, שעשויות להעיד על מצב רפואי או על אורח חיים
          — יישמרו לצורך ארגון האירוע בלבד, ויימחקו לאחריו.
        </CheckboxField>

        {state.status === 'error' && state.message !== '' && (
          <Alert tone="error">{state.message}</Alert>
        )}

        <Button type="submit" size="lg" block loading={isPending}>
          {isPending ? UI_MESSAGES.rsvp.submitting : UI_MESSAGES.rsvp.submit}
        </Button>

        <p className="text-muted-foreground text-center text-xs leading-relaxed">
          הפרטים נשמרים אצל בעלי השמחה בלבד ונמחקים לאחר האירוע.
        </p>
      </form>
    </Card>
  );
}
