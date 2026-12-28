import type { Budget, Transaction, UserSettings } from '../types';
import { conflict, notFound, badRequest } from '../utils/errors';
import { monthRange } from '../utils/dates';
import { formatMinor } from '../utils/money';
import { budgetStatus } from './calculations';
import type { CategoryService } from './categoryService';
import { DEFAULT_SETTINGS } from './defaults';
import type { NotificationService } from './notificationService';
import type { Store } from './store';

interface BudgetInput {
  month: string;
  categoryId: string | null;
  amountMinor: number;
}

export class BudgetService {
  constructor(
    private store: Store,
    private categories: CategoryService,
    private notifications: NotificationService,
    private now: () => Date,
  ) {}

  /** All expense transactions of a month: ONE query reused for every budget of that month. */
  private monthExpenses(uid: string, month: string) {
    const { from, to } = monthRange(month);
    return this.store.list<Transaction>(uid, 'transactions', {
      where: [
        ['date', '>=', from],
        ['date', '<=', to],
        ['type', '==', 'expense'],
      ],
    });
  }

  private spentFor(budget: Pick<Budget, 'categoryId'>, expenses: Transaction[]) {
    let total = 0;
    for (const t of expenses) {
      if (budget.categoryId === null || t.categoryId === budget.categoryId) total += t.amountMinor;
    }
    return total;
  }

  async list(uid: string, month: string) {
    const [budgets, expenses] = await Promise.all([
      this.store.list<Budget>(uid, 'budgets', { where: [['month', '==', month]] }),
      this.monthExpenses(uid, month),
    ]);
    const items = budgets.map((b) => ({
      ...b,
      ...budgetStatus(this.spentFor(b, expenses), b.amountMinor),
    }));
    const overall = items.find((b) => b.categoryId === null) ?? null;
    return { items, overall };
  }

  private async validate(uid: string, input: BudgetInput, exceptId?: string) {
    if (input.categoryId) {
      const cat = await this.categories.resolve(uid, input.categoryId);
      if (!cat) throw badRequest('Category does not exist');
      if (cat.type !== 'expense') throw badRequest('Budgets can only be set for expense categories');
    }
    const sameMonth = await this.store.list<Budget>(uid, 'budgets', { where: [['month', '==', input.month]] });
    if (sameMonth.some((b) => b.id !== exceptId && b.categoryId === input.categoryId)) {
      throw conflict('A budget for this month and category already exists');
    }
  }

  async create(uid: string, input: BudgetInput) {
    await this.validate(uid, input);
    const ts = this.now().toISOString();
    const doc = { userId: uid, ...input, createdAt: ts, updatedAt: ts };
    const id = await this.store.create(uid, 'budgets', null, doc);
    await this.evaluate(uid, input.month);
    return { ...doc, id };
  }

  async update(uid: string, id: string, input: BudgetInput) {
    const cur = await this.store.get<Budget>(uid, 'budgets', id);
    if (!cur) throw notFound('Budget not found');
    await this.validate(uid, input, id);
    const patch = { ...input, updatedAt: this.now().toISOString() };
    await this.store.update(uid, 'budgets', id, patch);
    await this.evaluate(uid, input.month);
    return { ...cur, ...patch };
  }

  async remove(uid: string, id: string) {
    const cur = await this.store.get<Budget>(uid, 'budgets', id);
    if (!cur) throw notFound('Budget not found');
    await this.store.remove(uid, 'budgets', id);
  }

  /**
   * Re-checks every budget of `month` and raises at most ONE notification per budget and level
   * (ids "budget-warning_<id>" / "budget-exceeded_<id>"). Called after any transaction change.
   */
  async evaluate(uid: string, month: string) {
    const budgets = await this.store.list<Budget>(uid, 'budgets', { where: [['month', '==', month]] });
    if (!budgets.length) return;
    const expenses = await this.monthExpenses(uid, month);
    const settings = await this.store.get<UserSettings>(uid, 'settings', 'preferences');
    const currency = settings?.defaultCurrency ?? DEFAULT_SETTINGS.defaultCurrency;
    for (const b of budgets) {
      const s = budgetStatus(this.spentFor(b, expenses), b.amountMinor);
      if (s.level === 'ok') continue;
      const cat = b.categoryId ? await this.categories.resolve(uid, b.categoryId) : null;
      const label = cat ? `${cat.name} budget` : 'Overall budget';
      const meta = { budgetId: b.id, month, pct: Math.round(s.pct) };
      if (s.level === 'exceeded') {
        await this.notifications.push(uid, `budget-exceeded_${b.id}`, {
          type: 'budget-exceeded',
          title: `${label} exceeded`,
          message: `You have spent ${formatMinor(s.spentMinor, currency)} of ${formatMinor(b.amountMinor, currency)} for ${month}.`,
          meta,
        });
      } else {
        await this.notifications.push(uid, `budget-warning_${b.id}`, {
          type: 'budget-warning',
          title: `${label} at ${Math.round(s.pct)}%`,
          message: `You have used ${Math.round(s.pct)}% of your ${month} budget (${formatMinor(s.remainingMinor, currency)} left).`,
          meta,
        });
      }
    }
  }
}
