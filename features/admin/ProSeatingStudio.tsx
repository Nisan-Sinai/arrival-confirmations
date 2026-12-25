'use client';

import { useActionState, useMemo, useState } from 'react';

import {
  autoSeatGuestsAction,
  clearUnlockedSeatingAction,
  restoreSeatingSnapshotAction,
  saveProGuestSeatingAction,
  saveProTablesAction,
  saveSeatingSnapshotAction,
  type ProSeatingState,
} from '@/app/actions/manageProSeating';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { Alert } from '@/components/ui/feedback';
import {
  buildSeatingCsv,
  familySideLabel,
  getSeatingAnalytics,
  TABLE_SHAPE_LABELS,
  TABLE_SHAPES,
  type ProSeatingGuest,
  type ProSeatingTable,
  type SeatingSnapshot,
} from '@/lib/proSeating';
import { cn } from '@/lib/utils';

const INITIAL: ProSeatingState = { status: 'idle', message: '' };

/**
 * A row of a `stack-table` that holds several short fields: two abreast on a phone. One
 * under the other, nine fields took a screen for every guest in the list.
 */
export const PHONE_ROW =
  'border-border border-t max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:px-3';

/**
 * How many guests the editing table holds at a time.
 *
 * Each row carries a list of every table in the hall. With 1,500 guests and a hundred
 * tables that was a page of 150,000 options, and every save froze the browser for twenty
 * seconds while it drew them again.
 */
const GUESTS_PER_PAGE = 50;

/**
 * Everything a row's fields start from. As a key it gives the row fresh fields when the
 * server's answer differs from what they show. Without it the row kept saying "no table"
 * after an automatic seating, and saving the form then took everyone's seat away.
 */
const guestVersion = (guest: ProSeatingGuest): string =>
  [
    guest.id,
    guest.tableId,
    guest.seatNumber,
    guest.seatingGroup,
    guest.mealPreference,
    guest.accessibilityNeeds,
    guest.priority,
    guest.seatLocked,
  ].join('|');

const tableVersion = (table: ProSeatingTable): string =>
  [table.id, table.name, table.shape, table.capacity, table.zone, table.notes].join('|');

function Result({ state }: { state: ProSeatingState }) {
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

function Metric({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card padding="none" className="p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-primary mt-2 text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs">{hint}</p>
    </Card>
  );
}

export function ProSeatingStudio({
  eventId,
  guests,
  tables,
  snapshots,
}: {
  eventId: string;
  guests: readonly ProSeatingGuest[];
  tables: readonly ProSeatingTable[];
  snapshots: readonly SeatingSnapshot[];
}) {
  const [tableState, tableAction, savingTables] = useActionState(saveProTablesAction, INITIAL);
  const [guestState, guestAction, savingGuests] = useActionState(
    saveProGuestSeatingAction,
    INITIAL,
  );
  const [autoState, autoAction, autoSeating] = useActionState(autoSeatGuestsAction, INITIAL);
  const [clearState, clearAction, clearing] = useActionState(clearUnlockedSeatingAction, INITIAL);
  const [snapshotState, snapshotAction, savingSnapshot] = useActionState(
    saveSeatingSnapshotAction,
    INITIAL,
  );
  const [restoreState, restoreAction, restoring] = useActionState(
    restoreSeatingSnapshotAction,
    INITIAL,
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unassigned' | 'locked' | 'accessibility'>('all');
  const [requestedPage, setRequestedPage] = useState(0);

  const analytics = useMemo(() => getSeatingAnalytics(tables, guests), [tables, guests]);
  const tableById = useMemo(
    () => new Map(tables.map((table) => [table.id, table] as const)),
    [tables],
  );
  const visibleGuests = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('he');
    return guests.filter((guest) => {
      const matchesQuery =
        normalizedQuery === '' ||
        [guest.fullName, guest.seatingGroup, guest.familySide, guest.tableName]
          .filter((value): value is string => value !== null)
          .join(' ')
          .toLocaleLowerCase('he')
          .includes(normalizedQuery);
      if (!matchesQuery) return false;
      if (filter === 'unassigned') return guest.tableId === null;
      if (filter === 'locked') return guest.seatLocked;
      if (filter === 'accessibility') return guest.accessibilityNeeds !== null;
      return true;
    });
  }, [filter, guests, query]);
  const pageCount = Math.max(1, Math.ceil(visibleGuests.length / GUESTS_PER_PAGE));
  const page = Math.min(requestedPage, pageCount - 1);
  const firstOnPage = page * GUESTS_PER_PAGE;
  const pageGuests = visibleGuests.slice(firstOnPage, firstOnPage + GUESTS_PER_PAGE);
  const csvHref = `data:text/csv;charset=utf-8,${encodeURIComponent(buildSeatingCsv(guests, tables))}`;

  return (
    <div className="space-y-6">
      <Card padding="lg" className="overflow-hidden max-sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-eyebrow text-accent-strong font-semibold">Pro</p>
            <h2 className="text-h2 text-primary mt-2 font-bold">סטודיו סידורי הושבה</h2>
            <p className="text-muted-foreground mt-3 max-w-3xl leading-relaxed">
              שולחנות אמיתיים עם קיבולת, אזורים וצורות; קבוצות ומשפחות; צרכי נגישות; העדפות אוכל;
              נעילת מקומות; הושבה אוטומטית, בדיקות חריגה, ייצוא והדפסה. הכול פועל בתוך המערכת ללא
              שירות חיצוני בתשלום.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a
              href={csvHref}
              download="סידור-הושבה.csv"
              className="border-border-strong text-primary rounded-xl border px-4 py-2 text-sm font-semibold"
            >
              ייצוא ל-Excel
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="border-border-strong text-primary rounded-xl border px-4 py-2 text-sm font-semibold"
            >
              הדפסה
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Metric label="שולחנות" value={analytics.totalTables} hint="בכל האזורים" />
          <Metric label="קיבולת" value={analytics.totalCapacity} hint="מקומות זמינים" />
          <Metric label="משובצים" value={analytics.assignedPeople} hint="אנשים" />
          <Metric label="ללא שולחן" value={analytics.unassignedPeople} hint="אנשים לטיפול" />
          <Metric label="מקומות פנויים" value={analytics.emptySeats} hint="ללא חריגות" />
          <Metric label="מקומות נעולים" value={analytics.lockedGuests} hint="לא יזוזו אוטומטית" />
        </div>

        {analytics.overCapacityTables.length > 0 && (
          <Alert tone="error" className="mt-5">
            <p className="font-semibold">נמצאה חריגה בקיבולת:</p>
            <p className="mt-1 text-sm">
              {analytics.overCapacityTables
                .map((table) => `${table.name}: ${table.occupied}/${table.capacity}`)
                .join(' · ')}
            </p>
          </Alert>
        )}
      </Card>

      <Card padding="lg" className="max-sm:p-4 print:hidden">
        <p className="text-eyebrow text-accent-strong font-semibold">פעולות חכמות</p>
        <h3 className="text-h3 text-primary mt-2 font-semibold">הושבה, איפוס ונקודות שחזור</h3>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <form action={autoAction} className="space-y-3">
            <input type="hidden" name="eventId" value={eventId} />
            <p className="text-muted-foreground text-sm leading-relaxed">
              משבץ לפי קבוצות, צד, גודל משפחה ועדיפות. מקומות נעולים נשמרים, ומי שהשיב שלא יגיע לא
              משובץ.
            </p>
            <Button type="submit" disabled={autoSeating || tables.length === 0}>
              {autoSeating ? 'מחשב הושבה…' : 'הושבה חכמה אוטומטית'}
            </Button>
            <Result state={autoState} />
          </form>

          <form action={clearAction} className="space-y-3">
            <input type="hidden" name="eventId" value={eventId} />
            <p className="text-muted-foreground text-sm leading-relaxed">
              מנקה את כל השיבוצים שאינם נעולים, בלי למחוק מוזמנים או שולחנות.
            </p>
            <Button type="submit" variant="outline" disabled={clearing}>
              {clearing ? 'מאפס…' : 'איפוס מקומות לא נעולים'}
            </Button>
            <Result state={clearState} />
          </form>

          <div className="space-y-5">
            <form action={snapshotAction} className="space-y-3">
              <input type="hidden" name="eventId" value={eventId} />
              <Field label="נקודת שחזור">
                <Input
                  name="snapshotLabel"
                  placeholder="לדוגמה: גרסה לאישור האולם"
                  maxLength={120}
                />
              </Field>
              <Button type="submit" variant="outline" disabled={savingSnapshot}>
                {savingSnapshot ? 'שומר…' : 'שמירת מצב נוכחי'}
              </Button>
              <Result state={snapshotState} />
            </form>

            {snapshots.length > 0 && (
              <form action={restoreAction} className="space-y-3">
                <input type="hidden" name="eventId" value={eventId} />
                <Field
                  label="חזרה למצב שנשמר"
                  hint="מחזיר את השולחנות ואת המקומות. המצב של עכשיו נשמר לפני כן."
                >
                  <Select name="snapshotId">
                    {snapshots.map((snapshot) => (
                      <option key={snapshot.id} value={snapshot.id}>
                        {snapshot.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button type="submit" variant="outline" disabled={restoring}>
                  {restoring ? 'משחזר…' : 'שחזור'}
                </Button>
                <Result state={restoreState} />
              </form>
            )}
          </div>
        </div>
      </Card>

      <Card padding="lg" className="max-sm:p-4">
        <p className="text-eyebrow text-accent-strong font-semibold">מפת האולם</p>
        <h3 className="text-h3 text-primary mt-2 font-semibold">שולחנות, קיבולת ואזורים</h3>
        <p className="text-muted-foreground mt-3 leading-relaxed print:hidden">
          אפשר לשנות את הסדר, הקיבולת והאזור. כדי למחוק שולחן קיים, מוחקים את שמו ושומרים; המוזמנים
          שהיו בו יחזרו לרשימת הלא משובצים.
        </p>

        {analytics.tables.length > 0 && (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {analytics.tables.map((table) => (
              <li key={table.id}>
                <Card
                  padding="none"
                  className={`h-full p-4 ${table.overCapacity ? 'border-destructive' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-primary font-semibold">{table.name}</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {TABLE_SHAPE_LABELS[table.shape]}
                        {table.zone === null ? '' : ` · ${table.zone}`}
                      </p>
                    </div>
                    <span className="text-primary text-lg font-bold tabular-nums">
                      {table.occupied}/{table.capacity}
                    </span>
                  </div>
                  <div className="bg-secondary mt-3 h-2 overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (table.occupied / table.capacity) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {table.guestCount} רשומות · {table.remaining} מקומות פנויים
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}

        <form action={tableAction} className="mt-6 space-y-4 print:hidden">
          <input type="hidden" name="eventId" value={eventId} />
          <div className="border-border overflow-x-auto rounded-xl border">
            <table className="stack-table w-full min-w-[900px] text-sm">
              <thead className="bg-secondary/35 text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-start">שם שולחן</th>
                  <th className="px-3 py-3 text-start">צורה</th>
                  <th className="px-3 py-3 text-start">קיבולת</th>
                  <th className="px-3 py-3 text-start">אזור</th>
                  <th className="px-3 py-3 text-start">הערה</th>
                </tr>
              </thead>
              <tbody>
                {[...tables, null].map((table, index) => (
                  <tr
                    key={table === null ? `new-table-${tables.length}` : tableVersion(table)}
                    className={PHONE_ROW}
                  >
                    <td data-label="שם שולחן" className="px-3 py-2 max-sm:px-0">
                      <input type="hidden" name="tableId" value={table?.id ?? ''} />
                      <Input
                        name="tableName"
                        defaultValue={table?.name ?? ''}
                        placeholder={table === null ? 'שולחן חדש' : undefined}
                        aria-label={`שם שולחן ${index + 1}`}
                        maxLength={80}
                      />
                    </td>
                    <td data-label="צורה" className="px-3 py-2 max-sm:px-0">
                      <Select
                        name="tableShape"
                        defaultValue={table?.shape ?? 'round'}
                        aria-label={`צורת שולחן ${index + 1}`}
                      >
                        {TABLE_SHAPES.map((shape) => (
                          <option key={shape} value={shape}>
                            {TABLE_SHAPE_LABELS[shape]}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td data-label="קיבולת" className="px-3 py-2 max-sm:px-0">
                      <Input
                        name="tableCapacity"
                        type="number"
                        min={1}
                        max={100}
                        defaultValue={table?.capacity ?? 10}
                        aria-label={`קיבולת שולחן ${index + 1}`}
                      />
                    </td>
                    <td data-label="אזור" className="px-3 py-2 max-sm:px-0">
                      <Input
                        name="tableZone"
                        defaultValue={table?.zone ?? ''}
                        placeholder="מרכז / משפחה / צעירים"
                        aria-label={`אזור שולחן ${index + 1}`}
                        maxLength={80}
                      />
                    </td>
                    <td data-label="הערה" className="px-3 py-2 max-sm:col-span-2 max-sm:px-0">
                      <Input
                        name="tableNotes"
                        defaultValue={table?.notes ?? ''}
                        placeholder="קרוב לבמה, מעבר רחב…"
                        aria-label={`הערת שולחן ${index + 1}`}
                        maxLength={500}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button type="submit" disabled={savingTables}>
            {savingTables ? 'שומר שולחנות…' : 'שמירת מפת השולחנות'}
          </Button>
          <Result state={tableState} />
        </form>
      </Card>

      <Card padding="lg" className="max-sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-eyebrow text-accent-strong font-semibold">מוזמנים</p>
            <h3 className="text-h3 text-primary mt-2 font-semibold">שיבוץ והעדפות</h3>
            <p className="text-muted-foreground mt-2 text-sm print:hidden">
              {visibleGuests.length} מתוך {guests.length} מוזמנים.
            </p>
          </div>
          <div className="grid gap-3 max-sm:w-full sm:grid-cols-2 print:hidden">
            <label className="text-sm font-medium">
              <span className="sr-only">חיפוש מוזמן, קבוצה או שולחן</span>
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setRequestedPage(0);
                }}
                placeholder="חיפוש מוזמן, קבוצה או שולחן"
              />
            </label>
            <label className="text-sm font-medium">
              <span className="sr-only">סינון מוזמנים</span>
              <Select
                value={filter}
                onChange={(event) => {
                  setFilter(
                    event.target.value as 'all' | 'unassigned' | 'locked' | 'accessibility',
                  );
                  setRequestedPage(0);
                }}
              >
                <option value="all">כל המוזמנים</option>
                <option value="unassigned">ללא שולחן</option>
                <option value="locked">מקומות נעולים</option>
                <option value="accessibility">צרכי נגישות</option>
              </Select>
            </label>
          </div>
        </div>

        {guests.length === 0 ? (
          <p className="text-muted-foreground mt-6">ייבאו מוזמנים כדי להתחיל לבנות הושבה.</p>
        ) : visibleGuests.length === 0 ? (
          <p className="text-muted-foreground mt-6">לא נמצאו מוזמנים לפי החיפוש והסינון.</p>
        ) : (
          <form action={guestAction} className="mt-6 space-y-4 print:hidden">
            <input type="hidden" name="eventId" value={eventId} />
            <div className="border-border overflow-x-auto rounded-xl border">
              <table className="stack-table w-full min-w-[1500px] text-sm">
                <thead className="bg-secondary/35 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 text-start max-sm:px-0">מוזמן</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">כמות</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">שולחן</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">מושב</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">קבוצה</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">אוכל</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">נגישות</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">עדיפות</th>
                    <th className="px-3 py-3 text-start max-sm:px-0">נעילה</th>
                  </tr>
                </thead>
                <tbody>
                  {pageGuests.map((guest) => {
                    const assignedTable =
                      guest.tableId === null ? undefined : tableById.get(guest.tableId);
                    return (
                      <tr key={guestVersion(guest)} className={cn(PHONE_ROW, 'align-top')}>
                        <td className="px-3 py-3 font-medium max-sm:px-0">
                          {guest.fullName}
                          <input type="hidden" name="guestId" value={guest.id} />
                          <p className="text-muted-foreground mt-1 text-xs">
                            {familySideLabel(guest.familySide ?? 'ללא צד')}
                            {assignedTable?.zone === undefined
                              ? ''
                              : ` · ${assignedTable.zone ?? 'ללא אזור'}`}
                          </p>
                        </td>
                        <td
                          data-label="כמות"
                          data-inline=""
                          className="px-3 py-3 tabular-nums max-sm:px-0"
                        >
                          {guest.partySize}
                        </td>
                        <td data-label="שולחן" className="px-3 py-2 max-sm:px-0">
                          <Select
                            name="guestTableId"
                            defaultValue={guest.tableId ?? ''}
                            aria-label={`שולחן עבור ${guest.fullName}`}
                          >
                            <option value="">ללא שולחן</option>
                            {tables.map((table) => (
                              <option key={table.id} value={table.id}>
                                {table.name} · {table.capacity} מקומות
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td data-label="מושב" className="px-3 py-2 max-sm:px-0">
                          <Input
                            name="guestSeatNumber"
                            defaultValue={guest.seatNumber ?? ''}
                            aria-label={`מושב עבור ${guest.fullName}`}
                            maxLength={40}
                          />
                        </td>
                        <td data-label="קבוצה" className="px-3 py-2 max-sm:px-0">
                          <Input
                            name="guestGroup"
                            defaultValue={guest.seatingGroup ?? ''}
                            placeholder="משפחה / חברים"
                            aria-label={`קבוצה עבור ${guest.fullName}`}
                            maxLength={120}
                          />
                        </td>
                        <td data-label="אוכל" className="px-3 py-2 max-sm:px-0">
                          <Input
                            name="guestMeal"
                            defaultValue={guest.mealPreference ?? ''}
                            placeholder="רגיל / צמחוני"
                            aria-label={`העדפת אוכל עבור ${guest.fullName}`}
                            maxLength={120}
                          />
                        </td>
                        <td data-label="נגישות" className="px-3 py-2 max-sm:col-span-2 max-sm:px-0">
                          <Input
                            name="guestAccessibility"
                            defaultValue={guest.accessibilityNeeds ?? ''}
                            placeholder="כיסא גלגלים / קרוב ליציאה"
                            aria-label={`צרכי נגישות עבור ${guest.fullName}`}
                            maxLength={500}
                          />
                        </td>
                        <td data-label="עדיפות" className="px-3 py-2 max-sm:px-0">
                          <Select
                            name="guestPriority"
                            defaultValue={String(guest.priority)}
                            aria-label={`עדיפות עבור ${guest.fullName}`}
                          >
                            {Array.from({ length: 11 }, (_, priority) => (
                              <option key={priority} value={priority}>
                                {priority}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td data-label="נעילה" className="px-3 py-2 max-sm:px-0">
                          <Select
                            name="guestLocked"
                            defaultValue={guest.seatLocked ? 'true' : 'false'}
                            aria-label={`נעילת מקום עבור ${guest.fullName}`}
                          >
                            <option value="false">לא</option>
                            <option value="true">כן</option>
                          </Select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" disabled={savingGuests}>
                {savingGuests ? 'שומר הושבה…' : `שמירת ${pageGuests.length} המוזמנים המוצגים`}
              </Button>
              {pageCount > 1 && (
                <nav aria-label="עמודי המוזמנים" className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setRequestedPage(page - 1)}
                  >
                    הקודמים
                  </Button>
                  <span aria-live="polite" className="text-muted-foreground text-sm tabular-nums">
                    {firstOnPage + 1} עד {firstOnPage + pageGuests.length} מתוך{' '}
                    {visibleGuests.length}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === pageCount - 1}
                    onClick={() => setRequestedPage(page + 1)}
                  >
                    הבאים
                  </Button>
                </nav>
              )}
            </div>
            {pageCount > 1 && (
              <p className="text-muted-foreground text-xs">
                שומרים לפני שעוברים לעמוד אחר. שינוי שלא נשמר לא עובר איתכם.
              </p>
            )}
            <Result state={guestState} />
          </form>
        )}

        {/* What the hall is handed: everyone, as text, whatever the form above is showing. */}
        <table className="mt-6 hidden w-full text-sm print:table">
          <thead>
            <tr>
              {['מוזמן', 'כמות', 'שולחן', 'מושב', 'אוכל', 'נגישות'].map((heading) => (
                <th key={heading} scope="col" className="px-2 py-1 text-start">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {guests.map((guest) => (
              <tr key={guest.id} className="border-border break-inside-avoid border-t">
                <td className="px-2 py-1 font-medium">{guest.fullName}</td>
                <td className="px-2 py-1 tabular-nums">{guest.partySize}</td>
                <td className="px-2 py-1">{guest.tableName ?? 'ללא שולחן'}</td>
                <td className="px-2 py-1">{guest.seatNumber}</td>
                <td className="px-2 py-1">{guest.mealPreference}</td>
                <td className="px-2 py-1">{guest.accessibilityNeeds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
