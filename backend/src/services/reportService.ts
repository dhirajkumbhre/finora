import type { Transaction } from '../types';
import { toCsv } from '../utils/csv';
import { minorToDecimalString } from '../utils/money';
import { bucketTrend, groupByCategory, pickGranularity, summarize } from './calculations';
import type { AccountService } from './accountService';
import type { CategoryService } from './categoryService';
import type { Store } from './store';

const REPORT_SCAN_CAP = 10000;

export class ReportService {
  constructor(
    private store: Store,
    private categories: CategoryService,
    private accounts: AccountService,
  ) {}

  private async inRange(uid: string, from: string, to: string) {
    const rows = await this.store.list<Transaction>(uid, 'transactions', {
      where: [
        ['date', '>=', from],
        ['date', '<=', to],
      ],
      orderBy: ['date', 'asc'],
      limit: REPORT_SCAN_CAP,
    });
    return { rows, truncated: rows.length >= REPORT_SCAN_CAP };
  }

  /** Everything the dashboard and reports page need for one range, from a single query. */
  async overview(uid: string, from: string, to: string) {
    const { rows, truncated } = await this.inRange(uid, from, to);
    const granularity = pickGranularity(from, to);
    return {
      range: { from, to },
      granularity,
      truncated,
      transactionCount: rows.length,
      totals: summarize(rows),
      expenseByCategory: groupByCategory(rows, 'expense'),
      incomeByCategory: groupByCategory(rows, 'income'),
      trend: bucketTrend(rows, granularity),
    };
  }

  /** 12 monthly rows for a calendar year (income, expense, savings, savings rate). */
  async monthly(uid: string, year: number) {
    const { rows, truncated } = await this.inRange(uid, `${year}-01-01`, `${year}-12-31`);
    const byMonth = new Map(bucketTrend(rows, 'month').map((p) => [p.period, p]));
    const months = Array.from({ length: 12 }, (_, i) => {
      const period = `${year}-${String(i + 1).padStart(2, '0')}`;
      const p = byMonth.get(period) ?? { period, incomeMinor: 0, expenseMinor: 0, savingsMinor: 0 };
      const savingsRatePct =
        p.incomeMinor > 0 ? Math.round((p.savingsMinor * 10000) / p.incomeMinor) / 100 : 0;
      return { ...p, savingsRatePct };
    });
    return { year, truncated, months, totals: summarize(rows) };
  }

  async categoryReport(uid: string, from: string, to: string, type: 'income' | 'expense') {
    const { rows, truncated } = await this.inRange(uid, from, to);
    return { range: { from, to }, type, truncated, categories: groupByCategory(rows, type) };
  }

  /** CSV of the authenticated user's transactions only (store access is uid-scoped). */
  async exportCsv(uid: string, from: string, to: string) {
    const [{ rows }, cats, accs] = await Promise.all([
      this.inRange(uid, from, to),
      this.categories.list(uid),
      this.accounts.list(uid),
    ]);
    const catName = new Map(cats.map((c) => [c.id, c.name]));
    const accName = new Map(accs.items.map((a) => [a.id, a.name]));
    return toCsv([
      ['Date', 'Title', 'Type', 'Category', 'Account', 'Amount', 'Payment method', 'Description', 'Notes'],
      ...rows.map((t) => [
        t.date,
        t.title,
        t.type,
        catName.get(t.categoryId) ?? 'Unknown',
        accName.get(t.accountId) ?? 'Unknown',
        minorToDecimalString(t.type === 'expense' ? -t.amountMinor : t.amountMinor),
        t.paymentMethod,
        t.description,
        t.notes,
      ]),
    ]);
  }
}
