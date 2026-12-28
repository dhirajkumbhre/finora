import { zodResolver } from '@hookform/resolvers/zod';
import { FolderTree, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog, ErrorState, ListSkeleton, PageHeader, SelectField, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/misc';
import { useAppMutation, useCategories } from '@/hooks/useData';
import { Api } from '@/services/endpoints';
import { categorySchema } from '@/schemas';
import type { Category } from '@/types';

type Values = z.infer<typeof categorySchema>;
const SWATCHES = ['#10B981', '#6366F1', '#F59E0B', '#EF4444', '#3B82F6', '#EC4899', '#14B8A6', '#8B5CF6'];

function CategoryForm({ initial, onDone }: { initial?: Category; onDone: () => void }) {
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: initial?.name ?? '', type: initial?.type ?? 'expense', color: initial?.color ?? SWATCHES[0] },
  });
  const color = watch('color');
  const save = useAppMutation(
    (v: Values) => (initial ? Api.updateCategory(initial.id, { name: v.name, color: v.color }) : Api.createCategory(v)),
    initial ? 'Category updated' : 'Category created', onDone,
  );
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <TextField id="cat-name" label="Name" error={errors.name?.message} {...register('name')} />
      <SelectField id="cat-type" label="Type" disabled={!!initial} hint={initial ? 'The type cannot be changed after creation.' : undefined} {...register('type')}>
        <option value="expense">Expense</option><option value="income">Income</option>
      </SelectField>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Colour</legend>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((c) => (
            <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setValue('color', c)}
              className="h-8 w-8 rounded-full ring-offset-2 ring-offset-card aria-pressed:ring-2 aria-pressed:ring-foreground" style={{ background: c }} />
          ))}
          <input type="color" aria-label="Custom colour" value={color} onChange={(e) => setValue('color', e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
        </div>
        {errors.color && <p role="alert" className="mt-1 text-xs text-destructive-strong">{errors.color.message}</p>}
      </fieldset>
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save category'}</Button></div>
    </form>
  );
}

export default function Categories() {
  const cats = useCategories();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const remove = useAppMutation((c: Category) => Api.deleteCategory(c.id), 'Category deleted', () => setDeleting(null));

  const group = (type: 'expense' | 'income') => (cats.data ?? []).filter((c) => c.type === type);
  const section = (type: 'expense' | 'income') => (
    <Card>
      <CardHeader><CardTitle className="capitalize">{type} categories</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {group(type).map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: c.color }} aria-hidden />
              <span className="flex-1 truncate text-sm font-medium">{c.name}</span>
              {c.isSystem ? <Badge><Lock className="mr-1 h-3 w-3" aria-hidden />Default</Badge> : (
                <>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
                </>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );

  return (
    <>
      <PageHeader title="Categories" description="Default categories are protected. Add your own for anything specific to you."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New category</Button>} />
      {cats.isLoading ? <ListSkeleton /> : cats.isError ? <ErrorState onRetry={() => cats.refetch()} /> : (
        <div className="grid gap-6 lg:grid-cols-2">{section('expense')}{section('income')}</div>
      )}
      {!cats.isLoading && !cats.isError && !(cats.data ?? []).some((c) => !c.isSystem) && (
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><FolderTree className="h-4 w-4" aria-hidden /> You have not created any custom categories yet.</p>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'New category' : 'Edit category'}><CategoryForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting?.name ?? ''}”?`} description="Categories that are used by transactions, budgets or recurring schedules cannot be deleted." busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
