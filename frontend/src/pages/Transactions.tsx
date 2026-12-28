import { ArrowLeftRight, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog, EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common';
import { TransactionDetail } from '@/components/transactions/TransactionDetail';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import { TransactionList } from '@/components/transactions/TransactionList';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { useAccounts, useAppMutation, useCategories, useFormat, useTransactions } from '@/hooks/useData';
import { Api } from '@/services/endpoints';
import type { Transaction } from '@/types';

const PAGE_SIZE = 15;

export default function Transactions() {
  const { money } = useFormat();
  const categories = useCategories();
  const accounts = useAccounts();

  const [filters, setFilters] = useState({ search: '', type: '', categoryId: '', accountId: '', from: '', to: '', sort: 'date:desc' });
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  // Debounce typing so we do not query on every keystroke.
  useEffect(() => { const t = setTimeout(() => setDebounced(filters.search.trim()), 300); return () => clearTimeout(t); }, [filters.search]);

  const [sortBy, sortDir] = filters.sort.split(':');
  const query = { search: debounced, type: filters.type, categoryId: filters.categoryId, accountId: filters.accountId, from: filters.from, to: filters.to, sortBy, sortDir, page, pageSize: PAGE_SIZE };
  const list = useTransactions(query);
  const set = (patch: Partial<typeof filters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const badRange = !!filters.from && !!filters.to && filters.from > filters.to;
  const hasFilters = !!(debounced || filters.type || filters.categoryId || filters.accountId || filters.from || filters.to);

  const remove = useAppMutation((t: Transaction) => Api.deleteTransaction(t.id), 'Transaction deleted', () => setDeleting(null));
  const meta = list.data?.meta;

  return (
    <>
      <PageHeader title="Transactions" description="Search, filter and manage every income and expense."
        actions={<Link to="/transactions/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4" /> Add transaction</Link>} />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <label htmlFor="f-search" className="sr-only">Search transactions</label>
            <Input id="f-search" className="pl-9" placeholder="Search title, description or notes" value={filters.search} onChange={(e) => set({ search: e.target.value })} maxLength={100} />
          </div>
          <div><label htmlFor="f-type" className="sr-only">Type</label>
            <Select id="f-type" value={filters.type} onChange={(e) => set({ type: e.target.value })}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></Select></div>
          <div><label htmlFor="f-sort" className="sr-only">Sort by</label>
            <Select id="f-sort" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
              <option value="date:desc">Newest first</option><option value="date:asc">Oldest first</option>
              <option value="amount:desc">Amount: high to low</option><option value="amount:asc">Amount: low to high</option>
              <option value="title:asc">Title: A to Z</option><option value="title:desc">Title: Z to A</option>
            </Select></div>
          <div><label htmlFor="f-cat" className="sr-only">Category</label>
            <Select id="f-cat" value={filters.categoryId} onChange={(e) => set({ categoryId: e.target.value })}><option value="">All categories</option>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}</Select></div>
          <div><label htmlFor="f-acc" className="sr-only">Account</label>
            <Select id="f-acc" value={filters.accountId} onChange={(e) => set({ accountId: e.target.value })}><option value="">All accounts</option>
              {accounts.data?.items.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></div>
          <div><label htmlFor="f-from" className="sr-only">From date</label><Input id="f-from" type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} aria-invalid={badRange} /></div>
          <div><label htmlFor="f-to" className="sr-only">To date</label><Input id="f-to" type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} aria-invalid={badRange} /></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          {badRange ? <span role="alert" className="text-destructive-strong">“From” must not be after “To”.</span>
            : meta ? <span className="tabular text-muted-foreground">{meta.total} result{meta.total === 1 ? '' : 's'} · Income {money(meta.totals.incomeMinor)} · Expenses {money(meta.totals.expenseMinor)}</span> : <span />}
          {hasFilters && <Button variant="ghost" size="sm" onClick={() => { setFilters({ search: '', type: '', categoryId: '', accountId: '', from: '', to: '', sort: filters.sort }); setPage(1); }}>Clear filters</Button>}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        {list.isLoading ? <ListSkeleton rows={6} /> : list.isError ? <ErrorState onRetry={() => list.refetch()} /> : !list.data?.items.length ? (
          hasFilters
            ? <EmptyState icon={Search} title="No matching transactions" description="Try different filters or clear them to see everything." />
            : <EmptyState icon={ArrowLeftRight} title="No transactions yet" description="Record your first income or expense to start tracking." action={<Link to="/transactions/new" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Add transaction</Link>} />
        ) : (
          <>
            <TransactionList items={list.data.items} onOpen={setDetail} onEdit={setEditing} onDelete={setDeleting} />
            {meta && meta.totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-4 flex items-center justify-between border-t border-border pt-4 text-sm">
                <span className="text-muted-foreground">Page {meta.page} of {meta.totalPages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
                </div>
              </nav>
            )}
            {meta?.truncated && <p className="mt-3 text-xs text-warning-strong">Showing the most recent 5,000 matches. Narrow the date range to see older ones.</p>}
          </>
        )}
      </Card>

      <TransactionDetail tx={detail} onClose={() => setDetail(null)} onEdit={(t) => { setDetail(null); setEditing(t); }} />
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && <DialogContent title="Edit transaction"><TransactionForm initial={editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} /></DialogContent>}
      </Dialog>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this transaction?" description={`“${deleting?.title ?? ''}” will be permanently removed and balances and budgets will update.`} busy={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting)} />
    </>
  );
}
