/**
 * Pure financial calculations. No I/O here, so everything is unit-tested in isolation.
 * All amounts are integer minor units (paise).
 */
import type { Frequency, Transaction, TxType } from '../types';
import { addDays, addMonthsClamped, daysBetween, monthOf } from '../utils/dates';

type TxLike = Pick<Transaction, 'type' | 'amountMinor'>;

export interface Totals {
  incomeMinor: number;
  expenseMinor: number;
  savingsMinor: number;
  /** (income - expense) / income as a percentage with 2 decimals; 0 when there is no income. */
  savingsRatePct: number;
}

export function summarize(txs: TxLike[]): Totals {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const t of txs) {
    if (t.type === 'income') incomeMinor += t.amountMinor;
    else expenseMinor += t.amountMinor;
  }
  const savingsMinor = incomeMinor - expenseMinor;
  const savingsRatePct =
    incomeMinor > 0 ? Math.round((savingsMinor * 10000) / incomeMinor) / 100 : 0;
  return { incomeMinor, expenseMinor, savingsMinor, savingsRatePct };
}

export interface CategoryTotal {
  categoryId: string;
  totalMinor: number;
  count: number;
  sharePct: number;
}

/** Groups transactions of ONE type by category, largest first. */
export function groupByCategory(
  txs: Pick<Transaction, 'type' | 'amountMinor' | 'categoryId'>[],
  type: TxType,
): CategoryTotal[] {
  const map = new Map<string, { totalMinor: number; count: number }>();
  let grand = 0;
  for (const t of txs) {
    if (t.type !== type) continue;
    const cur = map.get(t.categoryId) ?? { totalMinor: 0, count: 0 };
    cur.totalMinor += t.amountMinor;
    cur.count += 1;
    grand += t.amountMinor;
    map.set(t.categoryId, cur);
  }
  return [...map.entries()]
    .map(([categoryId, v]) => ({
      categoryId,
      ...v,
      sharePct: grand > 0 ? Math.round((v.totalMinor * 10000) / grand) / 100 : 0,
    }))
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

export interface TrendPoint {
  period: string; // YYYY-MM-DD (day) or YYYY-MM (month)
  incomeMinor: number;
  expenseMinor: number;
  savingsMinor: number;
}

export type Granularity = 'day' | 'month';

/** Day buckets for ranges up to 62 days, month buckets above that. */
export function pickGranularity(from: string, to: string): Granularity {
  return daysBetween(from, to) <= 62 ? 'day' : 'month';
}

export function bucketTrend(
  txs: Pick<Transaction, 'type' | 'amountMinor' | 'date'>[],
  granularity: Granularity,
): TrendPoint[] {
  const map = new Map<string, TrendPoint>();
  for (const t of txs) {
    const period = granularity === 'day' ? t.date : monthOf(t.date);
    const p = map.get(period) ?? { period, incomeMinor: 0, expenseMinor: 0, savingsMinor: 0 };
    if (t.type === 'income') p.incomeMinor += t.amountMinor;
    else p.expenseMinor += t.amountMinor;
    p.savingsMinor = p.incomeMinor - p.expenseMinor;
    map.set(period, p);
  }
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period));
}

export type BudgetLevel = 'ok' | 'warning' | 'exceeded';

export interface BudgetStatus {
  spentMinor: number;
  remainingMinor: number; // negative when over budget
  pct: number; // may exceed 100
  level: BudgetLevel;
}

/**
 * warning  : spent has reached 80% of the budget (inclusive) but not passed it
 * exceeded : spent is strictly greater than the budget
 * Integer arithmetic only (spent * 100 >= amount * 80) so 80% is detected exactly.
 */
export function budgetStatus(spentMinor: number, amountMinor: number): BudgetStatus {
  const pct = amountMinor > 0 ? Math.round((spentMinor * 10000) / amountMinor) / 100 : 0;
  let level: BudgetLevel = 'ok';
  if (spentMinor > amountMinor) level = 'exceeded';
  else if (spentMinor * 100 >= amountMinor * 80) level = 'warning';
  return { spentMinor, remainingMinor: amountMinor - spentMinor, pct, level };
}

/**
 * Account balance definition (documented in the README):
 *   current balance = opening balance + all income - all expenses recorded against the account.
 * Savings-goal contributions are tracked separately and do NOT change account balances.
 * For credit cards a negative balance means money owed.
 */
export function accountBalance(openingBalanceMinor: number, txs: TxLike[]): number {
  const t = summarize(txs);
  return openingBalanceMinor + t.incomeMinor - t.expenseMinor;
}

export const GOAL_MILESTONES = [25, 50, 75, 100] as const;

export function goalProgressPct(currentMinor: number, targetMinor: number): number {
  if (targetMinor <= 0) return 0;
  return Math.min(100, Math.floor((currentMinor * 100) / targetMinor));
}

/** Milestones (25/50/75/100) newly reached when moving from `prev` to `next` saved. */
export function milestonesCrossed(prev: number, next: number, target: number): number[] {
  if (target <= 0) return [];
  return GOAL_MILESTONES.filter((m) => prev * 100 < target * m && next * 100 >= target * m);
}

/** The n-th (0-based) occurrence of a recurring schedule, always measured from the start date. */
export function occurrenceAt(startDate: string, frequency: Frequency, n: number): string {
  switch (frequency) {
    case 'daily':
      return addDays(startDate, n);
    case 'weekly':
      return addDays(startDate, 7 * n);
    case 'monthly':
      return addMonthsClamped(startDate, n);
    case 'yearly':
      return addMonthsClamped(startDate, 12 * n);
  }
}

export interface DueResult {
  dates: string[];
  /** runCount after generating `dates`. */
  runCount: number;
  nextRunDate: string | null; // null when the schedule has ended
}

/**
 * Which occurrences are due on or before `today`?
 * `maxCatchUp` bounds how many are generated in one run (protects against a huge backlog).
 */
export function dueOccurrences(
  rec: { startDate: string; frequency: Frequency; runCount: number; endDate: string | null },
  today: string,
  maxCatchUp = 400,
): DueResult {
  const dates: string[] = [];
  let n = rec.runCount;
  while (dates.length < maxCatchUp) {
    const d = occurrenceAt(rec.startDate, rec.frequency, n);
    if (d > today) break;
    if (rec.endDate && d > rec.endDate) break;
    dates.push(d);
    n += 1;
  }
  const next = occurrenceAt(rec.startDate, rec.frequency, n);
  const ended = rec.endDate !== null && next > rec.endDate;
  return { dates, runCount: n, nextRunDate: ended ? null : next };
}
