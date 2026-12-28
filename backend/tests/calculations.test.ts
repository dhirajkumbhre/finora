import { describe, expect, it } from 'vitest';
import {
  accountBalance,
  bucketTrend,
  budgetStatus,
  dueOccurrences,
  goalProgressPct,
  groupByCategory,
  milestonesCrossed,
  occurrenceAt,
  summarize,
} from '../src/services/calculations';
import { addMonthsClamped, isValidDate, monthRange, todayInTimeZone } from '../src/utils/dates';
import { minorToDecimalString } from '../src/utils/money';

const tx = (type: 'income' | 'expense', amountMinor: number, extra = {}) => ({
  type,
  amountMinor,
  categoryId: 'c1',
  date: '2026-06-01',
  ...extra,
});

describe('summarize', () => {
  it('sums income and expenses in integer paise (no float drift)', () => {
    // 0.1 + 0.2 style trap: 10 + 20 paise
    const t = summarize([tx('income', 10), tx('income', 20), tx('expense', 5)]);
    expect(t.incomeMinor).toBe(30);
    expect(t.expenseMinor).toBe(5);
    expect(t.savingsMinor).toBe(25);
  });
  it('computes savings rate and handles zero income', () => {
    expect(summarize([tx('income', 100000), tx('expense', 25000)]).savingsRatePct).toBe(75);
    expect(summarize([tx('expense', 500)]).savingsRatePct).toBe(0);
    expect(summarize([]).savingsMinor).toBe(0);
  });
});

describe('groupByCategory', () => {
  it('groups one type, sorts desc and computes shares', () => {
    const r = groupByCategory(
      [tx('expense', 300, { categoryId: 'a' }), tx('expense', 100, { categoryId: 'b' }), tx('expense', 100, { categoryId: 'a' }), tx('income', 999, { categoryId: 'z' })],
      'expense',
    );
    expect(r).toHaveLength(2);
    expect(r[0].categoryId).toBe('a');
    expect(r[0].totalMinor).toBe(400);
    expect(r[0].sharePct).toBe(80);
  });
});

describe('bucketTrend', () => {
  it('buckets by month and by day, sorted', () => {
    const rows = [
      tx('income', 1000, { date: '2026-02-03' }),
      tx('expense', 400, { date: '2026-01-20' }),
      tx('expense', 100, { date: '2026-01-21' }),
    ];
    const m = bucketTrend(rows, 'month');
    expect(m.map((p) => p.period)).toEqual(['2026-01', '2026-02']);
    expect(m[0].expenseMinor).toBe(500);
    expect(m[0].savingsMinor).toBe(-500);
    expect(bucketTrend(rows, 'day')).toHaveLength(3);
  });
});

describe('budgetStatus', () => {
  it('is ok below 80%', () => expect(budgetStatus(7999, 10000).level).toBe('ok'));
  it('warns at exactly 80%', () => expect(budgetStatus(8000, 10000).level).toBe('warning'));
  it('is still a warning at exactly 100%', () => expect(budgetStatus(10000, 10000).level).toBe('warning'));
  it('is exceeded above 100% and reports negative remaining', () => {
    const s = budgetStatus(12500, 10000);
    expect(s.level).toBe('exceeded');
    expect(s.remainingMinor).toBe(-2500);
    expect(s.pct).toBe(125);
  });
});

describe('accountBalance', () => {
  it('= opening + income - expenses', () => {
    expect(accountBalance(100000, [tx('income', 50000), tx('expense', 20000)])).toBe(130000);
  });
  it('can go negative (credit card owed)', () => {
    expect(accountBalance(0, [tx('expense', 4500)])).toBe(-4500);
  });
});

describe('goals', () => {
  it('caps progress at 100 and floors it', () => {
    expect(goalProgressPct(333, 1000)).toBe(33);
    expect(goalProgressPct(2000, 1000)).toBe(100);
    expect(goalProgressPct(10, 0)).toBe(0);
  });
  it('detects crossed milestones once', () => {
    expect(milestonesCrossed(0, 260, 1000)).toEqual([25]);
    expect(milestonesCrossed(260, 760, 1000)).toEqual([50, 75]);
    expect(milestonesCrossed(760, 1000, 1000)).toEqual([100]);
    expect(milestonesCrossed(500, 510, 1000)).toEqual([]);
  });
});

describe('dates', () => {
  it('validates real calendar dates', () => {
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('06/10/2026')).toBe(false);
  });
  it('clamps month ends from the anchor', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonthsClamped('2026-11-15', 3)).toBe('2027-02-15');
  });
  it('gives month ranges', () => {
    expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRange('2028-02').to).toBe('2028-02-29');
  });
  it('resolves today in a time zone', () => {
    const now = new Date('2026-06-15T20:00:00Z');
    expect(todayInTimeZone('Asia/Kolkata', now)).toBe('2026-06-16'); // already past midnight IST
    expect(todayInTimeZone('UTC', now)).toBe('2026-06-15');
    expect(todayInTimeZone('Not/AZone', now)).toBe('2026-06-15');
  });
  it('formats minor units', () => {
    expect(minorToDecimalString(125050)).toBe('1250.50');
    expect(minorToDecimalString(-5)).toBe('-0.05');
  });
});

describe('recurring schedule maths', () => {
  it('computes occurrences from the anchor (no day drift)', () => {
    expect(occurrenceAt('2026-01-31', 'monthly', 1)).toBe('2026-02-28');
    expect(occurrenceAt('2026-01-31', 'monthly', 2)).toBe('2026-03-31');
    expect(occurrenceAt('2026-01-01', 'weekly', 2)).toBe('2026-01-15');
    expect(occurrenceAt('2028-02-29', 'yearly', 1)).toBe('2029-02-28');
  });
  it('returns all due dates up to today and the next run', () => {
    const r = dueOccurrences({ startDate: '2026-04-10', frequency: 'monthly', runCount: 0, endDate: null }, '2026-06-15');
    expect(r.dates).toEqual(['2026-04-10', '2026-05-10', '2026-06-10']);
    expect(r.runCount).toBe(3);
    expect(r.nextRunDate).toBe('2026-07-10');
  });
  it('generates nothing before the start date and stops at the end date', () => {
    expect(dueOccurrences({ startDate: '2026-07-01', frequency: 'daily', runCount: 0, endDate: null }, '2026-06-15').dates).toHaveLength(0);
    const r = dueOccurrences({ startDate: '2026-06-01', frequency: 'weekly', runCount: 0, endDate: '2026-06-20' }, '2026-12-31');
    expect(r.dates).toEqual(['2026-06-01', '2026-06-08', '2026-06-15']);
    expect(r.nextRunDate).toBeNull();
  });
});
