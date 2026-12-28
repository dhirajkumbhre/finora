import { ArrowDownRight, ArrowUpRight, PiggyBank, Plus, Receipt, Repeat, Target, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CategoryDonut, IncomeExpenseChart, TrendChart } from '@/components/charts/charts';
import { EmptyState, ErrorState, PageHeader } from '@/components/common';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { StatCard } from '@/components/dashboard/StatCard';
import { TransactionList } from '@/components/transactions/TransactionList';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress, Skeleton } from '@/components/ui/misc';
import { useAuth } from '@/contexts/AuthContext';
import {
  useAccounts, useAppMutation, useBudgets, useCategories, useFormat, useGoals, useOverview, useRecurring, useTransactions,
} from '@/hooks/useData';
import { useDateRange } from '@/hooks/useDateRange';
import { Api } from '@/services/endpoints';
import type { UserProfile } from '@/types';
import { toMonth } from '@/utils/date';
import { parseISO } from 'date-fns';

const budgetTone = (level: string) => (level === 'exceeded' ? 'danger' : level === 'warning' ? 'warning' : 'success');

function WelcomeCard() {
  const { me, setProfile } = useAuth();
  const dismiss = useAppMutation<void, UserProfile>(() => Api.updateProfile({ displayName: me!.profile.displayName, photoURL: me!.profile.photoURL, onboarded: true }), undefined, setProfile);
  const cats = useCategories().data ?? [];
  const steps = [
    ['Add your first transaction', 'Record an expense or income to bring the dashboard to life.', '/transactions/new'],
    ['Set a monthly budget', 'Choose an overall or per-category limit and get alerts at 80%.', '/budgets'],
    ['Create a savings goal', 'Emergency fund, laptop, vacation: track progress with contributions.', '/goals'],
  ] as const;
  return (
    <Card className="mb-6 overflow-hidden border-primary/30">
      <div className="p-6">
        <h2 className="text-xl font-bold">Welcome to Finora, {me?.profile.displayName.split(' ')[0]} 👋</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your dashboard fills in as you add data. Everything shown here is calculated from your own records; nothing is pre-filled.</p>
        <ol className="mt-5 grid gap-3 md:grid-cols-3">
          {steps.map(([t, d, to], i) => (
            <li key={t}><Link to={to} className="block h-full rounded-xl border border-border p-4 hover:bg-muted/50">
              <span className="mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
              <p className="font-medium">{t}</p><p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </Link></li>
          ))}
        </ol>
        {cats.length > 0 && <p className="mt-4 text-xs text-muted-foreground">We have already set up {cats.filter((c) => c.isSystem).length} default categories for you (Food, Transport, Salary and more). You can add your own on the Categories page.</p>}
        {!me?.profile.onboarded && <div className="mt-4 text-right"><Button variant="ghost" size="sm" onClick={() => dismiss.mutate(undefined)}>Dismiss</Button></div>}
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { preset, setPreset, custom, setCustom, range, invalidCustom } = useDateRange('month');
  const { money, date } = useFormat();
  const { me } = useAuth();
  const overview = useOverview(range.from, range.to);
  const accounts = useAccounts();
  const categories = useCategories();
  const recent = useTransactions({ page: 1, pageSize: 6 });
  const budgetMonth = toMonth(parseISO(range.to) > new Date() ? new Date() : parseISO(range.to));
  const budgets = useBudgets(budgetMonth);
  const goals = useGoals();
  const recurring = useRecurring();

  const o = overview.data;
  const totalTx = recent.data?.meta.total;
  const isFirstTime = totalTx === 0;
  const overall = budgets.data?.find((b) => b.categoryId === null);
  const catBudgets = (budgets.data ?? []).filter((b) => b.categoryId !== null);
  const catName = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? 'Category';
  const upcoming = (recurring.data ?? []).filter((r) => r.status === 'active' && r.nextRunDate).sort((a, b) => a.nextRunDate!.localeCompare(b.nextRunDate!)).slice(0, 5);
  const activeGoals = (goals.data ?? []).filter((g) => g.status !== 'completed').slice(0, 4);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${date(range.from)} – ${date(range.to)}`}
        actions={<>
          <DateRangeFilter preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} invalid={invalidCustom} />
          <Link to="/transactions/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4" /> Add transaction</Link>
        </>}
      />

      {(isFirstTime || (me && !me.profile.onboarded && totalTx !== undefined && totalTx < 3)) && <WelcomeCard />}
      {overview.isError && <ErrorState message="Could not load your dashboard." onRetry={() => overview.refetch()} />}
      {o?.truncated && <p role="status" className="mb-4 rounded-lg bg-warning/15 p-3 text-sm text-warning-strong">This range has a very large number of transactions; totals may be incomplete. Try a shorter range.</p>}

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total balance" icon={Wallet} tone="accent" loading={accounts.isLoading} value={money(accounts.data?.totalBalanceMinor ?? 0)} sub={`Across ${accounts.data?.items.length ?? 0} account(s)`} />
        <StatCard label="Income" icon={ArrowUpRight} tone="success" loading={!o} value={money(o?.totals.incomeMinor ?? 0)} sub="In selected period" />
        <StatCard label="Expenses" icon={ArrowDownRight} tone="danger" loading={!o} value={money(o?.totals.expenseMinor ?? 0)} sub="In selected period" />
        <StatCard label="Savings" icon={PiggyBank} tone={o && o.totals.savingsMinor < 0 ? 'danger' : 'success'} loading={!o} value={money(o?.totals.savingsMinor ?? 0)} sub={o ? `${o.totals.savingsRatePct.toFixed(1)}% of income saved` : undefined} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Income vs expenses</CardTitle></CardHeader>
          <CardContent>
            {!o ? <Skeleton className="h-72" /> : o.trend.length === 0
              ? <EmptyState icon={Receipt} title="No activity in this period" description="Add a transaction or pick another date range to see your income and expenses." action={<Link to="/transactions/new" className="text-sm font-medium text-primary-strong underline">Add transaction</Link>} />
              : <IncomeExpenseChart data={o.trend} granularity={o.granularity} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Budget this month</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {budgets.isLoading ? <Skeleton className="h-24" /> : !budgets.data?.length ? (
              <p className="text-sm text-muted-foreground">No budgets for {budgetMonth}. <Link to="/budgets" className="font-medium text-primary-strong underline">Create one</Link> to track spending.</p>
            ) : (
              <>
                {overall && (
                  <div>
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium">Overall utilisation</span><span className="tabular">{overall.pct.toFixed(0)}%</span></div>
                    <Progress value={overall.pct} tone={budgetTone(overall.level)} label="Overall budget used" />
                    <p className="tabular mt-1 text-xs text-muted-foreground">{money(overall.spentMinor)} of {money(overall.amountMinor)}</p>
                  </div>
                )}
                {catBudgets.slice(0, 4).map((b) => (
                  <div key={b.id}>
                    <div className="mb-1 flex justify-between text-sm"><span>{catName(b.categoryId)}</span><span className="tabular text-muted-foreground">{b.pct.toFixed(0)}%</span></div>
                    <Progress value={b.pct} tone={budgetTone(b.level)} label={`${catName(b.categoryId)} budget used`} />
                  </div>
                ))}
                <Link to="/budgets" className="block text-sm font-medium text-primary-strong hover:underline">Manage budgets</Link>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Spending by category</CardTitle></CardHeader>
          <CardContent>
            {!o || !categories.data ? <Skeleton className="h-52" /> : o.expenseByCategory.length === 0
              ? <p className="py-8 text-center text-sm text-muted-foreground">No expenses in this period yet.</p>
              : <CategoryDonut data={o.expenseByCategory} categories={categories.data} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{o?.granularity === 'month' ? 'Monthly' : 'Daily'} spending trend</CardTitle></CardHeader>
          <CardContent>{!o ? <Skeleton className="h-64" /> : o.trend.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Nothing to chart yet.</p> : <TrendChart data={o.trend} granularity={o.granularity} />}</CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent transactions</CardTitle><Link to="/transactions" className="text-sm font-medium text-primary-strong hover:underline">View all</Link></CardHeader>
          <CardContent>
            {recent.isLoading ? <Skeleton className="h-40" /> : !recent.data?.items.length
              ? <EmptyState icon={Receipt} title="No transactions yet" description="Your latest income and expenses will appear here." action={<Link to="/transactions/new" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Add your first transaction</Link>} />
              : <TransactionList items={recent.data.items} compact />}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Repeat className="h-4 w-4" aria-hidden /> Upcoming payments</CardTitle></CardHeader>
            <CardContent>
              {!upcoming.length ? <p className="text-sm text-muted-foreground">No active recurring transactions. <Link to="/recurring" className="font-medium text-primary-strong underline">Set one up</Link>.</p> : (
                <ul className="space-y-3">{upcoming.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0"><span className="block truncate font-medium">{r.title}</span><span className="text-xs text-muted-foreground">{date(r.nextRunDate!)}</span></span><span className="tabular font-medium">{r.type === 'income' ? '+' : '−'}{money(r.amountMinor)}</span></li>
                ))}</ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Target className="h-4 w-4" aria-hidden /> Goals</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {!activeGoals.length ? <p className="text-sm text-muted-foreground">No active goals. <Link to="/goals" className="font-medium text-primary-strong underline">Create one</Link>.</p> : activeGoals.map((g) => (
                <div key={g.id}><div className="mb-1 flex justify-between text-sm"><span className="truncate font-medium">{g.name}</span><span className="tabular text-muted-foreground">{g.progressPct}%</span></div><Progress value={g.progressPct} tone="accent" label={`${g.name} progress`} /></div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
