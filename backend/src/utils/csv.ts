export type CsvCell = string | number | null | undefined;

/**
 * Escapes one CSV cell.
 *
 * 1. Formula-injection guard (OWASP "CSV Injection"): text cells that start with
 *    = + - @ (optionally after whitespace) or a tab / carriage return would be executed by
 *    Excel / Sheets. We prefix them with a single quote so they are shown as plain text.
 *    Real numbers are written as-is, so negative amounts stay numeric.
 * 2. RFC 4180 quoting: cells containing a comma, quote or newline are wrapped in quotes
 *    and embedded quotes are doubled.
 */
export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'number' ? String(value) : value;
  if (typeof value === 'string' && /^\s*[=+\-@]|^[\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(rows: CsvCell[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n') + '\r\n';
}
