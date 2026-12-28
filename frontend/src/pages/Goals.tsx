import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog, EmptyState, ErrorState, ListSkeleton, PageHeader, SelectField, TextAreaField, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge, Progress } from '@/components/ui/misc';
import { useAppMutation, useFormat, useGoals } from '@/hooks/useData';
import { contributionSchema, goalSchema } from '@/schemas';
import { Api } from '@/services/endpoints';
import type { Goal } from '@/types';
import { minorToInput, parseMoneyToMinor } from '@/utils/money';

type GoalValues = z.infer<typeof goalSchema>;
type ContribValues = z.infer<typeof contributionSchema>;

function GoalForm({ initial, onDone }: { initial?: Goal; onDone: () => void }) {
  const [status, setStatus] = useState<'active' | 'paused'>(initial?.status === 'paused' ? 'paused' : 'active');
  const { register, handleSubmit, formState: { errors } } = useForm<GoalValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: { name: initial?.name ?? '', description: initial?.description ?? '', target: initial ? minorToInput(initial.targetAmountMinor) : '', saved: '', targetDate: initial?.targetDate ?? '' },
  });
  const save = useAppMutation((v: GoalValues) => {
    const base = { name: v.name, description: v.description, targetAmountMinor: parseMoneyToMinor(v.target), targetDate: v.targetDate || null };
    return initial ? Api.updateGoal(initial.id, { ...base, status }) : Api.createGoal({ ...base, currentAmountMinor: v.saved ? parseMoneyToMinor(v.saved) : 0 });
  }, initial ? 'Goal updated' : 'Goal created', onDone);
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <TextField id="g-name" label="Goal name" placeholder="e.g. Emergency fund" error={errors.name?.message} {...register('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="g-target" label="Target amount" inputMode="decimal" error={errors.target?.message} {...register('target')} />
        {!initial && <TextField id="g-saved" label="Already saved (optional)" inputMode="decimal" error={errors.saved?.message} {...register('saved')} />}
        <TextField id="g-date" type="date" label="Target date (optional)" {...register('targetDate')} />
        {initial && initial.status !== 'completed' && (
          <SelectField id="g-status" label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'paused')}><option value="active">Active</option><option value="paused">Paused</option></SelectField>
        )}
      </div>
      <TextAreaField id="g-desc" label="Description (optional)" rows={3} error={errors.description?.message} {...register('description')} />
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save goal'}</Button></div>
    </form>
  );
}

function ContributeForm({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const { money } = useFormat();
  const { register, handleSubmit, formState: { errors } } = useForm<ContribValues>({ resolver: zodResolver(contributionSchema), defaultValues: { amount: '', note: '' } });
  const save = useAppMutation((v: ContribValues) => Api.contribute(goal.id, { amountMinor: parseMoneyToMinor(v.amount), note: v.note }), 'Contribution added', onDone);
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <p className="tabular text-sm text-muted-foreground">{money(goal.currentAmountMinor)} saved of {money(goal.targetAmountMinor)}. Contributions are tracked on the goal and do not change account balances.</p>
      <TextField id="c-amount" label="Amount" inputMode="decimal" error={errors.amount?.message} {...register('amount')} />
      <TextField id="c-note" label="Note (optional)" error={errors.note?.message} {...register('note')} />
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Adding…' : 'Add contribution'}</Button></div>
    </form>
  );
}

export default function Goals() {
  const goals = useGoals();
  const { money, date } = useFormat();
  const [editing, setEditing] = useState<Goal | 'new' | null>(null);
  const [adding, setAdding] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const remove = useAppMutation((g: Goal) => Api.deleteGoal(g.id), 'Goal deleted', () => setDeleting(null));

  return (
    <>
      <PageHeader title="Savings goals" description="Set a target, add contributions and watch your progress." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New goal</Button>} />
      {goals.isLoading ? <ListSkeleton /> : goals.isError ? <ErrorState onRetry={() => goals.refetch()} /> : !goals.data?.length ? (
        <EmptyState icon={Target} title="No savings goals yet" description="Emergency fund, new laptop, vacation: pick something to save for." action={<Button onClick={() => setEditing('new')}>Create your first goal</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.data.map((g) => (
            <Card key={g.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{g.name}</h2>
                {g.status === 'completed' ? <Badge tone="success"><CheckCircle2 className="mr-1 h-3 w-3" aria-hidden />Completed</Badge> : g.status === 'paused' ? <Badge>Paused</Badge> : <Badge tone="accent">Active</Badge>}
              </div>
              {g.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{g.description}</p>}
              <p className="tabular mt-4 text-2xl font-bold">{money(g.currentAmountMinor)}</p>
              <p className="tabular text-sm text-muted-foreground">of {money(g.targetAmountMinor)}{g.targetDate ? ` · by ${date(g.targetDate)}` : ''}</p>
              <div className="mt-3"><Progress value={g.progressPct} tone={g.status === 'completed' ? 'success' : 'accent'} label={`${g.name} progress`} /></div>
              <p className="tabular mt-1 text-xs text-muted-foreground">{g.progressPct}% · {money(Math.max(0, g.targetAmountMinor - g.currentAmountMinor))} to go</p>
              <div className="mt-4 flex items-center gap-2 pt-1">
                <Button size="sm" disabled={g.status === 'completed'} onClick={() => setAdding(g)}><Plus className="h-4 w-4" /> Contribute</Button>
                <Button variant="ghost" size="icon" aria-label={`Edit ${g.name}`} onClick={() => setEditing(g)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${g.name}`} onClick={() => setDeleting(g)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'New savings goal' : 'Edit goal'}><GoalForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <Dialog open={!!adding} onOpenChange={(o) => !o && setAdding(null)}>
        {adding && <DialogContent title={`Contribute to ${adding.name}`}><ContributeForm goal={adding} onDone={() => setAdding(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting?.name ?? ''}”?`} description="The goal and its contribution history will be removed." busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
