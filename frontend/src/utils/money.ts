/**
 * Money helpers. Amounts are integer minor units (paise). Typed text is converted with
 * string/integer arithmetic only: no parseFloat, so 0.1 + 0.2 style errors cannot occur.
 */

/** 125050 -> "₹1,25,050.00" (Indian digit grouping for INR). */
export function formatMoney(minor: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}

/** Compact form for chart axes: 1250000 -> "₹12.5K". */
export function formatCompact(minor: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(minor / 100);
}

/** "1,250.5" -> 125050. Returns null for anything that is not a valid amount with at most 2 decimals. */
export function parseMoneyToMinor(input: string): number | null {
  const cleaned = input.replace(/[,\s₹$€£]/g, '');
  const m = cleaned.match(/^(\d{1,10})(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  const whole = Number(m[1]);
  const frac = Number((m[2] ?? '').padEnd(2, '0'));
  return whole * 100 + frac;
}

/** 125050 -> "1250.50" for form inputs. */
export function minorToInput(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
