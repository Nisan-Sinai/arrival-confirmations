import 'server-only';

import { GuestImportError } from '@/lib/guestImport';
import { parsePastedGuests } from '@/lib/guestPaste';
import { tryNormalizeIsraeliPhone } from '@/lib/phone';
import type { GuestCandidate } from '@/lib/guestRows';

export interface GuestContacts {
  /** Where they came from, or null when the form held neither. */
  readonly source: 'phone' | 'paste' | null;
  readonly candidates: readonly GuestCandidate[];
  /** Pasted lines with no name or no number in them. */
  readonly skipped: number;
}

/** A guest as a file, a paste or an address book names one, with the number resolved. */
export function guestCandidate(
  fullName: string,
  phone: string,
  details?: GuestCandidate['details'],
): GuestCandidate {
  const normalized = tryNormalizeIsraeliPhone(phone);
  return { fullName, phone, normalizedPhone: normalized.ok ? normalized.value : null, details };
}

function selectedContacts(value: string): GuestCandidate[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return [];
    const name = 'name' in item && typeof item.name === 'string' ? item.name.trim() : '';
    const phone = 'phone' in item && typeof item.phone === 'string' ? item.phone.trim() : '';
    return name === '' || phone === '' ? [] : [guestCandidate(name, phone)];
  });
}

/**
 * The contacts in the "from the phone, or pasted" form, for the host's page and the
 * platform's alike.
 *
 * The platform's page read a paste with a parser of its own, which wanted a comma between
 * the name and the number under a sentence saying that any order will do.
 */
export function readGuestContacts(formData: FormData): GuestContacts {
  const text = (key: string): string => {
    const value = formData.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };

  const selected = selectedContacts(text('contactsJson'));
  if (selected.length > 0) return { source: 'phone', candidates: selected, skipped: 0 };

  const pasted = text('pastedContacts');
  if (pasted === '') return { source: null, candidates: [], skipped: 0 };
  try {
    const { guests, skipped } = parsePastedGuests(pasted);
    return {
      source: 'paste',
      candidates: guests.map((guest) => guestCandidate(guest.fullName, guest.phone)),
      skipped: skipped.length,
    };
  } catch (error) {
    /* v8 ignore next -- parsePastedGuests throws only GuestImportError */
    if (!(error instanceof GuestImportError)) throw error;
    return { source: 'paste', candidates: [], skipped: 0 };
  }
}
