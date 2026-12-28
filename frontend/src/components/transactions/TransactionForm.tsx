import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { SelectField, TextAreaField, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { useAccounts, useAppMutation, useCategories } from '@/hooks/useData';
import { Api } from '@/services/endpoints';
import { transactionSchema, type TransactionFormValues } from '@/schemas';
import type { Transaction, TxType } from '@/types';
import { toISODate } from '@/utils/date';
import { minorToInput, parseMoneyToMinor } from '@/utils/money';
import { cn } from '@/lib/utils';

export const PAYMENT_METHODS = [
  ['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['bank_transfer', 'Bank transfer'], ['cheque', 'Cheque'], ['other', 'Other'],
] as const;

/** Converts validated form values into the API payload. Amounts become integer paise. */
export function toPayload(v: TransactionFormValues) {
  return {
    title: v.title.trim(),
    amountMinor: parseMoneyToMinor(v.amount) as number,
    type: v.type,
    categoryId: v.categoryId,
    accountId: v.accountId,
    date: v.date,
    paymentMethod: v.paymentMethod,
    description: v.description.trim(),
    notes: v.notes.trim(),
  };
}

export function TransactionForm({ initial, defaultType = 'expense', onDone, onCancel }: {
  initial?: Transaction; defaultType?: TxType; onDone: () => void; onCancel?: () => void;
}) {
  const accounts = useAccounts();
  const categories = useCategories();

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: initial
      ? {
          title: initial.title, amount: minorToInput(initial.amountMinor), type: initial.type, categoryId: initial.categoryId,
          accountId: initial.accountId, date: initial.date, paymentMethod: initial.paymentMethod,
          description: initial.description, notes: initial.notes,
        }
      : { title: '', amount: '', type: defaultType, categoryId: '', accountId: '', date: toISODate(new Date()), paymentMethod: 'upi', description: '', notes: '' },
  });

  const type = watch('type');
  const categoryId = watch('categoryId');
  const accountId = watch('accountId');
  const cats = (categories.data ?? []).filter((c) => c.type === type);

  // Pre-select the user's first account, and drop a category that belongs to the other type.
  useEffect(() => {
    if (!accountId && accounts.data?.items.length) setValue('accountId', accounts.data.items[0].id);
  }, [accountId, accounts.data, setValue]);
  useEffect(() => {
    if (categoryId && categories.data && !cats.some((c) => c.id === categoryId)) setValue('categoryId', '');
  }, [type, categoryId, categories.data, cats, setValue]);

  const save = useAppMutation(
    (v: TransactionFormValues) => (initial ? Api.updateTransaction(initial.id, toPayload(v)) : Api.createTransaction(toPayload(v))),
    initial ? 'Transaction updated' : 'Transaction added',
    onDone,
  );

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-4">
      <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setValue('type', t, { shouldValidate: true })}
            className={cn('rounded-lg py-2 text-sm font-semibold capitalize transition-colors',
              type === t ? (t === 'income' ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground shadow-card') : 'text-muted-foreground')}
          >
            {t}
          </button>
        ))}
      </div>

      <TextField id="tx-title" label="Title" placeholder="e.g. Lunch at office" error={errors.title?.message} {...register('title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="tx-amount" label="Amount" inputMode="decimal" placeholder="0.00" error={errors.amount?.message} {...register('amount')} />
        <TextField id="tx-date" label="Date" type="date" error={errors.date?.message} {...register('date')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="tx-category" label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
          <option value="">Select category</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <SelectField id="tx-account" label="Account" error={errors.accountId?.message} {...register('accountId')}>
          <option value="">Select account</option>
          {accounts.data?.items.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </SelectField>
      </div>
      <SelectField id="tx-method" label="Payment method" {...register('paymentMethod')}>
        {PAYMENT_METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </SelectField>
      <TextField id="tx-desc" label="Description (optional)" error={errors.description?.message} {...register('description')} />
      <TextAreaField id="tx-notes" label="Notes (optional)" rows={3} error={errors.notes?.message} {...register('notes')} />

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && <Button variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : initial ? 'Save changes' : `Add ${type}`}</Button>
      </div>
    </form>
  );
}
