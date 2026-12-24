import type { GuestDetailColumns } from '@/lib/guestImport';
import type { GuestInsert } from '@/types/guestDatabase.types';

/**
 * What the `guests` table accepts, for every way a guest gets into it.
 *
 * Five actions write that table, and each had its own idea of the limits: names cut at 200
 * where the column stops at 120, parties of up to 100 where it stops at 50. The database
 * had the last word, and on an import that word covers the whole batch, so one long name
 * or one mistyped e-mail address lost a list of three hundred.
 */
export const GUEST_NAME_MIN_LENGTH = 2;
export const GUEST_NAME_MAX_LENGTH = 120;
export const GUEST_PARTY_MAX = 50;

/** The shape `guests_email_shape` insists on. A browser is content with `dana@home`. */
export function isGuestEmail(value: string): boolean {
  return value.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export interface GuestCandidate {
  readonly fullName: string;
  readonly phone: string;
  /** The number in E.164, or null when it is not an Israeli number. */
  readonly normalizedPhone: string | null;
  /** Only what the source spoke about. See `importedGuestDetails`. */
  readonly details?: GuestDetailColumns;
}

export interface GuestRows {
  readonly rows: readonly GuestInsert[];
  /** Those with no usable name or number, as `name: number`, to be shown to the host. */
  readonly refused: readonly string[];
  /** How many shared a number with another row, and so were folded into it. */
  readonly repeated: number;
}

/**
 * Rows for an upsert on `(event_id, phone_normalized)`.
 *
 * `party_size` is left out unless the source had one. Writing the default here was how
 * pasting a list for the second time, to add two cousins, set every family already on it
 * back to one person. A new guest still gets the 1, from the column's own default.
 */
export function toGuestRows(
  eventId: string,
  candidates: readonly GuestCandidate[],
  importSource: string,
): GuestRows {
  const rows = new Map<string, GuestInsert>();
  const refused: string[] = [];

  for (const { fullName, phone, normalizedPhone, details } of candidates) {
    const name = fullName.trim().slice(0, GUEST_NAME_MAX_LENGTH).trim();
    if (normalizedPhone === null || name.length < GUEST_NAME_MIN_LENGTH) {
      refused.push(`${fullName}: ${phone}`);
      continue;
    }
    rows.set(normalizedPhone, {
      event_id: eventId,
      full_name: name,
      phone: phone.slice(0, 40),
      phone_normalized: normalizedPhone,
      ...details,
      ...(typeof details?.email === 'string' && {
        email: isGuestEmail(details.email) ? details.email : null,
      }),
      import_source: importSource,
      is_active: true,
    });
  }

  return {
    rows: [...rows.values()],
    refused,
    repeated: candidates.length - refused.length - rows.size,
  };
}
