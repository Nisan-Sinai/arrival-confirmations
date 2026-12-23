'use client';

import { useActionState, useState } from 'react';

import type { EventFormState } from '@/app/actions/manageEvent';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/field';
import { Alert } from '@/components/ui/feedback';
import { Icon, type IconName } from '@/components/ui/icons';
import { useFocusInvalid } from '@/components/ui/use-focus-invalid';
import { getEventTypePreset, listEventTypePresets } from '@/config/eventTypes';
import { EventArch } from '@/features/invite/EventArch';
import { DEFAULT_EVENT_BRANDING } from '@/lib/premiumEventTools';

/**
 * Create and edit an event (§8).
 *
 * One component for both, because the two differ only in their defaults and which
 * action they post to. Keeping them identical means a field added for creation is
 * automatically editable, which is the failure this shape prevents.
 *
 * Two things changed here beyond the styling.
 *
 * Every control now sits inside `<Field>`, so an error is bound to its input by
 * `aria-describedby` and marked with `aria-invalid`. Before this the errors rendered
 * as loose paragraphs: a sighted user saw red text under the right box, and a screen
 * reader user was moved to a rejected field and told nothing.
 *
 * The form also redraws with what was typed. React resets an uncontrolled form once
 * its action resolves, so a host who left the venue blank previously lost the date,
 * both times, the map links and the invitation note along with it.
 */

const INITIAL: EventFormState = { status: 'idle', message: '', fieldErrors: {} };

export interface EventFormValues {
  readonly id?: string;
  readonly title: string;
  readonly event_type: string;
  readonly hosts_names: string;
  readonly honoree_display_name: string;
  readonly event_date: string;
  readonly ceremony_time: string | null;
  readonly reception_time: string | null;
  readonly venue_name: string;
  readonly address: string;
  readonly waze_url: string | null;
  readonly google_maps_url: string | null;
  readonly gift_url: string | null;
  readonly contact_phone: string | null;
  readonly description: string | null;
  readonly side_a_label: string | null;
  readonly side_b_label: string | null;
  readonly expected_guests: number | null;
  readonly is_active: boolean;
  readonly brand_primary_color: string;
  readonly brand_accent_color: string;
}

interface EventFormProps {
  readonly action: (state: EventFormState, formData: FormData) => Promise<EventFormState>;
  readonly submitLabel: string;
  readonly defaults?: Partial<EventFormValues>;
}

/**
 * A group of fields under one heading.
 *
 * A `fieldset` with a real `legend`, so a screen reader announces the group as it
 * enters it; the icon and the rule are the visual half of the same structure. The
 * legend is positioned over the rule rather than floated in the fieldset's border,
 * which browsers still draw inconsistently.
 */
function Group({
  title,
  icon,
  hint,
  children,
}: {
  title: string;
  icon: IconName;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    // `first-of-type`, not `first`: React puts the action's hidden inputs at the top of the
    // form, so no fieldset is ever its first child and the card opened with a stray line.
    <fieldset className="border-border border-t pt-7 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden="true" className="mb-5 flex items-center gap-3">
        <span className="bg-accent-soft/70 text-accent-strong flex size-9 shrink-0 items-center justify-center rounded-full">
          <Icon name={icon} className="size-4" />
        </span>
        <div>
          <p className="text-primary text-base font-bold">{title}</p>
          {hint !== undefined && <p className="text-muted-foreground text-xs">{hint}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </fieldset>
  );
}

export function EventForm({ action, submitLabel, defaults = {} }: EventFormProps) {
  const [state, formAction, isPending] = useActionState(action, INITIAL);
  const form = useFocusInvalid(state);
  const presets = listEventTypePresets();
  const err = (field: string) => state.fieldErrors[field];

  // Values the server echoed back after a rejection win over the row loaded from the
  // database: they are what the host last typed.
  const submitted = state.values;
  const value = <K extends keyof EventFormValues>(key: K): string => {
    // A null in there is a field the host emptied. Falling back to the saved row for it put
    // back the very link or time they had just removed, and the next save kept it.
    const source: Partial<EventFormValues> = submitted ?? defaults;
    const current = source[key];
    return current === undefined || current === null ? '' : String(current);
  };

  /**
   * The chosen type. It drives the two side-label hints and every people-and-time label
   * on the form — showing "ריק = ברירת המחדל" told a host nothing, where "ריק = צד
   * החתן" tells them exactly what the guest will see.
   *
   * Re-seeded from the echoed submission, and the control remounted with it, because
   * neither half worked alone. The state was initialised lazily on first render, so it
   * stayed on whatever the form loaded with; and `defaultValue` on a `<select>` is
   * applied at mount and never again — with React resetting the form once the action
   * resolves, which puts a controlled value back too. A host who chose "חתונה", left
   * the venue blank and submitted got the form back asking for "שעת האירוע" and
   * offering "ריק = צד א׳" — the wording of a type they had already changed away from,
   * beside a dropdown that no longer agreed with it either.
   */
  const [eventType, setEventType] = useState(() => value('event_type') || 'other');
  const [submissionKey, setSubmissionKey] = useState(0);
  const [seenSubmission, setSeenSubmission] = useState<EventFormState['values']>(undefined);
  if (state.values !== seenSubmission) {
    setSeenSubmission(state.values);
    setSubmissionKey((n) => n + 1);
    // Narrowed by the parse the action already ran, so this is one of the enum members
    // or nothing — an emptiness check here would be a branch no value can take.
    const submittedType = state.values?.event_type;
    if (submittedType !== undefined && submittedType !== null) setEventType(submittedType);
  }
  const preset = getEventTypePreset(eventType);

  const isPublished =
    submitted?.is_active ?? (defaults.is_active === undefined ? true : defaults.is_active);

  return (
    <form
      ref={form}
      action={formAction}
      // The margin keeps a field reached with Tab clear of the submit bar, which is stuck to
      // the bottom of the screen and would otherwise cover it.
      className="space-y-8 [&_:is(input,select,textarea)]:scroll-mb-36"
      noValidate
    >
      {defaults.id !== undefined && <input type="hidden" name="eventId" value={defaults.id} />}

      <Group title="האירוע" icon="sparkles" hint="סוג האירוע קובע את הנוסח שהאורחים יראו">
        <Field label="סוג האירוע" required error={err('eventType')}>
          <Select
            key={submissionKey}
            name="eventType"
            defaultValue={eventType}
            onChange={(event) => setEventType(event.target.value)}
          >
            {presets.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>
        {/* The invitation's arch and colours follow the type, so the choice shows what it
            does before anything else is filled in. */}
        <EventArch
          wide
          eventType={eventType}
          primaryColor={defaults.brand_primary_color ?? DEFAULT_EVENT_BRANDING.primaryColor}
          accentColor={defaults.brand_accent_color ?? DEFAULT_EVENT_BRANDING.accentColor}
          className="rounded-2xl"
        />

        <Field
          label="כותרת פנימית"
          required
          error={err('title')}
          hint="לזיהוי בדשבורד בלבד; האורחים לא רואים אותה."
        >
          <Input name="title" defaultValue={value('title')} placeholder="הברית של יונתן" />
        </Field>

        <Field label={preset.hostsLabel} required error={err('hostsNames')}>
          <Input name="hostsNames" defaultValue={value('hosts_names')} />
        </Field>

        <Field label={preset.honoreeLabel} required error={err('honoreeDisplayName')}>
          <Input name="honoreeDisplayName" defaultValue={value('honoree_display_name')} />
        </Field>
      </Group>

      <Group title="מתי" icon="calendar">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="תאריך" required error={err('eventDate')}>
            <Input name="eventDate" type="date" defaultValue={value('event_date')} />
          </Field>
          <Field label={preset.ceremonyTimeLabel}>
            <Input
              name="ceremonyTime"
              type="time"
              defaultValue={value('ceremony_time').slice(0, 5)}
            />
          </Field>
          <Field label="קבלת פנים">
            <Input
              name="receptionTime"
              type="time"
              defaultValue={value('reception_time').slice(0, 5)}
            />
          </Field>
        </div>
      </Group>

      <Group title="איפה" icon="map-pin">
        <Field label="שם המקום" required error={err('venueName')}>
          <Input name="venueName" defaultValue={value('venue_name')} placeholder="אולמי הדר" />
        </Field>

        <Field label="כתובת" required error={err('address')}>
          <Input name="address" defaultValue={value('address')} placeholder="הרצל 12, פתח תקווה" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="קישור Waze" hint="חייב להתחיל ב-https://" error={err('wazeUrl')}>
            <Input
              name="wazeUrl"
              type="url"
              dir="ltr"
              className="text-start"
              defaultValue={value('waze_url')}
            />
          </Field>
          <Field
            label="קישור Google Maps"
            hint="חייב להתחיל ב-https://"
            error={err('googleMapsUrl')}
          >
            <Input
              name="googleMapsUrl"
              type="url"
              dir="ltr"
              className="text-start"
              defaultValue={value('google_maps_url')}
            />
          </Field>
          {/*
            The one thing the Israeli services charge for and this does not.
            A gift at a simcha here is money, and it moves through Bit or PayBox — so the
            answer to "where do I send it" is a link the host already has. Left as a plain
            URL rather than a provider picker: both apps have changed the shape of their
            share links more than once, and a bank page or PayPal.me is just as valid.
          */}
          <Field
            label="קישור למתנה (ביט / PayBox)"
            hint="לא חובה. הקישור יופיע בהזמנה לאורחים. חייב להתחיל ב-https://"
            error={err('giftUrl')}
          >
            <Input
              name="giftUrl"
              type="url"
              dir="ltr"
              className="text-start"
              placeholder="https://www.bitpay.co.il/app/me/..."
              defaultValue={value('gift_url')}
            />
          </Field>
        </div>
      </Group>

      <Group title="פרטים להזמנה" icon="mail">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="תווית צד א׳" hint={`ריק = ${preset.defaultSideALabel}`}>
            <Input name="sideALabel" defaultValue={value('side_a_label')} />
          </Field>
          <Field label="תווית צד ב׳" hint={`ריק = ${preset.defaultSideBLabel}`}>
            <Input name="sideBLabel" defaultValue={value('side_b_label')} />
          </Field>
        </div>

        <Field label="טלפון לבירורים" hint="מוצג לאורחים בתחתית ההזמנה">
          <Input
            name="contactPhone"
            type="tel"
            dir="ltr"
            className="text-start"
            placeholder="050-1234567"
            defaultValue={value('contact_phone')}
          />
        </Field>

        <Field label="הערה להזמנה" hint="למשל: חניה חינם במקום, או קוד לבוש">
          <Textarea name="description" rows={3} defaultValue={value('description')} />
        </Field>
      </Group>

      <Group title="מעקב" icon="send">
        {/* The denominator for the response-rate tile. Optional, and the tile says
            "not available" without it rather than inventing a figure (§8.1). */}
        <Field
          label="כמה הזמנות שלחתם"
          hint="לא חובה. משמש רק לחישוב אחוז המענה בדשבורד, ולא מוצג לאורחים."
        >
          <Input
            name="expectedGuests"
            type="number"
            min={1}
            max={5000}
            inputMode="numeric"
            placeholder="למשל 120"
            defaultValue={value('expected_guests')}
          />
        </Field>
      </Group>

      <Group title="פרסום" icon="eye">
        <CheckboxField name="isActive" defaultChecked={isPublished}>
          פרסום ההזמנה. כשהתיבה מסומנת הקישור פתוח לאורחים; אחרת הוא מחזיר 404, ואף אחד לא יכול לאשר
          הגעה.
        </CheckboxField>
      </Group>

      {state.status === 'error' && state.message !== '' && (
        <Alert tone="error">{state.message}</Alert>
      )}
      {state.status === 'error' && state.message === '' && (
        <Alert tone="error">יש שדות חסרים או שגויים. הם מסומנים למעלה.</Alert>
      )}

      <div className="border-border bg-card/95 sticky bottom-0 -mx-6 -mb-6 border-t px-6 py-4 backdrop-blur sm:-mx-9 sm:-mb-9 sm:px-9">
        {/* The bar is stuck to the bottom of the screen, where the accessibility and assistant
            buttons already are. The button stays between the two at every width. */}
        <div className="mx-auto max-w-sm max-sm:px-9">
          <Button type="submit" size="lg" block loading={isPending}>
            {isPending ? 'שומר…' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
