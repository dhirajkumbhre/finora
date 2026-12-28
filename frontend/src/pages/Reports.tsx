import { Download, PiggyBank, TrendingDown, TrendingUp, Percent } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { CategoryDonut, IncomeExpenseChart, TrendChart } from '@/components/charts/charts';
import { EmptyState, ErrorState, PageHeader } from '@/components/common';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { StatCard } from '@/components/dashboard/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Progress, Skeleton } from '@/components/ui/misc';
import { useBudgets, useCategories, useFormat, useMonthly, useOverview } from '@/hooks/useData';
import { useDateRange } from '@/hooks/useDateRange';
import { errorMessage } from '@/services/api';
import { Api } from '@/services/endpoints';
import { formatMonthLabel, toMonth } from '@/utils/date';
import { parseISO } from 'date-fns';

export default function Reports() {
  const { preset, setPreset, custom, setCustom, range, invalidCustom } = useDateRange('last_3_months');
  const { money, date } = useFormat();
  const overview = useOverview(range.from, range.to);
  const categories = useCategories();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const monthly = useMonthly(year);
  const budgetMonth = toMonth(parseISO(range.to) > new Date() ? new Date() : parseISO(range.to));
  const budgets = useBudgets(budgetMonth);
  const [exporting, setExporting] = useState(false);

  const o = overview.data;
  const catName = (id: string | null) => (id ? categories.data?.find((c) => c.id === id)?.name ?? 'Category' : 'Overall budget');

  async function exportCsv() {
    setExporting(true);
    try {
      const blob = await Api.exportCsv(range.from, range.to);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `finora-transactions-${range.from}-to-${range.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('CSV downloaded');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Financial reports"
        description={`${date(range.from)} – ${date(range.to)}`}
        actions={<>
          <DateRangeFilter preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} invalid={invalidCustom} />
          <Button variant="outline" onClick={exportCsv} disabled={exporting || invalidCustom}><Download className="h-4 w-4" /> {exporting ? 'Exporting…' : 'Export CSV'}</Button>
        </>}
      />
      {overview.isError ? <ErrorState onRetry={() => overview.refetch()} /> : (
        <div className="space-y-6">
          {o?.truncated && <p role="alert" className="rounded-lg bg-warning/15 px-4 py-2 text-sm">This range contains a very large number of transactions, so figures cover only the most recent ones. Narrow the date range for exact totals.</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total income" value={money(o?.totals.incomeMinor ?? 0)} icon={TrendingUp} tone="success" loading={overview.isLoading} />
            <StatCard label="Total expenses" value={money(o?.totals.expenseMinor ?? 0)} icon={TrendingDown} tone="danger" loading={overview.isLoading} />
            <StatCard label="Net savings" value={money(o?.totals.savingsMinor ?? 0)} icon={PiggyBank} tone="accent" loading={overview.isLoading} />
            <StatCard label="Savings rate" value={`${(o?.totals.savingsRatePct ?? 0).toFixed(1)}%`} sub="(income − expenses) ÷ income" icon={Percent} loading={overview.isLoading} />
          </div>

          {o && o.transactionCount === 0 ? (
            <EmptyState icon={PiggyBank} title="No transactions in this range" description="Pick a different date range, or add transactions to see reports." />
          ) : (
            <>
              <Card><CardHeader><CardTitle>Income vs expenses</CardTitle></CardHeader><CardContent>
                {o ? <IncomeExpenseChart data={o.trend} granularity={o.granularity} /> : <Skeleton className="h-72" />}
              </CardContent></Card>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card><CardHeader><CardTitle>Expenses by category</CardTitle></CardHeader><CardContent>
                  {o?.expenseByCategory.length ? <CategoryDonut data={o.expenseByCategory} categories={categories.data ?? []} /> : <p className="py-8 text-center text-sm text-muted-foreground">No expenses in this range.</p>}
                </CardContent></Card>
                <Card><CardHeader><CardTitle>Spending trend</CardTitle></CardHeader><CardContent>
                  {o ? <TrendChart data={o.trend} granularity={o.granularity} series={['expense', 'income']} /> : <Skeleton className="h-64" />}
                </CardContent></Card>
              </div>

              <Card><CardHeader><CardTitle>Category-wise report</CardTitle></CardHeader><CardContent className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <caption className="sr-only">Expenses by category</caption>
                  <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2 font-medium">Category</th><th className="py-2 text-right font-medium">Transactions</th><th className="py-2 text-right font-medium">Share</th><th className="py-2 text-right font-medium">Total</th></tr></thead>
                  <tbody>{(o?.expenseByCategory ?? []).map((c) => (
                    <tr key={c.categoryId} className="border-b border-border/60"><td className="py-2">{catName(c.categoryId)}</td><td className="tabular py-2 text-right">{c.count}</td><td className="tabular py-2 text-right">{c.sharePct.toFixed(1)}%</td><td className="tabular py-2 text-right font-medium">{money(c.totalMinor)}</td></tr>
                  ))}</tbody>
                </table>
              </CardContent></Card>
            </>
          )}

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Monthly income, expense and savings</CardTitle>
              <div><label htmlFor="report-year" className="sr-only">Year</label>
                <Select id="report-year" className="w-28" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                  {Array.from({ length: 6 }, (_, i) => thisYear - i).map((y) => <option key={y} value={y}>{y}</option>)}
                </Select></div>
            </CardHeader>
            <CardContent className="space-y-6">
              {monthly.isError ? <ErrorState onRetry={() => monthly.refetch()} /> : monthly.isLoading ? <Skeleton className="h-72" /> : monthly.data && (
                <>
                  <TrendChart data={monthly.data.months} granularity="month" series={['income', 'expense', 'savings']} />
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-sm">
                      <caption className="sr-only">Monthly totals for {year}</caption>
                      <thead><tr className="border-b border-border text-left text-muted-foreground"><th className="py-2 font-medium">Month</th><th className="py-2 text-right font-medium">Income</th><th className="py-2 text-right font-medium">Expenses</th><th className="py-2 text-right font-medium">Savings</th><th className="py-2 text-right font-medium">Rate</th></tr></thead>
                      <tbody>{monthly.data.months.map((m) => (
                        <tr key={m.period} className="border-b border-border/60"><td className="py-2">{formatMonthLabel(m.period)}</td><td className="tabular py-2 text-right">{money(m.incomeMinor)}</td><td className="tabular py-2 text-right">{money(m.expenseMinor)}</td><td className={`tabular py-2 text-right ${m.savingsMinor < 0 ? 'text-destructive-strong' : ''}`}>{money(m.savingsMinor)}</td><td className="tabular py-2 text-right">{m.savingsRatePct.toFixed(1)}%</td></tr>
                      ))}</tbody>
                      <tfoot><tr className="font-semibold"><td className="py-2">Total</td><td className="tabular py-2 text-right">{money(monthly.data.totals.incomeMinor)}</td><td className="tabular py-2 text-right">{money(monthly.data.totals.expenseMinor)}</td><td className="tabular py-2 text-right">{money(monthly.data.totals.savingsMinor)}</td><td className="tabular py-2 text-right">{monthly.data.totals.savingsRatePct.toFixed(1)}%</td></tr></tfoot>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card><CardHeader><CardTitle>Budget performance · {formatMonthLabel(budgetMonth)}</CardTitle></CardHeader><CardContent className="space-y-4">
            {budgets.isLoading ? <Skeleton className="h-24" /> : !budgets.data?.length ? <p className="text-sm text-muted-foreground">No budgets set for this month.</p> : budgets.data.map((b) => (
              <div key={b.id}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{catName(b.categoryId)}</span><span className="tabular text-muted-foreground">{money(b.spentMinor)} / {money(b.amountMinor)} · {b.pct.toFixed(0)}%</span></div>
                <Progress value={b.pct} tone={b.level === 'exceeded' ? 'danger' : b.level === 'warning' ? 'warning' : 'success'} label={`${catName(b.categoryId)} budget used`} />
              </div>
            ))}
          </CardContent></Card>
        </div>
      )}
    </>
  );
}
