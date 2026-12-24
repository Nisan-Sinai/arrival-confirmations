'use client';

import { useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useFormStatus } from 'react-dom';

import { adminImportGuestFileAction } from '@/app/actions/adminGuestFileImport';
import { adminImportPhoneContactsAction } from '@/app/actions/adminGuestImports';
import {
  adminDeleteGuestAction,
  adminResetGuestListAction,
  adminSaveGuestAction,
} from '@/app/actions/manageAdminCustomerEvent';
import {
  deleteGuestAction,
  toggleGuestCheckInAction,
  importGuestFileAction,
  importPhoneContactsAction,
  resetGuestListAction,
  saveGuestAction,
} from '@/app/actions/manageGuests';
import { Button, buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Alert, Badge } from '@/components/ui/feedback';
import { Icon, type IconName } from '@/components/ui/icons';
import { SearchInput } from '@/components/ui/search-input';
import { UI_MESSAGES } from '@/config/messages';
import { DisclosureSection, revealSection } from '@/features/admin/DisclosureSection';
import { GUEST_NAME_MAX_LENGTH, GUEST_NAME_MIN_LENGTH, GUEST_PARTY_MAX } from '@/lib/guestRows';
import { formatStoredPhoneForDisplay, tryNormalizeIsraeliPhone } from '@/lib/phone';
import { EVENT_DRAFT_REFUSED } from '@/lib/premiumWhatsApp';
import { cn } from '@/lib/utils';

export interface ManagedGuest {
  readonly id: string;
  readonly fullName: string;
  readonly phone: string;
  readonly email: string | null;
  readonly partySize: number;
  readonly tableName: string | null;
  readonly seatNumber: string | null;
  readonly notes: string | null;
  /** When the guest was marked as arrived. Null means unmarked, never absent. */
  readonly checkedInAt: string | null;
}

interface ContactPickerEntry {
  readonly name?: readonly string[];
  readonly tel?: readonly string[];
}

interface ContactPickerManager {
  select(
    properties: readonly ('name' | 'tel')[],
    options: { multiple: boolean },
  ): Promise<readonly ContactPickerEntry[]>;
}

type NavigatorWithContacts = Navigator & { contacts?: ContactPickerManager };

const subscribeToContactPicker = () => () => undefined;

function getContactPickerSnapshot(): boolean {
  return (navigator as NavigatorWithContacts).contacts !== undefined;
}

function getServerContactPickerSnapshot(): boolean {
  return false;
}
type SubmitVariant = 'primary' | 'secondary' | 'outline' | 'destructive';

function messageFor(
  saved: string,
  error: string,
  count: string,
  skipped: string,
): {
  tone: 'success' | 'error';
  text: string;
} | null {
  if (saved === 'guest-added') return { tone: 'success', text: 'המוזמן נוסף בהצלחה.' };
  if (saved === 'guest-updated') return { tone: 'success', text: 'פרטי המוזמן נשמרו.' };
  if (saved === 'guest-deleted') return { tone: 'success', text: 'המוזמן הוסר מהרשימה.' };
  if (saved === 'guest-merged') {
    return { tone: 'success', text: 'המספר כבר היה ברשימה — הפרטים עודכנו לפי הרשומה החדשה.' };
  }
  if (saved === 'guests-reset') {
    return { tone: 'success', text: `רשימת המוזמנים אופסה. הוסרו ${count || 'כל'} רשומות פעילות.` };
  }
  if (saved === 'contacts' || saved === 'file') {
    // The skipped count is the whole reason this is worth reporting. The old parser
    // dropped anything without a comma in silence, so a host who pasted forty names and
    // got twelve had no way to know why — and went back to sharing one public link.
    const lost = Number(skipped);
    const tail =
      Number.isInteger(lost) && lost > 0
        ? ` ${lost === 1 ? 'שורה אחת לא יובאה' : `${lost} שורות לא יובאו`}: חסר שם או טלפון ישראלי תקין, או שהמספר מופיע פעמיים.`
        : '';
    return {
      tone: 'success',
      text: `יובאו ${count || 'מספר'} ${saved === 'file' ? 'מוזמנים מהקובץ' : 'אנשי קשר'}.${tail}`,
    };
  }
  if (error === 'guest-fields') {
    return {
      tone: 'error',
      text: `יש למלא שם של ${GUEST_NAME_MIN_LENGTH} אותיות לפחות, טלפון וכמות בין 1 ל-${GUEST_PARTY_MAX}.`,
    };
  }
  if (error === 'guest-email') return { tone: 'error', text: 'כתובת האימייל אינה תקינה.' };
  if (error === 'guest-phone') return { tone: 'error', text: PHONE_REFUSED };
  if (error === 'guest-duplicate') return { tone: 'error', text: 'כבר קיים מוזמן עם המספר הזה.' };
  if (error === 'guest-save') return { tone: 'error', text: 'שמירת המוזמן נכשלה.' };
  if (error === 'guest-delete') return { tone: 'error', text: 'מחיקת המוזמן נכשלה.' };
  if (error === 'invite-link') {
    return { tone: 'error', text: 'יצירת הקישור האישי נכשלה. נסו שוב.' };
  }
  if (error === 'event-draft') return { tone: 'error', text: EVENT_DRAFT_REFUSED };
  if (error === 'guests-reset') {
    return { tone: 'error', text: 'איפוס רשימת המוזמנים נכשל. לא בוצעו שינויים נוספים.' };
  }
  if (error === 'contacts-none') {
    return { tone: 'error', text: 'לא נמצא אף מספר טלפון ברשימה שהודבקה.' };
  }
  if (error === 'contacts-empty') {
    return { tone: 'error', text: 'לא נבחרו אנשי קשר ולא הודבקה רשימה.' };
  }
  if (error === 'contacts-invalid') {
    return { tone: 'error', text: 'לא נמצא מספר טלפון ישראלי תקין.' };
  }
  if (error === 'contacts-save') return { tone: 'error', text: 'ייבוא אנשי הקשר נכשל.' };
  if (error === 'file-empty') return { tone: 'error', text: 'יש לבחור קובץ.' };
  if (error === 'file-large') {
    return { tone: 'error', text: 'הקובץ גדול מדי. הגודל המרבי הוא 4MB.' };
  }
  if (error === 'file-columns') {
    return { tone: 'error', text: 'לא נמצאו בקובץ עמודות של שם וטלפון. הוסיפו שורת כותרות.' };
  }
  if (error === 'file-rows') {
    return { tone: 'error', text: 'לא נמצאה בקובץ אף שורה עם שם וטלפון.' };
  }
  if (error === 'file-limit') {
    return { tone: 'error', text: 'אפשר לייבא עד 1,000 מוזמנים בכל קובץ. חלקו אותו לכמה קבצים.' };
  }
  if (error === 'file-format') {
    return { tone: 'error', text: 'פורמט הקובץ אינו נתמך או שהקובץ אינו תקין.' };
  }
  return null;
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('he-IL')
    .replace(/[\s()-]/g, '');
}

function whatsappUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const international = digits.startsWith('0') ? `972${digits.slice(1)}` : digits;
  return `https://wa.me/${international}`;
}

/** The first letters of a name, for the avatar disc beside it. */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');
}

function SubmitButton({
  idleLabel,
  pendingLabel,
  variant = 'primary',
  className,
  icon,
}: {
  readonly idleLabel: string;
  readonly pendingLabel: string;
  readonly variant?: SubmitVariant;
  readonly className?: string;
  readonly icon?: IconName;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant}
      loading={pending}
      aria-disabled={pending}
      className={className}
    >
      {!pending && icon !== undefined && <Icon name={icon} />}
      {pending ? pendingLabel : idleLabel}
    </Button>
  );
}

const OPTIONAL = 'לא חובה';

const PHONE_REFUSED = 'מספר הטלפון אינו תקין.';

/** The refusals of the save action that leave a form to go back to. */
const REFUSED_SAVES: ReadonlySet<string> = new Set([
  'guest-fields',
  'guest-email',
  'guest-phone',
  'guest-duplicate',
  'guest-save',
]);

/**
 * Stops a number the server would refuse before it is sent. The refusal is a redirect, so
 * it used to come back with an empty form and everything typed gone.
 */
function checkPhone(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const blank = input.value.trim() === '';
  input.setCustomValidity(blank || tryNormalizeIsraeliPhone(input.value).ok ? '' : PHONE_REFUSED);
}

function GuestFields({ guest }: { readonly guest?: ManagedGuest }) {
  /*
   * Adding a guest on a phone takes a name, a number and a head count, and the four
   * optional fields put the button a full screen below them. They wait behind a control
   * there. An existing guest is opened with everything showing: a table number that is
   * already filled in must not look as though it was lost.
   */
  const [showOptional, setShowOptional] = useState(guest !== undefined);
  const optional = showOptional ? undefined : 'max-sm:hidden';

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="שם מלא" required>
        <Input
          name="fullName"
          autoComplete="name"
          minLength={GUEST_NAME_MIN_LENGTH}
          maxLength={GUEST_NAME_MAX_LENGTH}
          defaultValue={guest?.fullName ?? ''}
        />
      </Field>
      <Field label="טלפון" required>
        <Input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          className="text-start"
          defaultValue={guest?.phone ?? ''}
          onInput={checkPhone}
        />
      </Field>
      <Field label="כמות" required>
        <Input
          name="partySize"
          type="number"
          inputMode="numeric"
          min="1"
          max={GUEST_PARTY_MAX}
          defaultValue={guest?.partySize ?? 1}
        />
      </Field>
      {guest === undefined && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={showOptional}
          className="justify-self-start sm:hidden"
          onClick={() => setShowOptional((current) => !current)}
        >
          <Icon name={showOptional ? 'minus' : 'plus'} strokeWidth={2} />
          אימייל, שולחן, מושב והערות
        </Button>
      )}
      <Field label="אימייל" hint={OPTIONAL} className={optional}>
        <Input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          dir="ltr"
          className="text-start"
          defaultValue={guest?.email ?? ''}
        />
      </Field>
      <Field label="שולחן" hint={OPTIONAL} className={optional}>
        <Input name="tableName" defaultValue={guest?.tableName ?? ''} />
      </Field>
      <Field label="מושב" hint={OPTIONAL} className={optional}>
        <Input name="seatNumber" defaultValue={guest?.seatNumber ?? ''} />
      </Field>
      <Field label="הערות" hint={OPTIONAL} className={cn('sm:col-span-2 lg:col-span-3', optional)}>
        <Textarea name="notes" rows={2} defaultValue={guest?.notes ?? ''} />
      </Field>
    </div>
  );
}

/** What a confirmation dialog is currently asking about. */
type PendingDelete = { kind: 'reset' } | { kind: 'guest'; guest: ManagedGuest } | null;

export function GuestManagementPanel({
  mode,
  eventId,
  guests,
  saved = '',
  error = '',
  refusedGuestId = '',
  count = '',
  skipped = '',
}: {
  readonly mode: 'owner' | 'admin';
  readonly eventId: string;
  readonly guests: readonly ManagedGuest[];
  readonly saved?: string;
  /** How many pasted lines held no mobile number. Absent when none did. */
  readonly skipped?: string;
  readonly error?: string;
  /** The guest whose edit was refused. Absent when the refusal was about a new one. */
  readonly refusedGuestId?: string;
  readonly count?: string;
}) {
  const [pickerMessage, setPickerMessage] = useState('');
  const [selectingContacts, setSelectingContacts] = useState(false);
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  // The ids of rows whose edit panel is open. Each panel is a full form — seven fields, a
  // submit-status hook, a delete form — so rendering one per guest up front froze the tab
  // on a real list of hundreds. The summary is always there; the panel mounts on open.
  const [openGuestIds, setOpenGuestIds] = useState<ReadonlySet<string>>(
    () => new Set(refusedGuestId === '' ? [] : [refusedGuestId]),
  );
  const setGuestOpen = (guestId: string, open: boolean) => {
    setOpenGuestIds((current) => {
      if (open === current.has(guestId)) return current;
      const next = new Set(current);
      if (open) next.add(guestId);
      else next.delete(guestId);
      return next;
    });
  };
  const contactsFormRef = useRef<HTMLFormElement>(null);
  const contactsJsonRef = useRef<HTMLInputElement>(null);
  const resetFormRef = useRef<HTMLFormElement>(null);
  const deleteFormRefs = useRef(new Map<string, HTMLFormElement>());
  const supportsContactPicker = useSyncExternalStore(
    subscribeToContactPicker,
    getContactPickerSnapshot,
    getServerContactPickerSnapshot,
  );

  const saveAction = mode === 'admin' ? adminSaveGuestAction : saveGuestAction;
  const deleteAction = mode === 'admin' ? adminDeleteGuestAction : deleteGuestAction;
  const resetAction = mode === 'admin' ? adminResetGuestListAction : resetGuestListAction;
  const contactAction =
    mode === 'admin' ? adminImportPhoneContactsAction : importPhoneContactsAction;
  const fileAction = mode === 'admin' ? adminImportGuestFileAction : importGuestFileAction;
  const status = messageFor(saved, error, count, skipped);

  const totalPeople = useMemo(
    () => guests.reduce((sum, guest) => sum + guest.partySize, 0),
    [guests],
  );
  const assignedGuests = useMemo(
    () =>
      guests.filter((guest) => guest.tableName !== null && guest.tableName.trim() !== '').length,
    [guests],
  );
  const filteredGuests = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    if (normalizedQuery === '') return guests;

    return guests.filter((guest) => {
      const searchable = [
        guest.fullName,
        guest.phone,
        guest.email ?? '',
        guest.tableName ?? '',
        guest.seatNumber ?? '',
      ]
        .map(normalizeSearch)
        .join(' ');
      return searchable.includes(normalizedQuery);
    });
  }, [guests, query]);

  const choosePhoneContacts = async () => {
    const contactsApi = (navigator as NavigatorWithContacts).contacts;
    if (contactsApi === undefined) {
      setPickerMessage('הדפדפן הזה אינו מאפשר בחירה ישירה. השתמשו בהדבקה או בהעלאת קובץ.');
      return;
    }

    setSelectingContacts(true);
    setPickerMessage('');
    try {
      const selected = await contactsApi.select(['name', 'tel'], { multiple: true });
      const rows = selected.flatMap((contact) => {
        const name = contact.name?.[0]?.trim() ?? '';
        return (contact.tel ?? []).flatMap((phone) => {
          const cleanPhone = phone.trim();
          return cleanPhone === '' ? [] : [{ name: name || cleanPhone, phone: cleanPhone }];
        });
      });
      if (rows.length === 0) {
        setPickerMessage('לא נבחרו אנשי קשר עם מספר טלפון.');
        return;
      }
      if (contactsJsonRef.current === null || contactsFormRef.current === null) return;
      contactsJsonRef.current.value = JSON.stringify(rows);
      contactsFormRef.current.requestSubmit();
    } catch (pickerError) {
      if (pickerError instanceof DOMException && pickerError.name === 'AbortError') return;
      setPickerMessage('לא ניתן היה לפתוח את אנשי הקשר. אפשר להשתמש בהדבקה או בקובץ.');
    } finally {
      setSelectingContacts(false);
    }
  };

  /**
   * The dialog confirms; the form that was already on the page submits. Nothing about
   * the write changes — the same action, the same hidden fields — only the question is
   * asked by the page instead of by the browser.
   */
  const confirmPendingDelete = () => {
    if (pendingDelete === null) return;
    const form =
      pendingDelete.kind === 'reset'
        ? resetFormRef.current
        : deleteFormRefs.current.get(pendingDelete.guest.id);
    setPendingDelete(null);
    form?.requestSubmit();
  };

  return (
    <div className="space-y-6">
      {status !== null && <Alert tone={status.tone}>{status.text}</Alert>}

      {/*
        Once there is a list, the list is what a host comes for, so the two ways of adding
        to it wait in one row each. On an empty event they are the whole job and stand open.
        A guest just added keeps the form open for the next one.
      */}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <DisclosureSection
          id="manual-add"
          icon="user-plus"
          title="מוזמן חדש"
          hint="שם, טלפון וכמות"
          defaultOpen={
            guests.length === 0 ||
            saved === 'guest-added' ||
            saved === 'guest-merged' ||
            (refusedGuestId === '' && REFUSED_SAVES.has(error))
          }
          className="lg:has-[[data-section-disclosure][open]]:col-span-2"
        >
          <form action={saveAction} className="space-y-5">
            <input type="hidden" name="eventId" value={eventId} />
            <GuestFields />
            <SubmitButton
              idleLabel="הוספת מוזמן"
              pendingLabel="מוסיף מוזמן..."
              icon="plus"
              className="w-full sm:w-auto"
            />
          </form>
        </DisclosureSection>

        <DisclosureSection
          id="phone-import"
          icon="contacts"
          title="ייבוא רשימה"
          hint="מאנשי הקשר, מהדבקה או מקובץ Excel"
          defaultOpen={
            guests.length === 0 || error.startsWith('contacts') || error.startsWith('file')
          }
          className="lg:has-[[data-section-disclosure][open]]:col-span-2"
        >
          <form ref={contactsFormRef} action={contactAction} className="space-y-4">
            <input type="hidden" name="eventId" value={eventId} />
            <input ref={contactsJsonRef} type="hidden" name="contactsJson" />

            <Field
              label="הדבקת רשימה"
              hint="שורה לכל מוזמן, שם ומספר טלפון בכל סדר. פסיק לא חובה — אפשר להדביק ישר מוואטסאפ או מפתק."
            >
              <Textarea
                name="pastedContacts"
                rows={4}
                placeholder={'ישראל ישראלי, 050-1234567\nשרה כהן, 052-7654321'}
              />
            </Field>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <SubmitButton
                idleLabel="ייבוא הרשימה המודבקת"
                pendingLabel="מייבא אנשי קשר..."
                icon="upload"
                className="w-full sm:w-auto"
              />
              {/* Only Chrome on Android can open the address book. Everywhere else the first
                  thing in this section was a greyed button under a warning, about something
                  the device would never do; one line at the end says it instead. */}
              {supportsContactPicker && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={choosePhoneContacts}
                  disabled={selectingContacts}
                  aria-disabled={selectingContacts}
                  className="w-full sm:w-auto"
                >
                  <Icon name="contacts" />
                  {selectingContacts ? 'פותח אנשי קשר...' : 'בחירה מאנשי הקשר בטלפון'}
                </Button>
              )}
            </div>
            {!supportsContactPicker && (
              <p className="text-muted-foreground text-xs">
                בטלפון אנדרואיד, בדפדפן Chrome, אפשר גם לבחור ישירות מאנשי הקשר.
              </p>
            )}
            {pickerMessage !== '' && (
              <p role="status" className="text-muted-foreground text-sm">
                {pickerMessage}
              </p>
            )}
          </form>

          <form action={fileAction} className="border-border mt-6 space-y-4 border-t pt-6">
            <input type="hidden" name="eventId" value={eventId} />
            <Field
              label="קובץ מהטלפון או מהמחשב"
              hint={
                mode === 'owner'
                  ? 'שם וטלפון, מ-Excel, CSV או TSV, עד 4MB. לייבוא עם כמות, שולחן, מנה וצד יש ייבוא מלא בכלים המתקדמים.'
                  : 'שם וטלפון, מ-Excel, CSV או TSV, עד 4MB. ייבוא חוזר מעדכן לפי מספר הטלפון בלי ליצור כפילויות.'
              }
              required
            >
              <Input
                name="guestFile"
                type="file"
                accept=".xlsx,.csv,.tsv,.txt"
                className="file:bg-secondary file:text-secondary-foreground py-2 file:me-3 file:rounded-full file:border-0 file:px-3 file:py-1 file:text-sm file:font-semibold"
              />
            </Field>
            <SubmitButton
              idleLabel="ייבוא קובץ"
              pendingLabel="מייבא קובץ..."
              variant="outline"
              icon="upload"
              className="w-full sm:w-auto"
            />
          </form>
        </DisclosureSection>
      </div>

      <section
        id="guest-list"
        tabIndex={-1}
        className="scroll-mt-32"
        aria-labelledby="guest-list-title"
      >
        <Card padding="none" className="p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="guest-list-title" className="text-primary text-xl font-medium sm:text-2xl">
              רשימת המוזמנים
            </h2>
            <div className="text-muted-foreground flex flex-wrap gap-2 text-sm">
              <Badge tone="outline">{guests.length} רשומות</Badge>
              <Badge tone="outline">{totalPeople} אנשים</Badge>
              {assignedGuests > 0 && <Badge tone="gold">{assignedGuests} שובצו</Badge>}
            </div>
          </div>

          {guests.length === 0 ? (
            <div className="border-border bg-secondary/20 mt-6 flex flex-col items-center rounded-2xl border border-dashed p-8 text-center">
              <span className="border-accent-strong/30 text-accent-strong flex size-12 items-center justify-center rounded-full border">
                <Icon name="user-plus" className="size-5" />
              </span>
              <p className="text-primary mt-4 font-semibold">עדיין אין מוזמנים ברשימה</p>
              <p className="text-muted-foreground mt-1 text-sm">
                התחילו בהוספת מוזמן או בייבוא רשימה מוכנה.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <a
                  href="#manual-add"
                  onClick={revealSection}
                  className={buttonClass({ size: 'sm' })}
                >
                  הוספת מוזמן
                </a>
                <a
                  href="#phone-import"
                  onClick={revealSection}
                  className={buttonClass({ variant: 'outline', size: 'sm' })}
                >
                  ייבוא רשימה
                </a>
              </div>
            </div>
          ) : (
            <>
              <SearchInput
                label="חיפוש ברשימה"
                placeholder="שם, טלפון, אימייל או שולחן"
                value={query}
                onValueChange={setQuery}
                className="mt-4"
              />

              {/* The button in each row is a bare tick on a phone, so its meaning is given
                  once here instead of in every row. */}
              {mode === 'owner' && filteredGuests.length > 0 && (
                <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-xs sm:hidden">
                  <Icon name="check" strokeWidth={2.2} className="size-3.5" />
                  לחיצה על הסימן מעדכנת שהאורח הגיע לאירוע.
                </p>
              )}

              {filteredGuests.length === 0 ? (
                <div className="border-border mt-5 rounded-2xl border border-dashed p-6 text-center">
                  <p className="text-primary font-semibold">לא נמצאו מוזמנים מתאימים</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={() => setQuery('')}
                  >
                    הצגת כל המוזמנים
                  </Button>
                </div>
              ) : (
                <ul className="mt-4 space-y-2">
                  {filteredGuests.map((guest) => {
                    const arrived = guest.checkedInAt !== null;
                    return (
                      <li
                        key={guest.id}
                        // Nothing in a row is animated or moved by a transform. Each one is
                        // repeated for every guest, and with eight hundred of them WebKit
                        // could not keep up with a tap on this page.
                        //
                        // Keep the real height of collapsed rows in layout. Their phone
                        // and seating details can wrap, so an estimated height moves the
                        // WhatsApp target while a long anchor jump is still scrolling.
                        className={cn(
                          'border-border relative rounded-2xl border',
                          arrived ? 'border-success/30 bg-success-soft/30' : 'bg-card',
                        )}
                      >
                        {/*
                          Owner mode only, and deliberately so: the person standing at the
                          door is the host, and giving the platform admin a second path to
                          the same write would need a second action with its own ownership
                          check for no one who would use it.

                          Positioned over the row's header rather than inside the
                          `<summary>`: a button nested in a disclosure control is two
                          interactive elements in one, which a screen reader cannot
                          separate and axe reports as a serious failure. The summary
                          reserves the space with its end padding.
                        */}
                        {mode === 'owner' && (
                          <form
                            action={toggleGuestCheckInAction}
                            // Follows the open row through state and not a `:has([open])`
                            // on every row, which the browser re-checks down a list of
                            // eight hundred whenever anything on the page opens.
                            className={cn(
                              'absolute end-12 shrink-0 sm:end-24',
                              openGuestIds.has(guest.id) ? 'top-4' : 'inset-y-0 my-auto h-fit',
                            )}
                          >
                            <input type="hidden" name="eventId" value={eventId} />
                            <input type="hidden" name="guestId" value={guest.id} />
                            <input
                              type="hidden"
                              name="checkedIn"
                              value={arrived ? 'false' : 'true'}
                            />
                            <Button
                              type="submit"
                              variant={arrived ? 'primary' : 'outline'}
                              size="sm"
                              aria-pressed={arrived}
                              aria-label={arrived ? 'הגיע' : 'סימון הגעה'}
                              title={arrived ? 'הגיע' : 'סימון הגעה'}
                              className="gap-1.5 transition-none duration-0 max-sm:w-10 max-sm:px-0"
                            >
                              <Icon name="check" strokeWidth={2.2} />
                              {/* Named on every screen, printed where there is room for it:
                                  beside the words a phone cut the name to five letters. The
                                  name is an attribute because hidden text is a painted layer
                                  of its own, once for each guest. */}
                              <span className="max-sm:hidden">
                                {arrived ? 'הגיע' : 'סימון הגעה'}
                              </span>
                            </Button>
                          </form>
                        )}
                        <details
                          className="group"
                          open={guest.id === refusedGuestId || undefined}
                          onToggle={(event) => setGuestOpen(guest.id, event.currentTarget.open)}
                        >
                          <summary
                            className={cn(
                              'flex cursor-pointer list-none items-center gap-3 rounded-2xl p-3 sm:p-4 [&::-webkit-details-marker]:hidden',
                              mode === 'owner' && 'pe-24 sm:pe-56',
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                                arrived
                                  ? 'bg-success text-success-foreground'
                                  : 'bg-secondary text-primary',
                              )}
                            >
                              {arrived ? (
                                <Icon name="check" strokeWidth={2.4} className="size-4" />
                              ) : (
                                initials(guest.fullName)
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-primary truncate font-semibold">
                                {guest.fullName}
                              </p>
                              <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span dir="ltr">{formatStoredPhoneForDisplay(guest.phone)}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {guest.partySize === 1 ? 'אדם אחד' : `${guest.partySize} אנשים`}
                                </span>
                                {guest.tableName !== null && guest.tableName.trim() !== '' && (
                                  <>
                                    <span aria-hidden="true" className="max-sm:hidden">
                                      ·
                                    </span>
                                    <span className="max-sm:basis-full">
                                      שולחן {guest.tableName}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                            <span className="text-muted-foreground absolute inset-y-0 end-4 inline-flex shrink-0 items-center gap-1 text-sm group-open:bottom-auto group-open:h-18">
                              <span className="hidden sm:inline">עריכה</span>
                              <Icon
                                name="chevron-down"
                                strokeWidth={2}
                                className="size-4 group-open:rotate-180"
                              />
                            </span>
                          </summary>

                          {openGuestIds.has(guest.id) && (
                            <div className="border-border border-t p-4 pt-5">
                              <div className="mb-5 flex flex-wrap gap-2">
                                <a
                                  href={`tel:${guest.phone}`}
                                  className={buttonClass({ variant: 'outline', size: 'sm' })}
                                >
                                  <Icon name="phone" />
                                  חיוג
                                </a>
                                <a
                                  href={whatsappUrl(guest.phone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={buttonClass({ variant: 'outline', size: 'sm' })}
                                >
                                  <Icon name="whatsapp" />
                                  WhatsApp{' '}
                                  <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
                                </a>
                              </div>

                              <form action={saveAction} className="space-y-5">
                                <input type="hidden" name="eventId" value={eventId} />
                                <input type="hidden" name="guestId" value={guest.id} />
                                <GuestFields guest={guest} />
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                  <SubmitButton
                                    idleLabel="שמירת שינויים"
                                    pendingLabel="שומר שינויים..."
                                    className="w-full sm:w-auto"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:bg-destructive-soft hover:text-destructive w-full sm:w-auto"
                                    onClick={() => setPendingDelete({ kind: 'guest', guest })}
                                  >
                                    <Icon name="trash" />
                                    מחיקת המוזמן
                                  </Button>
                                </div>
                              </form>

                              {/* The write itself: hidden, submitted by the dialog above. */}
                              <form
                                action={deleteAction}
                                ref={(element) => {
                                  if (element === null) deleteFormRefs.current.delete(guest.id);
                                  else deleteFormRefs.current.set(guest.id, element);
                                }}
                                className="hidden"
                              >
                                <input type="hidden" name="eventId" value={eventId} />
                                <input type="hidden" name="guestId" value={guest.id} />
                              </form>
                            </div>
                          )}
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Used once in an event's life, if that: it asks for a confirmation anyway, so
                  it does not also need to be the loudest thing under the list. */}
              <div className="border-border mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-muted-foreground text-sm leading-relaxed">
                  מתחילים מחדש? המחיקה מבטלת גם את הקישורים האישיים. אישורי הגעה שהתקבלו נשמרים.
                </p>
                <form ref={resetFormRef} action={resetAction} className="shrink-0">
                  <input type="hidden" name="eventId" value={eventId} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-destructive/40 text-destructive hover:border-destructive hover:bg-destructive-soft hover:text-destructive w-full sm:w-auto"
                    onClick={() => setPendingDelete({ kind: 'reset' })}
                  >
                    <Icon name="trash" />
                    מחיקת כל המוזמנים
                  </Button>
                </form>
              </div>
            </>
          )}
        </Card>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        tone="destructive"
        title={
          pendingDelete?.kind === 'guest'
            ? `למחוק את ${pendingDelete.guest.fullName} מרשימת המוזמנים?`
            : `למחוק את כל ${guests.length} המוזמנים מהאירוע?`
        }
        description={
          pendingDelete?.kind === 'guest'
            ? 'הקישור האישי של המוזמן יבוטל. אישור הגעה שכבר התקבל נשמר.'
            : 'הפעולה תאפס גם נתוני הושבה ומעקב ולא ניתן לבטל אותה. אישורי הגעה שכבר התקבלו נשמרים.'
        }
        confirmLabel={pendingDelete?.kind === 'guest' ? 'מחיקת המוזמן' : 'מחיקת כל המוזמנים'}
        onConfirm={confirmPendingDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
