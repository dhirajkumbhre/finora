export type TxType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque' | 'other';
export type AccountType = 'cash' | 'bank' | 'savings' | 'credit_card' | 'other';
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Transaction {
  id: string;
  userId: string;
  title: string;
  amountMinor: number;
  type: TxType;
  categoryId: string;
  accountId: string;
  date: string;
  paymentMethod: PaymentMethod;
  description: string;
  notes: string;
  recurringId: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface Totals { incomeMinor: number; expenseMinor: number; savingsMinor: number; savingsRatePct: number }
export interface TransactionListMeta { total: number; page: number; pageSize: number; totalPages: number; truncated: boolean; totals: Totals }

export interface Category { id: string; name: string; type: TxType; color: string; isSystem: boolean }
export interface Account {
  id: string; name: string; type: AccountType; openingBalanceMinor: number; currentBalanceMinor: number;
  currency: string; createdAt: string;
}
export interface Budget {
  id: string; month: string; categoryId: string | null; amountMinor: number;
  spentMinor: number; remainingMinor: number; pct: number; level: 'ok' | 'warning' | 'exceeded';
}
export interface GoalContribution { id: string; amountMinor: number; date: string; note: string }
export interface Goal {
  id: string; name: string; description: string; targetAmountMinor: number; currentAmountMinor: number;
  targetDate: string | null; status: 'active' | 'paused' | 'completed'; progressPct: number;
  contributions: GoalContribution[]; createdAt: string;
}
export interface RecurringTransaction {
  id: string; title: string; amountMinor: number; type: TxType; categoryId: string; accountId: string;
  paymentMethod: PaymentMethod; description: string; frequency: Frequency; startDate: string;
  endDate: string | null; status: 'active' | 'paused' | 'ended'; runCount: number;
  nextRunDate: string | null; lastRunDate: string | null;
}
export interface AppNotification {
  id: string; type: 'budget-warning' | 'budget-exceeded' | 'goal-milestone' | 'recurring-upcoming';
  title: string; message: string; read: boolean; createdAt: string;
}
export interface CategoryTotal { categoryId: string; totalMinor: number; count: number; sharePct: number }
export interface TrendPoint { period: string; incomeMinor: number; expenseMinor: number; savingsMinor: number }
export interface Overview {
  range: { from: string; to: string }; granularity: 'day' | 'month'; truncated: boolean; transactionCount: number;
  totals: Totals; expenseByCategory: CategoryTotal[]; incomeByCategory: CategoryTotal[]; trend: TrendPoint[];
}
export interface MonthlyReport {
  year: number; truncated: boolean; totals: Totals;
  months: (TrendPoint & { savingsRatePct: number })[];
}
export interface UserSettings {
  defaultCurrency: 'INR' | 'USD' | 'EUR' | 'GBP';
  timeZone: string;
  dateFormat: 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
  theme: 'light' | 'dark' | 'system';
  notifications: { budgetAlerts: boolean; goalMilestones: boolean; recurringReminders: boolean };
}
export interface UserProfile { email: string; displayName: string; photoURL: string; onboarded: boolean; createdAt: string }
export interface Me { uid: string; profile: UserProfile; settings: UserSettings }
export interface Paged<T, M> { data: T; meta: M }
