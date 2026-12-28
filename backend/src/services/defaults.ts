import type { Category, TxType, UserSettings } from '../types';

/**
 * System categories live in code, not in Firestore. They are therefore identical for every
 * user, cannot be modified or deleted through the API, and cost zero reads.
 * Ids start with "sys_" which user-created categories can never use (Firestore auto-ids).
 */
const make = (id: string, name: string, type: TxType, color: string): Category & { id: string } => ({
  id,
  name,
  type,
  color,
  isSystem: true,
});

export const SYSTEM_CATEGORIES: (Category & { id: string })[] = [
  make('sys_exp_food', 'Food', 'expense', '#F59E0B'),
  make('sys_exp_shopping', 'Shopping', 'expense', '#EC4899'),
  make('sys_exp_transport', 'Transport', 'expense', '#3B82F6'),
  make('sys_exp_housing', 'Housing', 'expense', '#8B5CF6'),
  make('sys_exp_utilities', 'Utilities', 'expense', '#06B6D4'),
  make('sys_exp_healthcare', 'Healthcare', 'expense', '#EF4444'),
  make('sys_exp_education', 'Education', 'expense', '#6366F1'),
  make('sys_exp_entertainment', 'Entertainment', 'expense', '#F97316'),
  make('sys_exp_travel', 'Travel', 'expense', '#14B8A6'),
  make('sys_exp_personal_care', 'Personal Care', 'expense', '#D946EF'),
  make('sys_exp_subscriptions', 'Subscriptions', 'expense', '#84CC16'),
  make('sys_exp_other', 'Other', 'expense', '#64748B'),
  make('sys_inc_salary', 'Salary', 'income', '#10B981'),
  make('sys_inc_freelancing', 'Freelancing', 'income', '#0EA5E9'),
  make('sys_inc_business', 'Business', 'income', '#6366F1'),
  make('sys_inc_investments', 'Investments', 'income', '#22C55E'),
  make('sys_inc_gifts', 'Gifts', 'income', '#F472B6'),
  make('sys_inc_other', 'Other', 'income', '#64748B'),
];

export const isSystemCategoryId = (id: string) => id.startsWith('sys_');

export const DEFAULT_SETTINGS: UserSettings = {
  defaultCurrency: 'INR',
  timeZone: 'Asia/Kolkata',
  dateFormat: 'dd/MM/yyyy',
  theme: 'system',
  notifications: { budgetAlerts: true, goalMilestones: true, recurringReminders: true },
};

/** Id of the account created automatically for a new user so the first transaction is one click away. */
export const DEFAULT_ACCOUNT_ID = 'acc_cash';
