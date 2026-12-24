'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import {
  importGuestsAction,
  saveBrandingAction,
  saveSeatingAction,
  type PremiumToolState,
} from '@/app/actions/managePremiumTools';
import { Button, buttonClass } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Alert } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { DisclosureSection } from '@/features/admin/DisclosureSection';
import { PHONE_ROW, ProSeatingStudio } from '@/features/admin/ProSeatingStudio';
import { VisualSeatingFloor } from '@/features/admin/VisualSeatingFloor';
import { seatingSummary } from '@/lib/premiumEventTools';
import type { ProSeatingGuest, ProSeatingTable } from '@/lib/proSeating';
import type { PremiumAttendanceStatus } from '@/lib/premiumWhatsApp';

const INITIAL: PremiumToolState = { status: 'idle', message: '' };

/** The shared text padding left a colour input as a hairline; a swatch needs its own box. */
const COLOUR_WELL = 'h-12 cursor-pointer p-1.5';

/** The preview behind glass is cut off after a screenful, so more rows are never seen. */
const PREVIEW_GUESTS = 12;

export interface PremiumGuestRow extends ProSeatingGuest {
  readonly phone: string;
  readonly attendanceStatus: PremiumAttendanceStatus;
}

export interface PremiumBrandingDefaults {
  readonly primaryColor: string;
  readonly accentColor: string;
  readonly logoUrl: string | null;
  readonly invitationStyle: string;
}

function Result({ state }: { state: PremiumToolState }) {
  if (state.status === 'idle') return null;
  return (
    <Alert tone={state.status === 'success' ? 'success' : 'error'}>
      <p>{state.message}</p>
      {state.details !== undefined && state.details.length > 0 && (
        <ul className="mt-2 list-inside list-disc text-sm">
          {state.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </Alert>
  );
}

export function PremiumToolsPanel({
  eventId,
  guests,
  branding,
  isPro,
  attendeeLimit,
  seatingTables,
  snapshotCount,
  locked = false,
}: {
  eventId: string;
  guests: readonly PremiumGuestRow[];
  branding: PremiumBrandingDefaults;
  isPro: boolean;
  attendeeLimit: number;
  seatingTables: readonly ProSeatingTable[];
  snapshotCount: number;
  /** A host without an active paid plan sees the whole suite, greyed and inert, above a
   * single upgrade prompt — the product behind glass rather than a feature list. */
  readonly locked?: boolean;
}) {
  const [importState, importAction, importing] = useActionState(importGuestsAction, INITIAL);
  const [brandingState, brandingAction, savingBranding] = useActionState(
    saveBrandingAction,
    INITIAL,
  );
  const [seatingState, seatingAction, savingSeating] = useActionState(saveSeatingAction, INITIAL);
  const shownBranding = brandingState.branding ?? branding;
  const tables = seatingSummary(guests);
  const seatingRows = locked ? guests.slice(0, PREVIEW_GUESTS) : guests;

  const body = (
    <div className="space-y-3">
      <DisclosureSection
        id="tool-import"
        icon="file-spreadsheet"
        title="ייבוא מלא מ-Excel"
        hint="כל העמודות: כמות, צד, שולחן, מושב, מנה והערות"
        defaultOpen={locked}
      >
        <p className="text-muted-foreground text-sm leading-relaxed">
          XLSX, CSV או TSV. ייבוא חוזר מעדכן לפי מספר הטלפון ולא יוצר כפילויות.
        </p>

        <form action={importAction} className="mt-5 space-y-4">
          <input type="hidden" name="eventId" value={eventId} />
          <Field
            label="קובץ מוזמנים"
            required
            hint={`עד 1,000 שורות בקובץ ועד 4MB · קיבולת המסלול: ${attendeeLimit.toLocaleString('he-IL')} מוזמנים`}
          >
            <Input name="guestFile" type="file" accept=".xlsx,.csv,.tsv,.txt" required />
          </Field>
          <Button type="submit" disabled={importing}>
            {importing ? 'מייבא…' : 'יבוא ועדכון מוזמנים'}
          </Button>
          <Result state={importState} />
        </form>

        <a
          className="text-primary mt-4 inline-block text-sm underline underline-offset-4"
          href={
            'data:text/csv;charset=utf-8,%EF%BB%BF' +
            encodeURIComponent(
              'שם,טלפון,אימייל,צד,כמות,שולחן,מושב,מנה,הערות\nישראל ישראלי,050-1234567,israel@example.com,צד א,2,12,3,צמחוני,קרובי משפחה',
            )
          }
          download="תבנית-מוזמנים.csv"
        >
          הורדת תבנית מוכנה ל-Excel
        </a>
      </DisclosureSection>

      <DisclosureSection
        id="tool-branding"
        icon="palette"
        title="מיתוג ההזמנה"
        hint="צבעים, לוגו וסגנון. הקישור נשאר אותו קישור"
        defaultOpen={locked}
      >
        <form action={brandingAction} className="space-y-5">
          <input type="hidden" name="eventId" value={eventId} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="צבע ראשי">
              <Input
                name="primaryColor"
                type="color"
                className={COLOUR_WELL}
                defaultValue={shownBranding.primaryColor}
              />
            </Field>
            <Field label="צבע הדגשה">
              <Input
                name="accentColor"
                type="color"
                className={COLOUR_WELL}
                defaultValue={shownBranding.accentColor}
              />
            </Field>
          </div>
          <Field label="כתובת לוגו" hint="כתובת HTTPS לתמונה מרובעת או שקופה">
            <Input
              name="logoUrl"
              type="url"
              dir="ltr"
              className="text-start"
              defaultValue={shownBranding.logoUrl ?? ''}
              placeholder="https://example.com/logo.png"
            />
          </Field>
          <Field label="סגנון הזמנה">
            {/* A select keeps the option it was first drawn with, and the form returns to that
                one after saving. The key draws it again around the style just saved. */}
            <Select
              key={shownBranding.invitationStyle}
              name="invitationStyle"
              defaultValue={shownBranding.invitationStyle}
            >
              <option value="classic">קלאסי</option>
              <option value="modern">מודרני</option>
              <option value="minimal">מינימליסטי</option>
            </Select>
          </Field>
          <Button type="submit" loading={savingBranding}>
            {savingBranding ? 'שומר…' : 'שמירת המיתוג'}
          </Button>
          <Result state={brandingState} />
        </form>
      </DisclosureSection>

      {isPro ? (
        <>
          <VisualSeatingFloor eventId={eventId} guests={guests} tables={seatingTables} />
          <ProSeatingStudio
            eventId={eventId}
            guests={guests}
            tables={seatingTables}
            snapshotCount={snapshotCount}
          />
        </>
      ) : (
        <DisclosureSection
          id="tool-seating"
          icon="table"
          title="שולחנות ומושבים"
          hint="שיוך כל מוזמן לשולחן ולמושב"
          defaultOpen={locked}
          buildOnOpen
        >
          <p className="text-muted-foreground text-sm leading-relaxed">
            מסלול Pro מוסיף קיבולת, אזורים, קבוצות, נגישות, הושבה אוטומטית, נעילות, דוחות ונקודות
            שחזור.
          </p>

          {tables.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2 text-sm">
              {tables.map((table) => (
                <li
                  key={table.tableName}
                  className="border-border bg-secondary/35 rounded-full border px-3 py-1.5"
                >
                  {table.tableName}: {table.seats}
                </li>
              ))}
            </ul>
          )}

          {guests.length === 0 ? (
            <p className="text-muted-foreground mt-6">ייבאו מוזמנים כדי להתחיל לבנות הושבה.</p>
          ) : (
            <form action={seatingAction} className="mt-6 space-y-4">
              <input type="hidden" name="eventId" value={eventId} />
              <div className="border-border overflow-x-auto rounded-xl border">
                <table className="stack-table w-full min-w-[720px] text-sm">
                  <thead className="bg-secondary/35 text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-start">מוזמן</th>
                      <th className="px-4 py-3 text-start">טלפון</th>
                      <th className="px-4 py-3 text-start">כמות</th>
                      <th className="px-4 py-3 text-start">שולחן</th>
                      <th className="px-4 py-3 text-start">מושב</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seatingRows.map((guest) => (
                      <tr key={guest.id} className={PHONE_ROW}>
                        <td className="px-4 py-3 font-medium max-sm:px-0">
                          {guest.fullName}
                          <input type="hidden" name="guestId" value={guest.id} />
                        </td>
                        <td className="px-4 py-3 max-sm:hidden">
                          <span dir="ltr">{guest.phone}</span>
                        </td>
                        <td
                          data-label="כמות"
                          data-inline=""
                          className="px-4 py-3 max-sm:w-auto max-sm:px-0 max-sm:text-end"
                        >
                          {guest.partySize}
                        </td>
                        <td data-label="שולחן" className="px-4 py-2 max-sm:px-0">
                          <input
                            name="tableName"
                            defaultValue={guest.tableName ?? ''}
                            aria-label={`שולחן עבור ${guest.fullName}`}
                            className="border-input bg-card text-foreground w-full rounded-xl border px-3.5 py-2.5 text-base"
                          />
                        </td>
                        <td data-label="מושב" className="px-4 py-2 max-sm:px-0">
                          <input
                            name="seatNumber"
                            defaultValue={guest.seatNumber ?? ''}
                            aria-label={`מושב עבור ${guest.fullName}`}
                            className="border-input bg-card text-foreground w-full rounded-xl border px-3.5 py-2.5 text-base"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button type="submit" loading={savingSeating}>
                {savingSeating ? 'שומר…' : 'שמירת כל ההושבה'}
              </Button>
              <Result state={seatingState} />
            </form>
          )}
        </DisclosureSection>
      )}
    </div>
  );

  if (!locked) {
    // A paying host needs the premium block to read as its own labelled section, not as
    // a wall of cards continuing the free guest list above it.
    return (
      <section
        id="advanced-tools"
        tabIndex={-1}
        aria-labelledby="advanced-tools-title"
        className="scroll-mt-32 space-y-4 pt-2"
      >
        <div>
          <p className="text-eyebrow text-accent-strong font-semibold">
            {isPro ? 'Pro · הפקה והושבה' : 'Premium'}
          </p>
          <h2
            id="advanced-tools-title"
            className="text-primary mt-1 text-xl font-medium sm:text-2xl"
          >
            כלים מתקדמים
          </h2>
        </div>
        {body}
      </section>
    );
  }

  return (
    <section
      id="advanced-tools"
      tabIndex={-1}
      aria-label="כלים מתקדמים של Premium"
      className="scroll-mt-32"
    >
      {/*
        The whole suite is shown, not described — but behind glass. The banner carries the
        one live control; the preview under it is greyed and marked `inert`, so nothing in
        it takes focus, a click or an Enter. That is the "grey, as if not clickable" a host
        without a plan should see: their real list, in the real tools, one upgrade away.
        It fades out after a screenful, because nobody scrolls through a form they cannot
        fill in to reach the end of the page.
      */}
      <div className="border-accent/40 bg-accent-soft/40 flex flex-col items-start gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="bg-card text-accent-strong shadow-paper mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full">
            <Icon name="sparkles" strokeWidth={1.8} className="size-4.5" />
          </span>
          <div>
            <h2 className="text-primary text-xl font-medium sm:text-2xl">
              הכלים המתקדמים — עם Premium
            </h2>
            <p className="text-muted-foreground mt-1 max-w-xl text-sm leading-relaxed">
              ייבוא מלא מ-Excel (עם שולחן, מושב ומנה), מיתוג מתקדם וניהול הושבה — הכול כאן, מחובר
              לרשימה שלכם. נפתח לעריכה עם שדרוג המסלול.
            </p>
          </div>
        </div>
        <Link href="/pricing" className={buttonClass({ size: 'lg', className: 'shrink-0' })}>
          שדרוג ל-Premium
        </Link>
      </div>

      <div
        inert
        aria-hidden
        className="pointer-events-none mt-6 max-h-[36rem] overflow-clip mask-b-from-40% opacity-55 grayscale select-none"
      >
        {body}
      </div>
    </section>
  );
}
