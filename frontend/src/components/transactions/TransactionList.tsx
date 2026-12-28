import { Pencil, Repeat, Trash2 } from 'lucide-react';
import { Amount } from '@/components/common';
import { Badge } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { useAccounts, useCategories, useFormat } from '@/hooks/useData';
import type { Transaction } from '@/types';

/** Table on >= md screens, stacked cards on phones (responsive tables without horizontal scroll). */
export function TransactionList({ items, onOpen, onEdit, onDelete, compact }: {
  items: Transaction[]; onOpen?: (t: Transaction) => void; onEdit?: (t: Transaction) => void; onDelete?: (t: Transaction) => void; compact?: boolean;
}) {
  const { money, date } = useFormat();
  const cats = new Map((useCategories().data ?? []).map((c) => [c.id, c]));
  const accs = new Map((useAccounts().data?.items ?? []).map((a) => [a.id, a]));
  const actions = !!(onEdit || onDelete);

  const catBadge = (t: Transaction) => {
    const c = cats.get(t.categoryId);
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c?.color ?? '#64748B' }} aria-hidden />{c?.name ?? 'Unknown'}
      </span>
    );
  };

  return (
    <>
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="py-2 pr-3 font-medium">Title</th>
              <th scope="col" className="px-3 py-2 font-medium">Category</th>
              {!compact && <th scope="col" className="px-3 py-2 font-medium">Account</th>}
              <th scope="col" className="px-3 py-2 font-medium">Date</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
              {actions && <th scope="col" className="py-2 pl-3"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {items.map((t) => (
              <tr key={t.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                <td className="max-w-[260px] py-3 pr-3">
                  <button className="flex items-center gap-2 truncate text-left font-medium hover:underline" onClick={() => onOpen?.(t)}>
                    <span className="truncate">{t.title}</span>
                    {t.recurringId && <Repeat className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Recurring" />}
                  </button>
                </td>
                <td className="px-3 py-3">{catBadge(t)}</td>
                {!compact && <td className="px-3 py-3 text-muted-foreground">{accs.get(t.accountId)?.name ?? '—'}</td>}
                <td className="px-3 py-3 text-muted-foreground">{date(t.date)}</td>
                <td className="px-3 py-3 text-right"><Amount minor={t.amountMinor} type={t.type} text={money(t.amountMinor)} /></td>
                {actions && (
                  <td className="whitespace-nowrap py-3 pl-3 text-right">
                    {onEdit && <Button variant="ghost" size="icon" aria-label={`Edit ${t.title}`} onClick={() => onEdit(t)}><Pencil className="h-4 w-4" /></Button>}
                    {onDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => onDelete(t)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {items.map((t) => (
          <li key={t.id} className="flex items-start gap-3 py-3">
            <button className="min-w-0 flex-1 text-left" onClick={() => onOpen?.(t)}>
              <p className="truncate font-medium">{t.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">{catBadge(t)}<span>{date(t.date)}</span></p>
            </button>
            <div className="text-right">
              <Amount minor={t.amountMinor} type={t.type} text={money(t.amountMinor)} />
              {actions && (
                <div className="mt-1 flex justify-end gap-1">
                  {onEdit && <Button variant="ghost" size="icon" aria-label={`Edit ${t.title}`} onClick={() => onEdit(t)}><Pencil className="h-4 w-4" /></Button>}
                  {onDelete && <Button variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => onDelete(t)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function TypeBadge({ type }: { type: 'income' | 'expense' }) {
  return <Badge tone={type === 'income' ? 'success' : 'neutral'} className="capitalize">{type}</Badge>;
}
