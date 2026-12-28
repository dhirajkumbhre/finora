import type { Transaction } from '../types';
import type { TransactionInput, TransactionListQuery } from '../validators';
import { badRequest, notFound } from '../utils/errors';
import { monthOf } from '../utils/dates';
import { summarize } from './calculations';
import type { AccountService } from './accountService';
import type { BudgetService } from './budgetService';
import type { CategoryService } from './categoryService';
import type { Store, StoreQuery } from './store';

/** Safety cap on documents scanned by one list request (see README "Known limitations"). */
export const MAX_SCAN = 5000;

export class TransactionService {
  constructor(
    private store: Store,
    private categories: CategoryService,
    private accounts: AccountService,
    private budgets: BudgetService,
    private now: () => Date,
  ) {}

  /** Server-side referential checks: the account and category must exist for THIS user. */
  private async assertRefs(uid: string, input: Pick<TransactionInput, 'accountId' | 'categoryId' | 'type'>) {
    const [account, category] = await Promise.all([
      this.accounts.get(uid, input.accountId),
      this.categories.resolve(uid, input.categoryId),
    ]);
    if (!account) throw badRequest('Account does not exist');
    if (!category) throw badRequest('Category does not exist');
    if (category.type !== input.type) {
      throw badRequest(`Category "${category.name}" is a ${category.type} category`);
    }
  }

  async list(uid: string, q: TransactionListQuery) {
    const where: NonNullable<StoreQuery['where']> = [];
    if (q.from) where.push(['date', '>=', q.from]);
    if (q.to) where.push(['date', '<=', q.to]);
    if (q.type) where.push(['type', '==', q.type]);
    if (q.categoryId) where.push(['categoryId', '==', q.categoryId]);
    if (q.accountId) where.push(['accountId', '==', q.accountId]);

    let rows = await this.store.list<Transaction>(uid, 'transactions', {
      where,
      orderBy: ['date', 'desc'],
      limit: MAX_SCAN,
    });
    const truncated = rows.length >= MAX_SCAN;

    // Firestore has no substring search, so text search runs on the already-filtered set.
    if (q.search) {
      const needle = q.search.toLowerCase();
      rows = rows.filter((t) =>
        [t.title, t.description, t.notes].some((f) => f.toLowerCase().includes(needle)),
      );
    }

    const dir = q.sortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      let c: number;
      if (q.sortBy === 'amount') c = a.amountMinor - b.amountMinor;
      else if (q.sortBy === 'title') c = a.title.localeCompare(b.title);
      else c = a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      return c * dir;
    });

    const total = rows.length;
    const start = (q.page - 1) * q.pageSize;
    return {
      items: rows.slice(start, start + q.pageSize),
      meta: {
        total,
        page: q.page,
        pageSize: q.pageSize,
        totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
        truncated,
        totals: summarize(rows), // totals of the whole filtered set, not just this page
      },
    };
  }

  async get(uid: string, id: string) {
    const t = await this.store.get<Transaction>(uid, 'transactions', id);
    if (!t) throw notFound('Transaction not found');
    return t;
  }

  async create(uid: string, input: TransactionInput) {
    await this.assertRefs(uid, input);
    const ts = this.now().toISOString();
    // userId is set from the verified token, never from the request body.
    const doc: Transaction = { ...input, userId: uid, recurringId: null, createdAt: ts, updatedAt: ts };
    const id = await this.store.create(uid, 'transactions', null, doc as unknown as Record<string, unknown>);
    if (doc.type === 'expense') await this.budgets.evaluate(uid, monthOf(doc.date));
    return { ...doc, id };
  }

  async update(uid: string, id: string, input: TransactionInput) {
    const cur = await this.get(uid, id);
    await this.assertRefs(uid, input);
    const patch = { ...input, updatedAt: this.now().toISOString() };
    await this.store.update(uid, 'transactions', id, patch);
    const months = new Set([monthOf(input.date), monthOf(cur.date)]);
    for (const m of months) await this.budgets.evaluate(uid, m);
    return { ...cur, ...patch };
  }

  async remove(uid: string, id: string) {
    await this.get(uid, id); // 404 when missing or owned by someone else
    await this.store.remove(uid, 'transactions', id);
  }
}
