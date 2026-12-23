import 'server-only';

import { GuestImportError } from '@/lib/guestImport';
import { normalizeIsraeliPhone } from '@/lib/phone';

/**
 * A guest list pasted as ordinary text.
 *
 * The spreadsheet import wants a header row naming a name column and a phone column.
 * Production says that is the wrong shape of question. The one real event this product
 * has had — a brit mila, created three days before the day — took six replies through the
 * public form against a single guest row, which means no list was ever imported and no
 * personal link was ever sent. The host shared one link instead, and every feature built
 * on knowing who was invited went unused: you cannot chase who has not replied when the
 * system was never told who was asked.
 *
 * The reason is friction, and it is worth being precise about it. An Israeli host does not
 * hold their guest list as a spreadsheet. They hold it as text — a WhatsApp message to a
 * sibling, a note on their phone, a list typed at a kitchen table. Asking them to build a
 * two-column file with the right headers, days before a simcha, loses to sharing one link
 * every time.
 *
 * So this takes the text as it comes:
 *
 *     דוד כהן 050-123-4567
 *     0529876543  שרה לוי
 *     יוסי ומירי אברהם, 054 111 2222
 *
 * **The phone is what is found; the name is whatever is left.** An Israeli phone number
 * has a shape distinctive enough to locate anywhere in a line, and once it is removed the
 * remainder is a name by definition. Trying it the other way — parse a name, hope a phone
 * follows — fails on the very common "number first" habit and on any name containing a
 * digit.
 */

/**
 * A phone number sitting anywhere in a line — mobile or landline.
 *
 * Landlines were once refused here on the reasoning that a WhatsApp invitation cannot
 * reach one. But every other surface — the manual form, the file import, the send links —
 * already accepts them through `normalizeIsraeliPhone`, so the paste box refusing them was
 * the odd one out, and it silently dropped real relatives whose only number a host has is
 * a home line. Accepting them keeps the list whole; the number simply has no WhatsApp
 * button next to it, which is the honest state of affairs rather than a lost row.
 *
 * The three shapes, matched by their prefix so the invariant with the normaliser holds:
 * a mobile `5x`, a two-digit `07x` non-geographic line, or a one-digit geographic area
 * code (`2 3 4 8 9`) — each followed by a seven-digit subscriber number, with `+972`/`972`
 * and scattered spaces, dashes, dots or brackets all allowed: address books write
 * `(050) 123-4567` and `+972 (0)50-1234567`. The prefixes are exactly those
 * `normalizeIsraeliPhone` knows, `075`/`079`/`06` and the like left out on both sides.
 *
 * The trailing boundary matters. Without it `0501234567890` — a mistyped number with
 * three extra digits — would match its first ten characters and silently invent a
 * plausible wrong number, which is worse than refusing the line.
 */
const PHONE =
  /(?<!\d)\(?(?:(?:\+|00)?972[-–—. ()]{0,3}(?:0[-–—. ()]{0,2})?|0)(?:5\d|7[234678]|[23489])(?:[-–—. ()]{0,2}\d){7}(?!\d)/gu;

/**
 * What a list carries in front of each name when it was copied out of a numbered or
 * bulleted one. Left in, every guest was called `1. דוד כהן` and was greeted by it.
 *
 * A number only counts when it cannot be the start of a telephone: `050.123.4567` opens
 * the line just as `12.` does.
 */
const LIST_MARKER = /^(?:[1-9]\d{0,2}[.)](?!\d)|[-–—•*·▪])\s*/u;

/** Marks that steer text direction, which arrive with a number copied from WhatsApp. */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu;

/**
 * Whatever separated the fields, once the number is lifted out from between them.
 *
 * Taking the number out of the middle of `יוסי ומירי, 0541112222, אברהם` leaves two commas
 * with nothing between them, and a guest called `יוסי ומירי, , אברהם` is what the host
 * would then be reading on the day. Splitting on punctuation and rejoining the surviving
 * fragments with a single space handles the middle and the edges in one pass.
 */
const SEPARATORS = /[\s,;:|/\\]+|(?:^|\s)[-–—.]+(?=\s|$)/gu;

export interface PastedGuest {
  readonly fullName: string;
  readonly phone: string;
}

export interface GuestPasteResult {
  readonly guests: readonly PastedGuest[];
  /**
   * Lines that held a name but no usable number, kept verbatim.
   *
   * Reported rather than dropped, and rather than failing the whole paste. A list of forty
   * relatives will have one entry someone never got the number for, and rejecting all
   * forty over it sends the host back to the public-link shortcut this exists to replace.
   */
  readonly skipped: readonly string[];
}

export function parsePastedGuests(input: string): GuestPasteResult {
  if (input.trim() === '') {
    throw new GuestImportError('לא הודבקה רשימה.');
  }

  const guests: PastedGuest[] = [];
  const skipped: string[] = [];
  // Normalised so a number pasted once as 050-1234567 and once as +972501234567 is one
  // guest, not two. The file import dedupes the same way further down the pipeline; doing
  // it here as well means the count shown back to the host is the count that lands.
  const seen = new Set<string>();

  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.replace(INVISIBLE, '').replace(/\s+/gu, ' ').trim();
    if (line === '') continue;

    const number = line.match(PHONE)?.[0];
    if (number === undefined) {
      skipped.push(line);
      continue;
    }

    // No guard around this, and that is a deliberate contract rather than an oversight:
    // every shape `PHONE` matches is a shape `normalizeIsraeliPhone` accepts. A try/catch
    // here would be unreachable defensive code — untestable, and therefore unable to tell
    // anyone when it stopped being true. The invariant is asserted directly in the tests
    // instead, so the two definitions drifting apart fails loudly at build time rather
    // than quietly at a guest's expense.
    const phone = normalizeIsraeliPhone(number);

    // Every number goes, not only the one that was used: a couple listed with two would
    // otherwise carry the second as part of their name.
    const fullName = line
      .replace(LIST_MARKER, '')
      .replace(PHONE, ' ')
      .split(SEPARATORS)
      .filter((part) => part !== '')
      .join(' ');

    if (fullName === '') {
      // A bare number with nobody attached. Kept out rather than invented a name for,
      // because "0501234567" as a guest name is what the host would see on the day.
      skipped.push(line);
      continue;
    }

    if (seen.has(phone)) continue;
    seen.add(phone);
    guests.push({ fullName, phone });
  }

  if (guests.length === 0) {
    throw new GuestImportError('לא נמצא אף מספר טלפון ברשימה שהודבקה.');
  }

  return { guests, skipped };
}
