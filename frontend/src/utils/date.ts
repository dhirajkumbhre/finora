import {
  endOfMonth, endOfWeek, endOfYear, format, parseISO, startOfMonth, startOfWeek, startOfYear, subMonths,
} from 'date-fns';

export type RangePreset = 'week' | 'month' | 'last_month' | 'last_3_months' | 'year' | 'custom';

export const PRESET_LABELS: Record<RangePreset, string> = {
  week: 'This week',
  month: 'This month',
  last_month: 'Last month',
  last_3_months: 'Last 3 months',
  year: 'This year',
  custom: 'Custom range',
};

export const toISODate = (d: Date) => format(d, 'yyyy-MM-dd');
export const toMonth = (d: Date) => format(d, 'yyyy-MM');

/** "Last 3 months" = the current month plus the two before it (whole calendar months). */
export function presetRange(preset: Exclude<RangePreset, 'custom'>, now = new Date()): { from: string; to: string } {
  switch (preset) {
    case 'week':
      return { from: toISODate(startOfWeek(now, { weekStartsOn: 1 })), to: toISODate(endOfWeek(now, { weekStartsOn: 1 })) };
    case 'month':
      return { from: toISODate(startOfMonth(now)), to: toISODate(endOfMonth(now)) };
    case 'last_month': {
      const d = subMonths(now, 1);
      return { from: toISODate(startOfMonth(d)), to: toISODate(endOfMonth(d)) };
    }
    case 'last_3_months':
      return { from: toISODate(startOfMonth(subMonths(now, 2))), to: toISODate(endOfMonth(now)) };
    case 'year':
      return { from: toISODate(startOfYear(now)), to: toISODate(endOfYear(now)) };
  }
}

/** Formats a stored "YYYY-MM-DD" using the user's chosen date-fns pattern. */
export function formatDisplayDate(date: string, pattern = 'dd/MM/yyyy'): string {
  try {
    return format(parseISO(date), pattern);
  } catch {
    return date;
  }
}

export const formatMonthLabel = (month: string) => format(parseISO(`${month}-01`), 'MMM yyyy');
export const formatDayLabel = (date: string) => format(parseISO(date), 'd MMM');
