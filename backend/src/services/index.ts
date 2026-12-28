import { AccountService } from './accountService';
import { BudgetService } from './budgetService';
import { CategoryService } from './categoryService';
import { GoalService } from './goalService';
import { NotificationService } from './notificationService';
import { RecurringService } from './recurringService';
import { ReportService } from './reportService';
import type { Store } from './store';
import { TransactionService } from './transactionService';
import { UserService } from './userService';

export interface Services {
  users: UserService;
  categories: CategoryService;
  accounts: AccountService;
  transactions: TransactionService;
  budgets: BudgetService;
  goals: GoalService;
  recurring: RecurringService;
  notifications: NotificationService;
  reports: ReportService;
}

/** Wires the service graph. `now` is injectable so tests can control the clock. */
export function createServices(store: Store, now: () => Date = () => new Date()): Services {
  const users = new UserService(store, now);
  const notifications = new NotificationService(store, now);
  const categories = new CategoryService(store, now);
  const accounts = new AccountService(store, now);
  const budgets = new BudgetService(store, categories, notifications, now);
  const transactions = new TransactionService(store, categories, accounts, budgets, now);
  const goals = new GoalService(store, notifications, now);
  const recurring = new RecurringService(store, categories, accounts, budgets, notifications, now);
  const reports = new ReportService(store, categories, accounts);
  return { users, categories, accounts, transactions, budgets, goals, recurring, notifications, reports };
}
