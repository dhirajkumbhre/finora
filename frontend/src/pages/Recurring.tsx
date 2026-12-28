import { zodResolver } from '@hookform/resolvers/zod';
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog, EmptyState, ErrorState, ListSkeleton, PageHeader, SelectField, TextAreaField, TextField } from '@/components/common';
import { PAYMENT_METHODS } from '@/components/transactions/TransactionForm';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/misc';
import { useAccounts, useAppMutation, useCategories, useFormat, useRecurring } from '@/hooks/useData';
import { recurringSchema } from '@/schemas';
import { Api } from '@/services/endpoints';
import type { RecurringTransaction } from '@/types';
import { toISODate } from '@/utils/date';
import { minorToInput, parseMoneyToMinor } from '@/utils/money';

type Values = z.infer<typeof recurringSchema>;

function RecurringForm({ initial, onDone }: { initial?: RecurringTransaction; onDone: () => void }) {
  const cats = useCategories().data ?? [];
  const accounts = useAccounts().data?.items ?? [];
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(recurringSchema),
    defaultValues: initial
      ? { title: initial.title, amount: minorToInput(initial.amountMinor), type: initial.type, categoryId: initial.categoryId, accountId: initial.accountId, paymentMethod: initial.paymentMethod, frequency: initial.frequency, startDate: initial.startDate, endDate: initial.endDate ?? '', description: initial.description }
      : { title: '', amount: '', type: 'expense', categoryId: '', accountId: '', paymentMethod: 'upi', frequency: 'monthly', startDate: toISODate(new Date()), endDate: '', description: '' },
  });
  const type = watch('type');
  const categoryId = watch('categoryId');
  const accountId = watch('accountId');
  const filtered = cats.filter((c) => c.type === type);
  const locked = !!initial && initial.runCount > 0; // schedule fields are frozen once transactions were generated

  useEffect(() => { if (!accountId && accounts.length) setValue('accountId', accounts[0].id); }, [accountId, accounts, setValue]);
  useEffect(() => { if (categoryId && cats.length && !filtered.some((c) => c.id === categoryId)) setValue('categoryId', ''); }, [type, categoryId, cats.length, filtered, setValue]);

  const save = useAppMutation((v: Values) => {
    const body = { ...v, amountMinor: parseMoneyToMinor(v.amount), endDate: v.endDate || null, status: initial?.status === 'paused' ? 'paused' : 'active' };
    return initial ? Api.updateRecurring(initial.id, body) : Api.createRecurring(body);
  }, initial ? 'Schedule updated' : 'Schedule created', onDone);

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <TextField id="r-title" label="Title" placeholder="e.g. Rent, Netflix, Salary" error={errors.title?.message} {...register('title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="r-type" label="Type" {...register('type')}><option value="expense">Expense</option><option value="income">Income</option></SelectField>
        <TextField id="r-amount" label="Amount" inputMode="decimal" error={errors.amount?.message} {...register('amount')} />
        <SelectField id="r-cat" label="Category" error={errors.categoryId?.message} {...register('categoryId')}><option value="">Select category</option>{filtered.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
        <SelectField id="r-acc" label="Account" error={errors.accountId?.message} {...register('accountId')}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</SelectField>
        <SelectField id="r-freq" label="Repeats" disabled={locked} {...register('frequency')}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></SelectField>
        <SelectField id="r-method" label="Payment method" {...register('paymentMethod')}>{PAYMENT_METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
        <TextField id="r-start" type="date" label="First date" disabled={locked} error={errors.startDate?.message} {...register('startDate')} />
        <TextField id="r-end" type="date" label="End date (optional)" error={errors.endDate?.message} {...register('endDate')} />
      </div>
      {locked && <p className="text-xs text-muted-foreground">Start date and frequency are locked because transactions were already generated. Create a new schedule to change them.</p>}
      <TextAreaField id="r-desc" label="Description (optional)" rows={2} {...register('description')} />
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save schedule'}</Button></div>
    </form>
  );
}

export default function Recurring() {
  const rec = useRecurring();
  const { money, date } = useFormat();
  const cats = useCategories().data ?? [];
  const [editing, setEditing] = useState<RecurringTransaction | 'new' | null>(null);
  const [deleting, setDeleting] = useState<RecurringTransaction | null>(null);
  const toggle = useAppMutation((r: RecurringTransaction) => Api.setRecurringStatus(r.id, r.status === 'active' ? 'pause' : 'resume'));
  const remove = useAppMutation((r: RecurringTransaction) => Api.deleteRecurring(r.id), 'Schedule deleted', () => setDeleting(null));
  const processNow = useAppMutation(() => Api.processRecurring(), undefined);
  const freq = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

  return (
    <>
      <PageHeader title="Recurring transactions" description="Due transactions are created automatically when you open Finora (and by the server scheduler if enabled). Each date is only ever created once."
        actions={<><Button variant="outline" onClick={() => processNow.mutate(undefined, { onSuccess: (r) => import('sonner').then(({ toast }) => toast.success(r.created ? `${r.created} transaction(s) created` : 'Everything is up to date')) })} disabled={processNow.isPending}>Check for due items</Button><Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New schedule</Button></>} />
      {rec.isLoading ? <ListSkeleton /> : rec.isError ? <ErrorState onRetry={() => rec.refetch()} /> : !rec.data?.length ? (
        <EmptyState icon={Repeat} title="No recurring transactions" description="Add rent, subscriptions or your salary once and Finora records them on schedule." action={<Button onClick={() => setEditing('new')}>Add a schedule</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rec.data.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><h2 className="truncate font-semibold">{r.title}</h2><p className="text-xs text-muted-foreground">{freq[r.frequency]} · {cats.find((c) => c.id === r.categoryId)?.name ?? 'Category'}</p></div>
                {r.status === 'active' ? <Badge tone="success">Active</Badge> : r.status === 'paused' ? <Badge tone="warning">Paused</Badge> : <Badge>Ended</Badge>}
              </div>
              <p className="tabular mt-3 text-xl font-bold">{r.type === 'income' ? '+' : '−'}{money(r.amountMinor)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{r.nextRunDate ? `Next: ${date(r.nextRunDate)}` : 'No more occurrences'}{r.lastRunDate ? ` · Last: ${date(r.lastRunDate)}` : ''}{r.endDate ? ` · Ends ${date(r.endDate)}` : ''}</p>
              <div className="mt-4 flex items-center gap-1">
                {r.status !== 'ended' && <Button variant="outline" size="sm" disabled={toggle.isPending} onClick={() => toggle.mutate(r)}>{r.status === 'active' ? <><Pause className="h-4 w-4" /> Pause</> : <><Play className="h-4 w-4" /> Resume</>}</Button>}
                <Button variant="ghost" size="icon" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'New recurring transaction' : 'Edit schedule'}><RecurringForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting?.title ?? ''}”?`} description="Future transactions will no longer be created. Transactions already generated are kept." busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
