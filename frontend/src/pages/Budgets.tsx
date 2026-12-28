import { zodResolver } from '@hookform/resolvers/zod';
import { addMonths, format, parseISO } from 'date-fns';
import { AlertTriangle, ChevronLeft, ChevronRight, PiggyBank, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog, EmptyState, ErrorState, ListSkeleton, PageHeader, SelectField, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge, Progress } from '@/components/ui/misc';
import { useAppMutation, useBudgets, useCategories, useFormat } from '@/hooks/useData';
import { budgetSchema } from '@/schemas';
import { Api } from '@/services/endpoints';
import type { Budget } from '@/types';
import { toMonth } from '@/utils/date';
import { minorToInput, parseMoneyToMinor } from '@/utils/money';

type Values = z.infer<typeof budgetSchema>;
const tone = (l: Budget['level']) => (l === 'exceeded' ? 'danger' : l === 'warning' ? 'warning' : 'success');

function BudgetForm({ month, initial, onDone }: { month: string; initial?: Budget; onDone: () => void }) {
  const cats = useCategories().data?.filter((c) => c.type === 'expense') ?? [];
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { month: initial?.month ?? month, categoryId: initial?.categoryId ?? '', amount: initial ? minorToInput(initial.amountMinor) : '' },
  });
  const save = useAppMutation((v: Values) => {
    const body = { month: v.month, categoryId: v.categoryId || null, amountMinor: parseMoneyToMinor(v.amount) };
    return initial ? Api.updateBudget(initial.id, body) : Api.createBudget(body);
  }, initial ? 'Budget updated' : 'Budget created', onDone);
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <TextField id="b-month" type="month" label="Month" error={errors.month?.message} {...register('month')} />
      <SelectField id="b-cat" label="Category" hint="Leave as “Overall” to budget all expenses together." error={errors.categoryId?.message} {...register('categoryId')}>
        <option value="">Overall (all expenses)</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </SelectField>
      <TextField id="b-amount" label="Budget amount" inputMode="decimal" placeholder="0.00" error={errors.amount?.message} {...register('amount')} />
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save budget'}</Button></div>
    </form>
  );
}

export default function Budgets() {
  const [month, setMonth] = useState(toMonth(new Date()));
  const budgets = useBudgets(month);
  const cats = useCategories();
  const { money } = useFormat();
  const [editing, setEditing] = useState<Budget | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Budget | null>(null);
  const remove = useAppMutation((b: Budget) => Api.deleteBudget(b.id), 'Budget deleted', () => setDeleting(null));
  const shift = (n: number) => setMonth(toMonth(addMonths(parseISO(`${month}-01`), n)));
  const name = (id: string | null) => (id ? cats.data?.find((c) => c.id === id)?.name ?? 'Category' : 'Overall budget');
  const items = [...(budgets.data ?? [])].sort((a, b) => (a.categoryId === null ? -1 : b.categoryId === null ? 1 : b.pct - a.pct));

  return (
    <>
      <PageHeader title="Budgets" description="Spending is calculated from your real transactions for the selected month."
        actions={<>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="min-w-[110px] text-center text-sm font-medium" aria-live="polite">{format(parseISO(`${month}-01`), 'MMMM yyyy')}</span>
            <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New budget</Button>
        </>} />
      {budgets.isLoading ? <ListSkeleton /> : budgets.isError ? <ErrorState onRetry={() => budgets.refetch()} /> : !items.length ? (
        <EmptyState icon={PiggyBank} title="No budgets for this month" description="Set an overall or per-category limit. You will be alerted at 80% and when you go over." action={<Button onClick={() => setEditing('new')}>Create budget</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div><h2 className="font-semibold">{name(b.categoryId)}</h2>
                  <p className="tabular text-sm text-muted-foreground">{money(b.spentMinor)} of {money(b.amountMinor)}</p></div>
                <div className="flex items-center gap-1">
                  {b.level === 'exceeded' && <Badge tone="danger"><AlertTriangle className="mr-1 h-3 w-3" aria-hidden />Over budget</Badge>}
                  {b.level === 'warning' && <Badge tone="warning">Nearly used</Badge>}
                  <Button variant="ghost" size="icon" aria-label={`Edit ${name(b.categoryId)} budget`} onClick={() => setEditing(b)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${name(b.categoryId)} budget`} onClick={() => setDeleting(b)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
                </div>
              </div>
              <div className="mt-4"><Progress value={b.pct} tone={tone(b.level)} label={`${name(b.categoryId)} budget used`} /></div>
              <div className="tabular mt-2 flex justify-between text-sm">
                <span className="text-muted-foreground">{b.pct.toFixed(0)}% used</span>
                <span className={b.remainingMinor < 0 ? 'font-medium text-destructive-strong' : 'font-medium'}>{b.remainingMinor < 0 ? `${money(-b.remainingMinor)} over` : `${money(b.remainingMinor)} left`}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'New budget' : 'Edit budget'}><BudgetForm month={month} initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this budget?" description="Your transactions are not affected." busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
