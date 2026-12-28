import type { RecurringTransaction, Transaction, UserSettings } from '../types';
import type { RecurringInput } from '../validators';
import { badRequest, notFound } from '../utils/errors';
import { daysBetween, monthOf, todayInTimeZone } from '../utils/dates';
import { formatMinor } from '../utils/money';
import { dueOccurrences, occurrenceAt } from './calculations';
import type { AccountService } from './accountService';
import type { BudgetService } from './budgetService';
import type { CategoryService } from './categoryService';
import { DEFAULT_SETTINGS } from './defaults';
import type { NotificationService } from './notificationService';
import { AlreadyExistsError, type Store } from './store';

const REMINDER_DAYS = 3;

export class RecurringService {
  constructor(
    private store: Store,
    private categories: CategoryService,
    private accounts: AccountService,
    private budgets: BudgetService,
    private notifications: NotificationService,
    private now: () => Date,
  ) {}

  list(uid: string) {
    return this.store.list<RecurringTransaction>(uid, 'recurringTransactions', {
      orderBy: ['createdAt', 'desc'],
    });
  }

  private async assertRefs(uid: string, input: RecurringInput) {
    const [account, category] = await Promise.all([
      this.accounts.get(uid, input.accountId),
      this.categories.resolve(uid, input.categoryId),
    ]);
    if (!account) throw badRequest('Account does not exist');
    if (!category) throw badRequest('Category does not exist');
    if (category.type !== input.type) throw badRequest(`Category "${category.name}" is a ${category.type} category`);
  }

  async create(uid: string, input: RecurringInput) {
    await this.assertRefs(uid, input);
    const ts = this.now().toISOString();
    const doc: RecurringTransaction = {
      userId: uid,
      ...input,
      runCount: 0,
      nextRunDate: input.startDate,
      lastRunDate: null,
      createdAt: ts,
      updatedAt: ts,
    };
    const id = await this.store.create(uid, 'recurringTransactions', null, doc as unknown as Record<string, unknown>);
    return { ...doc, id };
  }

  async update(uid: string, id: string, input: RecurringInput) {
    const cur = await this.store.get<RecurringTransaction>(uid, 'recurringTransactions', id);
    if (!cur) throw notFound('Recurring transaction not found');
    await this.assertRefs(uid, input);
    // Changing the schedule after occurrences were generated would break the
    // "n-th occurrence from the start date" arithmetic, so those fields are locked then.
    if (cur.runCount > 0 && (input.startDate !== cur.startDate || input.frequency !== cur.frequency)) {
      throw badRequest('Start date and frequency cannot change after transactions were generated. Create a new schedule instead.');
    }
    const nextRunDate = occurrenceAt(input.startDate, input.frequency, cur.runCount);
    const ended = input.endDate !== null && nextRunDate > input.endDate;
    const status = ended ? 'ended' : cur.status === 'ended' ? 'active' : input.status;
    const patch = {
      ...input,
      status,
      nextRunDate: ended ? null : nextRunDate,
      updatedAt: this.now().toISOString(),
    };
    await this.store.update(uid, 'recurringTransactions', id, patch);
    return { ...cur, ...patch };
  }

  async setStatus(uid: string, id: string, status: 'active' | 'paused') {
    const cur = await this.store.get<RecurringTransaction>(uid, 'recurringTransactions', id);
    if (!cur) throw notFound('Recurring transaction not found');
    if (cur.status === 'ended') throw badRequest('This schedule has ended');
    const patch = { status, updatedAt: this.now().toISOString() };
    await this.store.update(uid, 'recurringTransactions', id, patch);
    return { ...cur, ...patch };
  }

  async remove(uid: string, id: string) {
    const cur = await this.store.get(uid, 'recurringTransactions', id);
    if (!cur) throw notFound('Recurring transaction not found');
    await this.store.remove(uid, 'recurringTransactions', id); // generated transactions are kept
  }

  /**
   * Generates every due transaction for one user and raises "upcoming payment" reminders.
   *
   * Duplicate protection: each generated transaction has the deterministic id
   * "rec_<recurringId>_<date>" and is written with create(), which fails if the id exists.
   * So running this twice, concurrently, from the login hook AND the cron endpoint, or after a
   * crash half-way, can never produce a duplicate.
   * Paused schedules do not generate; when resumed they catch up on missed dates.
   */
  async processDue(uid: string) {
    const settings = await this.store.get<UserSettings>(uid, 'settings', 'preferences');
    const tz = settings?.timeZone ?? DEFAULT_SETTINGS.timeZone;
    const currency = settings?.defaultCurrency ?? DEFAULT_SETTINGS.defaultCurrency;
    const today = todayInTimeZone(tz, this.now());
    const recs = await this.store.list<RecurringTransaction>(uid, 'recurringTransactions', {
      where: [['status', '==', 'active']],
    });

    let created = 0;
    const touchedMonths = new Set<string>();
    for (const rec of recs) {
      const due = dueOccurrences(rec, today);
      for (const date of due.dates) {
        const ts = this.now().toISOString();
        const tx: Transaction = {
          userId: uid,
          title: rec.title,
          amountMinor: rec.amountMinor,
          type: rec.type,
          categoryId: rec.categoryId,
          accountId: rec.accountId,
          date,
          paymentMethod: rec.paymentMethod,
          description: rec.description,
          notes: 'Generated from a recurring schedule',
          recurringId: rec.id,
          createdAt: ts,
          updatedAt: ts,
        };
        try {
          await this.store.create(uid, 'transactions', `rec_${rec.id}_${date}`, tx as unknown as Record<string, unknown>);
          created += 1;
          if (rec.type === 'expense') touchedMonths.add(monthOf(date));
        } catch (err) {
          if (!(err instanceof AlreadyExistsError)) throw err; // already generated earlier: skip
        }
      }
      if (due.dates.length) {
        await this.store.update(uid, 'recurringTransactions', rec.id, {
          runCount: due.runCount,
          nextRunDate: due.nextRunDate,
          lastRunDate: due.dates[due.dates.length - 1],
          status: due.nextRunDate === null ? 'ended' : 'active',
          updatedAt: this.now().toISOString(),
        });
      }
      // Reminder for payments (expenses) that fall due in the next few days.
      if (rec.type === 'expense' && due.nextRunDate) {
        const days = daysBetween(today, due.nextRunDate);
        if (days >= 0 && days <= REMINDER_DAYS) {
          await this.notifications.push(uid, `recurring-upcoming_${rec.id}_${due.nextRunDate}`, {
            type: 'recurring-upcoming',
            title: `Upcoming: ${rec.title}`,
            message: `${formatMinor(rec.amountMinor, currency)} is due on ${due.nextRunDate}.`,
            meta: { recurringId: rec.id, dueDate: due.nextRunDate },
          });
        }
      }
    }
    for (const m of touchedMonths) await this.budgets.evaluate(uid, m);
    return { created };
  }

  /** Used by the optional cron endpoint: processes every user. Errors for one user do not stop the rest. */
  async processAllUsers() {
    const uids = await this.store.listUserIds();
    let created = 0;
    let failed = 0;
    for (const uid of uids) {
      try {
        created += (await this.processDue(uid)).created;
      } catch {
        failed += 1;
      }
    }
    return { users: uids.length, created, failed };
  }
}
