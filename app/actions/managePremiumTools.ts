'use server';

import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';

import { getEventLicense } from '@/app/_lib/eventLicenses';
import { guestCandidate } from '@/app/_lib/guestContacts';
import { isMonetizedEvent } from '@/app/_lib/plans';
import { updateGuestsEach, withSeatingTables, type GuestChange } from '@/app/_lib/seatingWrites';
import {
  GUEST_FILE_MAX_BYTES,
  GuestImportError,
  importedGuestDetails,
  importGuestsFromFile,
} from '@/lib/guestImport';
import { toGuestRows } from '@/lib/guestRows';
import { isHexColor, isInvitationStyle, normalizeHttpsUrl } from '@/lib/premiumEventTools';
import { fetchAllRows } from '@/lib/server/allRows';
import { createUserClient } from '@/lib/server/supabase';

export interface PremiumToolState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly details?: readonly string[];
  /** What was typed into a branding form that was refused, for the form to come back with. */
  readonly branding?: {
    readonly primaryColor: string;
    readonly accentColor: string;
    readonly logoUrl: string;
    readonly invitationStyle: string;
  };
}

interface OwnedEvent {
  readonly id: string;
  readonly public_id: string;
  readonly title: string;
  readonly created_at: string;
}

interface OwnedPremiumContext {
  readonly db: SupabaseClient;
  readonly event: OwnedEvent;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

async function requireOwnedPremiumEvent(eventId: string): Promise<OwnedPremiumContext | null> {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) return null;

  const db = supabase as unknown as SupabaseClient;
  const { data } = await db
    .from('events')
    .select('id, public_id, title, created_at')
    .eq('id', eventId)
    .maybeSingle();
  if (data === null) return null;

  const event = data as OwnedEvent;
  const license = await getEventLicense(
    event.id,
    isMonetizedEvent(event.created_at) ? 'trial' : 'legacy',
  );
  const paidTools = license.plan === 'premium' || license.plan === 'pro';
  const enabled = license.plan === 'legacy' || (paidTools && license.status === 'active');
  return enabled ? { db, event } : null;
}

function denied(): PremiumToolState {
  return {
    status: 'error',
    message: 'הכלים המתקדמים זמינים באירוע Premium או Pro פעיל בלבד.',
  };
}

export async function importGuestsAction(
  _previous: PremiumToolState,
  formData: FormData,
): Promise<PremiumToolState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedPremiumEvent(eventId);
  if (context === null) return denied();

  const file = formData.get('guestFile');
  if (!(file instanceof File) || file.size === 0) {
    return { status: 'error', message: 'יש לבחור קובץ XLSX, CSV או TSV.' };
  }
  if (file.size > GUEST_FILE_MAX_BYTES) {
    return { status: 'error', message: 'הקובץ גדול מדי. הגודל המרבי הוא 4MB.' };
  }

  try {
    const parsed = importGuestsFromFile(new Uint8Array(await file.arrayBuffer()), file.name);
    const { rows, refused, repeated } = toGuestRows(
      context.event.id,
      parsed.rows.map((guest) =>
        guestCandidate(guest.fullName, guest.phone, importedGuestDetails(guest, parsed.columns)),
      ),
      parsed.source,
    );
    const left = [...parsed.skipped, ...refused];

    if (rows.length === 0) {
      return {
        status: 'error',
        message: 'לא נמצא אף מספר טלפון ישראלי תקין בקובץ.',
        details: left.slice(0, 10),
      };
    }

    const { error } = await context.db
      .from('guests')
      .upsert(await withSeatingTables(context.db, context.event.id, rows), {
        onConflict: 'event_id,phone_normalized',
        ignoreDuplicates: false,
      });
    if (error) return { status: 'error', message: 'שמירת המוזמנים נכשלה. נסו שוב.' };

    revalidatePath(`/dashboard/events/${eventId}`);
    revalidatePath(`/dashboard/events/${eventId}/guests`);
    return {
      status: 'success',
      message:
        `יובאו ${rows.length} מוזמנים בהצלחה.` +
        (left.length > 0 ? ` ${left.length} שורות ללא שם או טלפון תקין לא יובאו.` : '') +
        (repeated > 0 ? ` ${repeated} שורות עם מספר שחוזר בקובץ אוחדו.` : ''),
      details: left.slice(0, 10),
    };
  } catch (error) {
    if (error instanceof GuestImportError) {
      return { status: 'error', message: error.message };
    }
    return { status: 'error', message: 'לא ניתן לקרוא את הקובץ. ודאו שהוא תקין ונסו שוב.' };
  }
}

export async function saveBrandingAction(
  _previous: PremiumToolState,
  formData: FormData,
): Promise<PremiumToolState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedPremiumEvent(eventId);
  if (context === null) return denied();

  const primaryColor = text(formData, 'primaryColor');
  const accentColor = text(formData, 'accentColor');
  const logoInput = text(formData, 'logoUrl');
  const invitationStyle = text(formData, 'invitationStyle');
  const logoUrl = normalizeHttpsUrl(logoInput);

  const refused = {
    status: 'error',
    branding: { primaryColor, accentColor, logoUrl: logoInput, invitationStyle },
  } as const;
  if (!isHexColor(primaryColor) || !isHexColor(accentColor)) {
    return { ...refused, message: 'יש לבחור צבעים תקינים בפורמט HEX.' };
  }
  if (logoInput !== '' && logoUrl === null) {
    return { ...refused, message: 'כתובת הלוגו חייבת להיות כתובת HTTPS תקינה.' };
  }
  if (!isInvitationStyle(invitationStyle)) {
    return { ...refused, message: 'סגנון ההזמנה אינו תקין.' };
  }

  const { error } = await context.db
    .from('events')
    .update({
      brand_primary_color: primaryColor.toUpperCase(),
      brand_accent_color: accentColor.toUpperCase(),
      brand_logo_url: logoUrl,
      invitation_style: invitationStyle,
    })
    .eq('id', eventId);
  if (error) return { ...refused, message: 'שמירת המיתוג נכשלה.' };

  revalidatePath(`/dashboard/events/${eventId}/guests`);
  revalidatePath('/e', 'layout');
  return { status: 'success', message: 'המיתוג נשמר ומופיע בהזמנה.' };
}

export async function saveSeatingAction(
  _previous: PremiumToolState,
  formData: FormData,
): Promise<PremiumToolState> {
  const eventId = text(formData, 'eventId');
  const context = await requireOwnedPremiumEvent(eventId);
  if (context === null) return denied();

  const guestIds = formData.getAll('guestId');
  const tableNames = formData.getAll('tableName');
  const seatNumbers = formData.getAll('seatNumber');
  if (guestIds.length !== tableNames.length || guestIds.length !== seatNumbers.length) {
    return { status: 'error', message: 'נתוני ההושבה אינם תקינים.' };
  }

  const seats = new Map(
    (
      await fetchAllRows<{ id: string; table_name: string | null; seat_number: string | null }>(
        'guests',
        (from, to) =>
          context.db
            .from('guests')
            .select('id, table_name, seat_number')
            .eq('event_id', eventId)
            .eq('is_active', true)
            .order('id')
            .range(from, to),
      )
    ).map((guest) => [guest.id, guest]),
  );
  const changes: GuestChange[] = [];
  for (let index = 0; index < guestIds.length; index += 1) {
    const guestId = guestIds[index];
    const tableName = tableNames[index];
    const seatNumber = seatNumbers[index];
    if (
      typeof guestId !== 'string' ||
      typeof tableName !== 'string' ||
      typeof seatNumber !== 'string'
    ) {
      return { status: 'error', message: 'נתוני ההושבה אינם תקינים.' };
    }
    const guest = seats.get(guestId);
    if (guest === undefined) continue;
    const values = {
      table_name: tableName.trim().slice(0, 100) || null,
      seat_number: seatNumber.trim().slice(0, 50) || null,
    };
    if (guest.table_name !== values.table_name || guest.seat_number !== values.seat_number) {
      changes.push({ id: guestId, values });
    }
  }
  if (!(await updateGuestsEach(context.db, eventId, changes))) {
    return { status: 'error', message: 'שמירת ההושבה נכשלה.' };
  }

  revalidatePath(`/dashboard/events/${eventId}/guests`);
  return { status: 'success', message: 'מפת ההושבה נשמרה.' };
}
