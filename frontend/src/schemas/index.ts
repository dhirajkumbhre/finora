import { z } from 'zod';
import { parseMoneyToMinor } from '@/utils/money';

/** A money text field: required, valid, at most 2 decimals, > 0 (or >= 0 when allowZero). */
export const moneyField = (opts: { allowZero?: boolean; label?: string } = {}) =>
  z
    .string()
    .trim()
    .min(1, `${opts.label ?? 'Amount'} is required`)
    .refine((v) => parseMoneyToMinor(v) !== null, 'Enter a valid amount (up to 2 decimals)')
    .refine((v) => {
      const n = parseMoneyToMinor(v);
      return n === null || (opts.allowZero ? n >= 0 : n > 0);
    }, `${opts.label ?? 'Amount'} must be greater than zero`);

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date');
const paymentMethods = ['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other'] as const;

export const transactionSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Max 100 characters'),
  amount: moneyField(),
  type: z.enum(['income', 'expense']),
  categoryId: z.string().min(1, 'Choose a category'),
  accountId: z.string().min(1, 'Choose an account'),
  date,
  paymentMethod: z.enum(paymentMethods),
  description: z.string().max(500, 'Max 500 characters'),
  notes: z.string().max(1000, 'Max 1000 characters'),
});
export type TransactionFormValues = z.infer<typeof transactionSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  type: z.enum(['income', 'expense']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Pick a colour'),
});

export const accountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  type: z.enum(['cash', 'bank', 'savings', 'credit_card', 'other']),
  openingBalance: z.string().trim().refine((v) => v === '' || parseMoneyToMinor(v.replace(/^-/, '')) !== null, 'Enter a valid amount'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
});

export const budgetSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Pick a month'),
  categoryId: z.string(), // '' = overall budget
  amount: moneyField({ label: 'Budget' }),
});

export const goalSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: z.string().max(500),
  target: moneyField({ label: 'Target' }),
  saved: z.string().trim().refine((v) => v === '' || parseMoneyToMinor(v) !== null, 'Enter a valid amount'),
  targetDate: z.string(), // '' or YYYY-MM-DD
});

export const contributionSchema = z.object({ amount: moneyField(), note: z.string().max(200) });

export const recurringSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(100),
    amount: moneyField(),
    type: z.enum(['income', 'expense']),
    categoryId: z.string().min(1, 'Choose a category'),
    accountId: z.string().min(1, 'Choose an account'),
    paymentMethod: z.enum(paymentMethods),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    startDate: date,
    endDate: z.string(),
    description: z.string().max(500),
  })
  .refine((r) => !r.endDate || r.endDate >= r.startDate, { message: 'End date must be after the start date', path: ['endDate'] });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Your name is required').max(60),
    email: z.string().trim().email('Enter a valid email'),
    password: z.string().min(8, 'Use at least 8 characters').max(128),
    confirm: z.string(),
    agree: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms' }) }),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });
export const forgotSchema = z.object({ email: z.string().trim().email('Enter a valid email') });

export const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(60),
  photoURL: z.string().trim().max(500).refine((u) => u === '' || /^https:\/\/\S+$/.test(u), 'Must be an https:// link'),
});
