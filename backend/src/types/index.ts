export type TxType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque' | 'other';
export type AccountType = 'cash' | 'bank' | 'savings' | 'credit_card' | 'other';
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type RecurringStatus = 'active' | 'paused' | 'ended';
export type GoalStatus = 'active' | 'paused' | 'completed';
export type NotificationType =
  | 'budget-warning'
  | 'budget-exceeded'
  | 'goal-milestone'
  | 'recurring-upcoming';

export interface AuthUser {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}

/** Every stored document carries its Firestore id when read back. */
export type WithId<T> = T & { id: string };

export interface Transaction {
  userId: string;
  title: string;
  amountMinor: number;
  type: TxType;
  categoryId: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description: string;
  notes: string;
  recurringId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  userId?: string;
  name: string;
  type: TxType;
  color: string;
  isSystem: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Account {
  userId: string;
  name: string;
  type: AccountType;
  openingBalanceMinor: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  userId: string;
  month: string; // YYYY-MM
  categoryId: string | null; // null = overall monthly budget
  amountMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface GoalContribution {
  id: string;
  amountMinor: number;
  date: string;
  note: string;
}

export interface Goal {
  userId: string;
  name: string;
  description: string;
  targetAmountMinor: number;
  currentAmountMinor: number;
  targetDate: string | null;
  status: GoalStatus;
  contributions: GoalContribution[];
  createdAt: string;
  updatedAt: string;
}

export interface RecurringTransaction {
  userId: string;
  title: string;
  amountMinor: number;
  type: TxType;
  categoryId: string;
  accountId: string;
  paymentMethod: PaymentMethod;
  description: string;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
  status: RecurringStatus;
  /** Number of occurrences already generated. Next date = occurrenceAt(startDate, frequency, runCount). */
  runCount: number;
  nextRunDate: string | null;
  lastRunDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  meta: Record<string, string | number>;
  createdAt: string;
}

export interface UserSettings {
  defaultCurrency: string;
  timeZone: string;
  dateFormat: 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
  theme: 'light' | 'dark' | 'system';
  notifications: {
    budgetAlerts: boolean;
    goalMilestones: boolean;
    recurringReminders: boolean;
  };
}

export interface UserProfile {
  email: string;
  displayName: string;
  photoURL: string;
  onboarded: boolean;
  createdAt: string;
  updatedAt: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      /** Values parsed by the validate() middleware. */
      valid: { body?: unknown; query?: unknown; params?: unknown };
    }
  }
}
