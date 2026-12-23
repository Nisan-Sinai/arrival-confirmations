'use client';

import { useActionState, useId, useState } from 'react';

import { deleteRsvpAction, updateRsvpAction, type ManageRsvpState } from '@/app/actions/manageRsvp';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Alert, Badge } from '@/components/ui/feedback';
import { IconButton } from '@/components/ui/icon-button';
import { Icon } from '@/components/ui/icons';
import { formatIsraeliPhoneForDisplay } from '@/lib/phone';
import { cn } from '@/lib/utils';

/**
 * One reply, and the controls to correct it (§8).
 *
 * `updateRsvpAction` and `deleteRsvpAction` were written, tested by nobody and called
 * by nothing: the event page rendered a read-only table, so a host who was told over
 * the phone that a family had grown to five had no way to record it. This component
 * is the missing UI.
 *
 * The editor expands in place rather than opening a modal. A dialog would need a focus
 * trap, an escape handler and a scroll lock, and correcting a head count is not a task
 * that deserves to take over the screen. `aria-expanded` and `aria-controls` on the
 * toggle are what make the relationship legible to a screen reader without one.
 */

const INITIAL: ManageRsvpState = { status: 'idle', message: '' };

const STATUS_LABELS = {
  attending: 'מגיע',
  not_attending: 'לא מגיע',
  maybe: 'אולי',
} as const;

const STATUS_TONES = {
  attending: 'success',
  not_attending: 'danger',
  maybe: 'warning',
} as const;

export interface RsvpRowData {
  readonly id: string;
  readonly full_name: string;
  readonly phone_normalized: string;
  readonly attendance_status: 'attending' | 'not_attending' | 'maybe';
  readonly adults_count: number;
  readonly children_count: number;
  readonly babies_count: number;
  readonly dietary_requirements: string | null;
  readonly notes: string | null;
}

/**
 * A datum plus its label, for whoever hears the row rather than sees it.
 *
 * The label used to be printed above every value on a phone, which made one reply 340px
 * tall and a three-hundred-guest wedding a hundred screens long. A name, a phone number
 * and a coloured status say what they are without a caption.
 */
function Cell({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <span className="sr-only">{label}: </span>
      {children}
    </div>
  );
}

export function RsvpRow({ rsvp, eventId }: { rsvp: RsvpRowData; eventId: string }) {
  const [state, formAction, isPending] = useActionState(updateRsvpAction, INITIAL);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const editorId = useId();

  const total = rsvp.adults_count + rsvp.children_count + rsvp.babies_count;
  const hasDetails = rsvp.dietary_requirements !== null || rsvp.notes !== null;

  return (
    <li className="lg:hover:bg-secondary/25 px-4 py-3 transition-colors lg:px-4 lg:py-3 print:break-inside-avoid print:px-2 print:py-2">
      {/*
        On paper the row is always the aligned form, whatever the screen was showing: a
        printed page is narrower than the `lg` breakpoint, so without the `print:` columns
        a three-hundred-reply list came out as three hundred stacked cards.

        On a phone it is two lines: who and what they answered, then how to reach them and
        how many. Notes take a third line only when there are any.
      */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 lg:grid-cols-[1.4fr_1.1fr_0.8fr_0.9fr_1.5fr_auto] lg:gap-4 print:grid-cols-[1.4fr_1.1fr_0.8fr_0.7fr_1.6fr] print:gap-3">
        <Cell label="שם" className="min-w-0 break-words">
          <span className="text-foreground font-semibold">{rsvp.full_name}</span>
        </Cell>

        <Cell label="טלפון" className="max-lg:not-print:row-start-2">
          <a
            href={`tel:${rsvp.phone_normalized.replace(/[^\d+]/g, '')}`}
            className="text-primary inline-flex min-h-8 items-center gap-1.5 rounded-sm underline-offset-4 hover:underline"
            dir="ltr"
          >
            <Icon name="phone" className="text-muted-foreground size-3.5" />
            {formatIsraeliPhoneForDisplay(rsvp.phone_normalized)}
          </a>
        </Cell>

        <Cell label="סטטוס" className="max-lg:not-print:col-start-2 max-lg:not-print:row-start-1">
          <Badge tone={STATUS_TONES[rsvp.attendance_status]} dot>
            {STATUS_LABELS[rsvp.attendance_status]}
          </Badge>
        </Cell>

        <Cell label="כמות" className="max-lg:not-print:col-start-2 max-lg:not-print:row-start-2">
          {rsvp.attendance_status === 'not_attending' ? (
            <span className="text-muted-foreground max-lg:not-print:hidden">—</span>
          ) : (
            <span className="tabular-nums">
              <Icon
                name="users"
                className="text-muted-foreground me-1 inline size-3.5 lg:hidden print:hidden"
              />
              <span className="font-semibold">{total}</span>
              <span className="text-muted-foreground text-xs">
                {' '}
                ({rsvp.adults_count}/{rsvp.children_count}/{rsvp.babies_count})
              </span>
            </span>
          )}
        </Cell>

        <Cell
          label="תזונה והערות"
          className={cn(
            'min-w-0 max-lg:not-print:col-span-full max-lg:not-print:row-start-3',
            !hasDetails && 'max-lg:not-print:hidden',
          )}
        >
          <span className="text-muted-foreground block text-sm break-words">
            {hasDetails ? null : '—'}
            {rsvp.dietary_requirements}
            {rsvp.dietary_requirements !== null && rsvp.notes !== null && <br />}
            {rsvp.notes}
          </span>
        </Cell>

        {/* Beside both lines on a phone. Asking "delete?" needs more room than two icons,
            so the question moves to a line of its own rather than squeezing the name. */}
        <div
          className={cn(
            'flex items-center justify-end gap-1 max-lg:gap-2 print:hidden',
            confirmingDelete
              ? 'max-lg:col-span-full max-lg:row-start-4'
              : 'max-lg:col-start-3 max-lg:row-span-2 max-lg:row-start-1',
          )}
        >
          <IconButton
            compact
            label={`עריכת התשובה של ${rsvp.full_name}`}
            icon={<Icon name="edit" />}
            aria-expanded={editing}
            aria-controls={editorId}
            className="text-muted-foreground hover:text-primary"
            onClick={() => setEditing((open) => !open)}
          />

          {confirmingDelete ? (
            // Two steps, no `window.confirm`: a native dialog is unstyleable, blocks
            // the main thread and reads in the browser's language, not the page's.
            <form action={deleteRsvpAction} className="flex items-center gap-1">
              <input type="hidden" name="rsvpId" value={rsvp.id} />
              <input type="hidden" name="eventId" value={eventId} />
              <Button type="submit" variant="destructive" size="sm">
                למחוק?
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                ביטול
              </Button>
            </form>
          ) : (
            <IconButton
              compact
              label={`מחיקת התשובה של ${rsvp.full_name}`}
              icon={<Icon name="trash" />}
              className="text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmingDelete(true)}
            />
          )}
        </div>
      </div>

      {/* Full width of the row rather than trapped in the actions column, so the
          three count inputs sit side by side even on a phone. */}
      {editing && (
        <div id={editorId} className="border-border bg-muted/40 mt-4 rounded-xl border p-4">
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="rsvpId" value={rsvp.id} />
            <input type="hidden" name="eventId" value={eventId} />

            <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
              <Field label="סטטוס">
                {/* Keyed so that it is drawn again around the answer just saved. A select returns to
                    the option it was first drawn with once the form is sent. */}
                <Select
                  key={rsvp.attendance_status}
                  name="attendanceStatus"
                  defaultValue={rsvp.attendance_status}
                >
                  <option value="attending">מגיע</option>
                  <option value="maybe">אולי</option>
                  <option value="not_attending">לא מגיע</option>
                </Select>
              </Field>

              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ['adultsCount', 'מבוגרים', rsvp.adults_count],
                    ['childrenCount', 'ילדים', rsvp.children_count],
                    ['babiesCount', 'תינוקות', rsvp.babies_count],
                  ] as const
                ).map(([name, label, value]) => (
                  <Field key={name} label={label}>
                    <Input
                      name={name}
                      type="number"
                      min={0}
                      max={30}
                      inputMode="numeric"
                      className="text-center"
                      defaultValue={value}
                    />
                  </Field>
                ))}
              </div>
            </div>

            {state.status !== 'idle' && (
              <Alert tone={state.status === 'saved' ? 'success' : 'error'}>{state.message}</Alert>
            )}

            <div className="flex gap-2">
              <Button type="submit" size="sm" loading={isPending}>
                {isPending ? 'שומר…' : 'שמירת השינויים'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                סגירה
              </Button>
            </div>
          </form>
        </div>
      )}
    </li>
  );
}
