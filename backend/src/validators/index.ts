import { z } from 'zod';
import { isValidDate, isValidTimeZone, MONTH_RE } from '../utils/dates';

/* ------------------------------------------------------------------ primitives */

/** Trims, strips control characters (keeps \n and \t) and enforces a max length. */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
export const safeText = (max: number, min = 0) =>
  z
    .string()
    .transform((s) => s.replace(CONTROL_CHARS, '').trim())
    .pipe(z.string().min(min).max(max));

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'Invalid id');
export const idParams = z.object({ id: idSchema });

export const dateSchema = z.string().refine(isValidDate, 'Must be a valid date (YYYY-MM-DD)');
export const monthSchema = z.string().regex(MONTH_RE, 'Must be a month (YYYY-MM)');

/** Positive integer amount in minor units (paise). Rejects floats, zero and negatives. */
export const amountMinorSchema = z
  .number()
  .int('Amount must be a whole number of paise')
  .positive('Amount must be greater than zero')
  .max(1_000_000_000_000, 'Amount is too large');

export const signedMinorSchema = z
  .number()
  .int('Amount must be a whole number of paise')
  .min(-1_000_000_000_000)
  .max(1_000_000_000_000);

export const txTypeSchema = z.enum(['income', 'expense']);
export const paymentMethodSchema = z.enum(['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other']);
export const currencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a hex colour like #10B981');

/* ------------------------------------------------------------------ transactions */

export const transactionInput = z.object({
  title: safeText(100, 1),
  amountMinor: amountMinorSchema,
  type: txTypeSchema,
  categoryId: idSchema,
  accountId: idSchema,
  date: dateSchema,
  paymentMethod: paymentMethodSchema.default('other'),
  description: safeText(500).default(''),
  notes: safeText(1000).default(''),
});
export type TransactionInput = z.infer<typeof transactionInput>;

export const transactionListQuery = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    type: txTypeSchema.optional(),
    categoryId: idSchema.optional(),
    accountId: idSchema.optional(),
    search: safeText(100).optional(),
    sortBy: z.enum(['date', 'amount', 'title']).default('date'),
    sortDir: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '"from" must not be after "to"',
    path: ['from'],
  });
export type TransactionListQuery = z.infer<typeof transactionListQuery>;

/* ------------------------------------------------------------------ categories */

export const categoryCreateInput = z.object({
  name: safeText(40, 1),
  type: txTypeSchema,
  color: colorSchema.default('#64748B'),
});
export const categoryUpdateInput = z.object({
  name: safeText(40, 1),
  color: colorSchema,
});

/* ------------------------------------------------------------------ accounts */

export const accountInput = z.object({
  name: safeText(60, 1),
  type: z.enum(['cash', 'bank', 'savings', 'credit_card', 'other']),
  openingBalanceMinor: signedMinorSchema.default(0),
  currency: currencySchema.default('INR'),
});

/* ------------------------------------------------------------------ budgets */

export const budgetInput = z.object({
  month: monthSchema,
  categoryId: idSchema.nullable().default(null),
  amountMinor: amountMinorSchema,
});
export const budgetListQuery = z.object({ month: monthSchema });

/* ------------------------------------------------------------------ goals */

export const goalCreateInput = z.object({
  name: safeText(80, 1),
  description: safeText(500).default(''),
  targetAmountMinor: amountMinorSchema,
  currentAmountMinor: z.number().int().min(0).max(1_000_000_000_000).default(0),
  targetDate: dateSchema.nullable().default(null),
});
export const goalUpdateInput = z.object({
  name: safeText(80, 1),
  description: safeText(500).default(''),
  targetAmountMinor: amountMinorSchema,
  targetDate: dateSchema.nullable().default(null),
  status: z.enum(['active', 'paused']).default('active'),
});
export const contributionInput = z.object({
  amountMinor: amountMinorSchema,
  date: dateSchema.optional(),
  note: safeText(200).default(''),
});

/* ------------------------------------------------------------------ recurring */

export const recurringInput = z
  .object({
    title: safeText(100, 1),
    amountMinor: amountMinorSchema,
    type: txTypeSchema,
    categoryId: idSchema,
    accountId: idSchema,
    paymentMethod: paymentMethodSchema.default('other'),
    description: safeText(500).default(''),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    startDate: dateSchema,
    endDate: dateSchema.nullable().default(null),
    status: z.enum(['active', 'paused']).default('active'),
  })
  .refine((r) => !r.endDate || r.endDate >= r.startDate, {
    message: 'End date must not be before the start date',
    path: ['endDate'],
  });
export type RecurringInput = z.infer<typeof recurringInput>;

/* ------------------------------------------------------------------ reports */

export const rangeQuery = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((q) => q.from <= q.to, { message: '"from" must not be after "to"', path: ['from'] })
  .refine(
    (q) => {
      const ms = Date.parse(q.to) - Date.parse(q.from);
      return ms <= 366 * 86_400_000 * 5; // at most ~5 years per request
    },
    { message: 'Date range is too large (max 5 years)', path: ['to'] },
  );
export type RangeQuery = z.infer<typeof rangeQuery>;

export const monthlyReportQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});
export const categoryReportQuery = z
  .object({ from: dateSchema, to: dateSchema, type: txTypeSchema.default('expense') })
  .refine((q) => q.from <= q.to, { message: '"from" must not be after "to"', path: ['from'] });

/* ------------------------------------------------------------------ profile & settings */

export const profileInput = z.object({
  displayName: safeText(60, 1),
  photoURL: z
    .string()
    .trim()
    .max(500)
    .refine((u) => u === '' || /^https:\/\/[^\s]+$/.test(u), 'Photo must be an https URL')
    .default(''),
  onboarded: z.boolean().optional(),
});

export const settingsInput = z.object({
  defaultCurrency: currencySchema,
  timeZone: z.string().max(64).refine(isValidTimeZone, 'Unknown time zone'),
  dateFormat: z.enum(['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd']),
  theme: z.enum(['light', 'dark', 'system']),
  notifications: z.object({
    budgetAlerts: z.boolean(),
    goalMilestones: z.boolean(),
    recurringReminders: z.boolean(),
  }),
});
