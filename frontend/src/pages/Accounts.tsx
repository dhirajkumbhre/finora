import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, CreditCard, Landmark, PiggyBank, Pencil, Plus, Trash2, Wallet, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ConfirmDialog, EmptyState, ErrorState, ListSkeleton, PageHeader, SelectField, TextField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/misc';
import { useAccounts, useAppMutation, useFormat } from '@/hooks/useData';
import { accountSchema } from '@/schemas';
import { Api } from '@/services/endpoints';
import type { Account, AccountType } from '@/types';
import { minorToInput, parseMoneyToMinor } from '@/utils/money';

type Values = z.infer<typeof accountSchema>;
const TYPES: Record<AccountType, [string, LucideIcon]> = {
  cash: ['Cash', Banknote], bank: ['Bank account', Landmark], savings: ['Savings account', PiggyBank], credit_card: ['Credit card', CreditCard], other: ['Other', Wallet],
};

/** Opening balance may be negative (e.g. an existing credit-card balance owed). */
function toMinorSigned(v: string): number {
  if (!v) return 0;
  const neg = v.trim().startsWith('-');
  return (neg ? -1 : 1) * (parseMoneyToMinor(v.replace(/^-/, '')) ?? 0);
}

function AccountForm({ initial, onDone }: { initial?: Account; onDone: () => void }) {
  const { currency } = useFormat();
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name: initial?.name ?? '', type: initial?.type ?? 'bank', openingBalance: initial ? minorToInput(initial.openingBalanceMinor) : '', currency: (initial?.currency as Values['currency']) ?? (currency as Values['currency']) },
  });
  const save = useAppMutation((v: Values) => {
    const body = { name: v.name, type: v.type, openingBalanceMinor: toMinorSigned(v.openingBalance), currency: v.currency };
    return initial ? Api.updateAccount(initial.id, body) : Api.createAccount(body);
  }, initial ? 'Account updated' : 'Account created', onDone);
  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
      <TextField id="acc-name" label="Account name" placeholder="e.g. HDFC Savings" error={errors.name?.message} {...register('name')} />
      <SelectField id="acc-type" label="Type" {...register('type')}>{Object.entries(TYPES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</SelectField>
      <TextField id="acc-open" label="Opening balance" inputMode="decimal" placeholder="0.00" hint="The balance before any transactions you record here. Use a negative number for money owed (e.g. a credit card)." error={errors.openingBalance?.message} {...register('openingBalance')} />
      <SelectField id="acc-cur" label="Currency" {...register('currency')}>{['INR', 'USD', 'EUR', 'GBP'].map((c) => <option key={c}>{c}</option>)}</SelectField>
      <div className="flex justify-end"><Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save account'}</Button></div>
    </form>
  );
}

export default function Accounts() {
  const accounts = useAccounts();
  const { money, date } = useFormat();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const remove = useAppMutation((a: Account) => Api.deleteAccount(a.id), 'Account deleted', () => setDeleting(null));

  return (
    <>
      <PageHeader title="Accounts" description="Current balance = opening balance + income − expenses recorded on the account."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New account</Button>} />
      {accounts.isLoading ? <ListSkeleton /> : accounts.isError ? <ErrorState onRetry={() => accounts.refetch()} /> : !accounts.data?.items.length ? (
        <EmptyState icon={Landmark} title="No accounts yet" description="Add a cash wallet, bank account or credit card to start recording transactions." action={<Button onClick={() => setEditing('new')}>Add account</Button>} />
      ) : (
        <>
          <Card className="mb-6 p-5"><p className="text-sm text-muted-foreground">Total balance</p><p className="tabular text-3xl font-bold">{money(accounts.data.totalBalanceMinor)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Sum of all account balances. Credit-card balances owed reduce the total. Goal contributions are tracked separately and do not change balances.</p></Card>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.data.items.map((a) => {
              const [label, Icon] = TYPES[a.type];
              return (
                <Card key={a.id} className="p-5">
                  <div className="flex items-start justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent dark:text-indigo-300"><Icon className="h-5 w-5" aria-hidden /></span>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${a.name}`} onClick={() => setDeleting(a)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
                    </div>
                  </div>
                  <h2 className="mt-3 truncate font-semibold">{a.name}</h2>
                  <p className="text-xs text-muted-foreground">{label} · {a.currency}</p>
                  <p className={`tabular mt-3 text-2xl font-bold ${a.currentBalanceMinor < 0 ? 'text-destructive-strong' : ''}`}>{money(a.currentBalanceMinor, a.currency)}</p>
                  <p className="tabular mt-1 text-xs text-muted-foreground">Opening {money(a.openingBalanceMinor, a.currency)} · Created {date(a.createdAt.slice(0, 10))}</p>
                  {a.type === 'credit_card' && a.currentBalanceMinor < 0 && <Badge tone="warning" className="mt-2">Amount owed</Badge>}
                </Card>
              );
            })}
          </div>
        </>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title={editing === 'new' ? 'New account' : 'Edit account'}><AccountForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting?.name ?? ''}”?`} description="Accounts that still have transactions cannot be deleted. Move or delete those transactions first." busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
