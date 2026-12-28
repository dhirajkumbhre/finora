/**
 * Money is always handled as an INTEGER number of minor units (paise for INR).
 * Floats are never used for arithmetic, which avoids 0.1 + 0.2 style errors.
 */

/** 125050 -> "1250.50" (used for CSV export). */
export function minorToDecimalString(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

/** Formats minor units for human-readable notification text, e.g. ₹1,25,000.00. */
export function formatMinor(minor: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}
