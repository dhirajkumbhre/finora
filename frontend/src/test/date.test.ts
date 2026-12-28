import { describe, expect, it } from 'vitest';
import { formatDisplayDate, presetRange } from '@/utils/date';

const now = new Date(2026, 11, 3); // Thu 3 Dec 2026 (local)

describe('presetRange', () => {
  it('this month', () => expect(presetRange('month', now)).toEqual({ from: '2026-12-01', to: '2026-12-31' }));
  it('last month', () => expect(presetRange('last_month', now)).toEqual({ from: '2026-11-01', to: '2026-11-30' }));
  it('last 3 months = current + two previous calendar months', () =>
    expect(presetRange('last_3_months', now)).toEqual({ from: '2026-10-01', to: '2026-12-31' }));
  it('this year', () => expect(presetRange('year', now)).toEqual({ from: '2026-01-01', to: '2026-12-31' }));
  it('this week starts on Monday', () => expect(presetRange('week', now)).toEqual({ from: '2026-11-30', to: '2026-12-06' }));
});

describe('formatDisplayDate', () => {
  it('applies the user pattern', () => {
    expect(formatDisplayDate('2026-12-03', 'dd/MM/yyyy')).toBe('03/12/2026');
    expect(formatDisplayDate('2026-12-03', 'MM/dd/yyyy')).toBe('12/03/2026');
  });
});
