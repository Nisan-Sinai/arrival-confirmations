/**
 * One cell of a file that opens in Excel.
 *
 * Excel runs a cell that begins with `=`, `+`, `-` or `@`, and most of what goes into these
 * files was typed by a guest on a public page. A name written as a formula could send the
 * whole guest list out when the host opens the file, so such text gets the apostrophe that
 * tells Excel to read it as text. A plain number, a phone in `+972` form among them, is
 * left as it is.
 */
function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) && !/^[+-]?\d+$/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The mark in front is what makes Excel read Hebrew as Hebrew. */
export function buildCsv(rows: readonly (readonly (string | number)[])[]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}
