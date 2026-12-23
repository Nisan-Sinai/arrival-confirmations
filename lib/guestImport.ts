import 'server-only';

import { inflateRawSync } from 'node:zlib';

export type ImportedFamilySide = 'side_a' | 'side_b' | 'other' | null;

export interface ImportedGuest {
  readonly fullName: string;
  readonly phone: string;
  readonly email: string | null;
  readonly familySide: ImportedFamilySide;
  readonly partySize: number;
  readonly tableName: string | null;
  readonly seatNumber: string | null;
  readonly mealPreference: string | null;
  readonly notes: string | null;
}

export type GuestImportSource = 'csv' | 'xlsx';

export interface ImportedGuestRows {
  readonly rows: readonly ImportedGuest[];
  /** The optional columns the file really had. See `importedGuestDetails`. */
  readonly columns: readonly GuestDetailColumn[];
  /** Rows with a name or a number but not both, by whichever of the two they held. */
  readonly skipped: readonly string[];
}

export interface GuestImportResult extends ImportedGuestRows {
  readonly source: GuestImportSource;
}

/**
 * Which kind of refusal this is, for the pages that report it through the address bar and
 * so cannot carry the sentence itself.
 */
export type GuestImportRefusal = 'format' | 'columns' | 'rows' | 'limit';

export class GuestImportError extends Error {
  readonly reason: GuestImportRefusal;

  constructor(message: string, reason: GuestImportRefusal = 'format') {
    super(message);
    this.name = 'GuestImportError';
    this.reason = reason;
  }
}

/**
 * The largest file the site takes, in one place for every import.
 *
 * It was 5MB on the page and 1MB in practice, which is where Next.js stops reading a
 * Server Action. `next.config.ts` raises that, but Vercel refuses any request over 4.5MB
 * whatever the application says, so four is the most that can honestly be promised.
 */
export const GUEST_FILE_MAX_BYTES = 4_000_000;

const HEADER_ALIASES = {
  fullName: [
    'שם',
    'שם מלא',
    'שם המוזמן',
    'שם פרטי',
    'שמות',
    'name',
    'full name',
    'guest name',
    'first name',
  ],
  lastName: ['שם משפחה', 'last name', 'family name', 'surname'],
  phone: [
    'טלפון',
    'נייד',
    'מספר טלפון',
    'מס טלפון',
    'טל',
    'טלפון נייד',
    'טל נייד',
    'מספר נייד',
    'מס נייד',
    'פלאפון',
    'מספר פלאפון',
    'סלולרי',
    'phone',
    'phone number',
    'mobile',
    'mobile phone',
    'mobile number',
    'cell',
    'cell phone',
    'telephone',
  ],
  email: ['אימייל', 'דואל', 'דוא"ל', 'מייל', 'email', 'e-mail'],
  familySide: ['צד', 'צד משפחה', 'family side', 'side'],
  partySize: [
    'כמות',
    'כמות מוזמנים',
    'כמות אורחים',
    'כמות אנשים',
    'מספר מוזמנים',
    'מספר אורחים',
    'מספר אנשים',
    'מס מוזמנים',
    'מס אורחים',
    'גודל קבוצה',
    'party size',
    'guests',
    'count',
  ],
  tableName: ['שולחן', 'שם שולחן', 'table', 'table name'],
  seatNumber: ['מושב', 'כיסא', 'מספר כיסא', 'seat', 'seat number'],
  mealPreference: ['מנה', 'סוג מנה', 'העדפת מנה', 'תפריט', 'meal', 'meal preference', 'menu'],
  notes: ['הערות', 'הערה', 'notes', 'note'],
} as const;

type HeaderKey = keyof typeof HEADER_ALIASES;

type GuestDetailColumn = Exclude<HeaderKey, 'fullName' | 'lastName' | 'phone'>;

const DETAIL_COLUMNS: readonly GuestDetailColumn[] = [
  'email',
  'familySide',
  'partySize',
  'tableName',
  'seatNumber',
  'mealPreference',
  'notes',
];

/** The optional details of a guest, named as the `guests` table names them. */
export interface GuestDetailColumns {
  readonly email?: string | null;
  readonly family_side?: ImportedFamilySide;
  readonly party_size?: number;
  readonly table_name?: string | null;
  readonly seat_number?: string | null;
  readonly meal_preference?: string | null;
  readonly notes?: string | null;
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('he-IL')
    .replace(/[\s_\-."'׳״]+/g, ' ')
    .trim();
}

function textOrNull(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  return text === '' ? null : text;
}

function parsePartySize(value: string | undefined): number {
  const parsed = Number.parseInt(value?.trim() ?? '', 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 50 ? parsed : 1;
}

function parseFamilySide(value: string | undefined): ImportedFamilySide {
  const normalized = normalizeHeader(value ?? '');
  if (['צד א', 'צד א׳', 'א', 'a', 'side a', 'חתן'].includes(normalized)) return 'side_a';
  if (['צד ב', 'צד ב׳', 'ב', 'b', 'side b', 'כלה'].includes(normalized)) return 'side_b';
  if (normalized === '') return null;
  return 'other';
}

function headerIndex(headers: readonly string[], key: HeaderKey): number {
  const aliases = HEADER_ALIASES[key].map(normalizeHeader);
  return headers.findIndex((header) => aliases.includes(normalizeHeader(header)));
}

/** How far down the headers may be. Lists often open with a title and a date. */
const HEADER_SEARCH_ROWS = 10;

export function rowsToImportedGuests(rows: readonly (readonly string[])[]): ImportedGuestRows {
  const nonEmpty = rows.filter((row) => row.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) throw new GuestImportError('הקובץ ריק.', 'rows');

  const headerRow = nonEmpty
    .slice(0, HEADER_SEARCH_ROWS)
    .findIndex((row) => headerIndex(row, 'fullName') >= 0 && headerIndex(row, 'phone') >= 0);
  if (headerRow < 0) {
    throw new GuestImportError('חסרות עמודות חובה: שם וטלפון.', 'columns');
  }

  const headers = nonEmpty[headerRow]!;
  const indexes: Record<HeaderKey, number> = {
    fullName: headerIndex(headers, 'fullName'),
    lastName: headerIndex(headers, 'lastName'),
    phone: headerIndex(headers, 'phone'),
    email: headerIndex(headers, 'email'),
    familySide: headerIndex(headers, 'familySide'),
    partySize: headerIndex(headers, 'partySize'),
    tableName: headerIndex(headers, 'tableName'),
    seatNumber: headerIndex(headers, 'seatNumber'),
    mealPreference: headerIndex(headers, 'mealPreference'),
    notes: headerIndex(headers, 'notes'),
  };

  const guests: ImportedGuest[] = [];
  const skipped: string[] = [];
  for (const row of nonEmpty.slice(headerRow + 1)) {
    const cell = (key: HeaderKey): string | undefined => {
      const index = indexes[key];
      return index < 0 ? undefined : row[index];
    };

    const firstName = cell('fullName')?.trim() ?? '';
    const lastName = cell('lastName')?.trim() ?? '';
    // A file with both "שם מלא" and "שם משפחה" would otherwise say the surname twice.
    const fullName = firstName.includes(lastName) ? firstName : `${firstName} ${lastName}`.trim();
    const phone = cell('phone')?.trim() ?? '';
    if (fullName === '' && phone === '') continue;
    // One relative nobody has a number for used to refuse the whole list.
    if (fullName === '' || phone === '') {
      skipped.push(fullName || phone);
      continue;
    }

    guests.push({
      fullName,
      phone,
      email: textOrNull(cell('email')),
      familySide: parseFamilySide(cell('familySide')),
      partySize: parsePartySize(cell('partySize')),
      tableName: textOrNull(cell('tableName')),
      seatNumber: textOrNull(cell('seatNumber')),
      mealPreference: textOrNull(cell('mealPreference'))?.slice(0, 120) ?? null,
      notes: textOrNull(cell('notes')),
    });
  }

  if (guests.length === 0) {
    throw new GuestImportError(
      skipped.length > 0 ? 'בכל שורה חייבים להופיע שם וטלפון.' : 'לא נמצאו מוזמנים בקובץ.',
      'rows',
    );
  }
  if (guests.length > 1_000) {
    throw new GuestImportError('ניתן לייבא עד 1,000 מוזמנים בכל קובץ.', 'limit');
  }

  const columns = DETAIL_COLUMNS.filter((key) => indexes[key] >= 0);
  return { rows: guests, columns, skipped };
}

/**
 * A guest's optional details as database columns, holding only what the file spoke about.
 *
 * An import updates the guests who are already on the list. Writing a default for a column
 * the file never had turned a second import of names and numbers into the loss of every
 * head count, table and note the host had entered since the first.
 */
export function importedGuestDetails(
  guest: ImportedGuest,
  columns: readonly GuestDetailColumn[],
): GuestDetailColumns {
  return {
    ...(columns.includes('email') && { email: guest.email }),
    ...(columns.includes('familySide') && { family_side: guest.familySide }),
    ...(columns.includes('partySize') && { party_size: guest.partySize }),
    ...(columns.includes('tableName') && { table_name: guest.tableName }),
    ...(columns.includes('seatNumber') && { seat_number: guest.seatNumber }),
    ...(columns.includes('mealPreference') && { meal_preference: guest.mealPreference }),
    ...(columns.includes('notes') && { notes: guest.notes }),
  };
}

export function parseDelimitedText(text: string): readonly (readonly string[])[] {
  const sample = text.split(/\r?\n/, 1)[0]!;
  const delimiters = [',', '\t', ';'] as const;
  const delimiter = delimiters.reduce((best, candidate) => {
    const score = sample.split(candidate).length;
    return score > sample.split(best).length ? candidate : best;
  }, delimiters[0]);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const pushCell = () => {
    row.push(cell);
    cell = '';
  };
  const pushRow = () => {
    pushCell();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === delimiter && !quoted) {
      pushCell();
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      pushRow();
    } else {
      cell += character;
    }
  }

  if (cell !== '' || row.length > 0) pushRow();
  return rows;
}

function findEndOfCentralDirectory(buffer: Buffer): number {
  const minimum = Math.max(0, buffer.length - 65_557);
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) return offset;
  }
  throw new GuestImportError('קובץ ה-Excel אינו תקין.');
}

function unzipEntries(buffer: Buffer): Map<string, Buffer> {
  const end = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  const entries = new Map<string, Buffer>();

  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new GuestImportError('ספריית קובץ ה-Excel פגומה.');
    }

    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const fileName = buffer.subarray(offset + 46, offset + 46 + fileNameLength).toString('utf8');

    if (buffer.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new GuestImportError('רשומת קובץ ה-Excel פגומה.');
    }
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);

    if (method === 0) entries.set(fileName, Buffer.from(compressed));
    else if (method === 8) entries.set(fileName, inflateRawSync(compressed));
    else throw new GuestImportError('קובץ ה-Excel משתמש בדחיסה שאינה נתמכת.');

    offset += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    );
}

function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/i)![0]!.toUpperCase();
  let value = 0;
  for (const letter of letters) value = value * 26 + letter.charCodeAt(0) - 64;
  return value - 1;
}

/**
 * Every `<name …>` element, in order, including those written `<name … />`.
 *
 * Excel writes an empty cell that has a border or a colour as `<c r="B2" s="1"/>`. Reading
 * only the long form took such a cell for the opening of the next one, so the phone number
 * landed in the e-mail column and the file was refused for having no phone numbers.
 */
function xmlElements(xml: string, name: string): readonly { attributes: string; body: string }[] {
  const element = new RegExp(`<${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${name}>)`, 'g');
  return [...xml.matchAll(element)].map((match) => ({
    attributes: match[1]!,
    body: match[2] ?? '',
  }));
}

function parseSharedStrings(xml: string | undefined): readonly string[] {
  if (xml === undefined) return [];
  return xmlElements(xml, 'si').map(({ body }) =>
    decodeXmlText(
      xmlElements(body, 't')
        .map((fragment) => fragment.body)
        .join(''),
    ),
  );
}

function parseSheetRows(
  xml: string,
  sharedStrings: readonly string[],
): readonly (readonly string[])[] {
  const rows: string[][] = [];
  for (const { body: cells } of xmlElements(xml, 'row')) {
    const row: string[] = [];
    for (const { attributes, body } of xmlElements(cells, 'c')) {
      const referenceMatch = /\br="([A-Z]+\d+)"/i.exec(attributes);
      const typeMatch = /\bt="([^"]+)"/.exec(attributes);
      const valueMatch = /<v>([\s\S]*?)<\/v>/.exec(body);
      const inlineMatch = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(body);
      const reference = referenceMatch === null ? 'A1' : referenceMatch[1]!;
      const type = typeMatch === null ? '' : typeMatch[1]!;
      const raw = valueMatch === null ? '' : valueMatch[1]!;
      const inline = inlineMatch === null ? '' : inlineMatch[1]!;
      const value =
        type === 's'
          ? (sharedStrings[Number.parseInt(raw, 10)] ?? '')
          : type === 'inlineStr'
            ? decodeXmlText(inline)
            : decodeXmlText(raw);
      row[columnIndex(reference)] = value;
    }
    rows.push(Array.from({ length: row.length }, (_unused, index) => row[index] ?? ''));
  }
  return rows;
}

export function parseXlsxRows(input: Uint8Array): readonly (readonly string[])[] {
  const entries = unzipEntries(Buffer.from(input));
  const sheetPath = [...entries.keys()]
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort()[0];
  if (sheetPath === undefined) throw new GuestImportError('לא נמצא גיליון בקובץ ה-Excel.');

  const sheet = entries.get(sheetPath);
  if (sheet === undefined) throw new GuestImportError('לא ניתן לקרוא את הגיליון.');
  const shared = entries.get('xl/sharedStrings.xml');
  return parseSheetRows(sheet.toString('utf8'), parseSharedStrings(shared?.toString('utf8')));
}

/**
 * The text of a CSV, whichever way Excel saved it.
 *
 * "CSV (Comma delimited)" on a Hebrew Windows is written in Windows-1255 and "Unicode
 * Text" in UTF-16. Read as UTF-8 both turned the headers to noise, and the host was told
 * the name and phone columns were missing while looking at them.
 */
function decodeText(input: Uint8Array): string {
  if (input[0] === 0xff && input[1] === 0xfe) return new TextDecoder('utf-16le').decode(input);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(input);
  } catch {
    return new TextDecoder('windows-1255').decode(input);
  }
}

export function importGuestsFromFile(input: Uint8Array, fileName: string): GuestImportResult {
  const lower = fileName.toLocaleLowerCase('en-US');
  if (lower.endsWith('.xlsx')) {
    return { source: 'xlsx', ...rowsToImportedGuests(parseXlsxRows(input)) };
  }
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    return { source: 'csv', ...rowsToImportedGuests(parseDelimitedText(decodeText(input))) };
  }
  throw new GuestImportError('יש להעלות קובץ Excel מסוג XLSX או קובץ CSV/TSV.');
}
