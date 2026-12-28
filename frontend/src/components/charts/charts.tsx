import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormat } from '@/hooks/useData';
import { formatCompact } from '@/utils/money';
import { formatDayLabel, formatMonthLabel } from '@/utils/date';
import type { Category, CategoryTotal, TrendPoint } from '@/types';

export const INCOME_COLOR = '#10B981';
export const EXPENSE_COLOR = '#EF4444';
export const SAVINGS_COLOR = '#6366F1';

const tick = { fontSize: 12, fill: 'rgb(100 116 139)' };

type TipProps = { active?: boolean; payload?: { name: string; value: number; color?: string; payload?: { fill?: string } }[]; label?: string };

function MoneyTooltip({ active, payload, label, money }: TipProps & { money: (n: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1 font-medium">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="tabular flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          {p.name}: <b>{money(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

const labelFor = (period: string, granularity: 'day' | 'month') => (granularity === 'day' ? formatDayLabel(period) : formatMonthLabel(period));

export function IncomeExpenseChart({ data, granularity }: { data: TrendPoint[]; granularity: 'day' | 'month' }) {
  const { money, currency } = useFormat();
  const rows = data.map((d) => ({ label: labelFor(d.period, granularity), Income: d.incomeMinor, Expenses: d.expenseMinor }));
  return (
    <div role="img" aria-label="Bar chart comparing income and expenses over time" className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(148 163 184 / 0.25)" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => formatCompact(v, currency)} />
          <Tooltip content={<MoneyTooltip money={money} />} cursor={{ fill: 'rgb(148 163 184 / 0.12)' }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="Income" fill={INCOME_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="Expenses" fill={EXPENSE_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({ data, granularity, series = ['expense'] }: { data: TrendPoint[]; granularity: 'day' | 'month'; series?: ('expense' | 'income' | 'savings')[] }) {
  const { money, currency } = useFormat();
  const rows = data.map((d) => ({ label: labelFor(d.period, granularity), Income: d.incomeMinor, Expenses: d.expenseMinor, Savings: d.savingsMinor }));
  return (
    <div role="img" aria-label="Line chart of spending trend" className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(148 163 184 / 0.25)" />
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
          <YAxis tick={tick} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => formatCompact(v, currency)} />
          <Tooltip content={<MoneyTooltip money={money} />} />
          {series.includes('income') && <Line type="monotone" dataKey="Income" stroke={INCOME_COLOR} strokeWidth={2.5} dot={false} />}
          {series.includes('expense') && <Line type="monotone" dataKey="Expenses" stroke={EXPENSE_COLOR} strokeWidth={2.5} dot={false} />}
          {series.includes('savings') && <Line type="monotone" dataKey="Savings" stroke={SAVINGS_COLOR} strokeWidth={2.5} dot={false} />}
          {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Donut + legend list. The legend repeats every value as text so the chart is never the only source. */
export function CategoryDonut({ data, categories }: { data: CategoryTotal[]; categories: Category[] }) {
  const { money } = useFormat();
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rows = data.map((d) => ({ name: byId.get(d.categoryId)?.name ?? 'Unknown', value: d.totalMinor, fill: byId.get(d.categoryId)?.color ?? '#64748B', pct: d.sharePct }));
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div role="img" aria-label="Donut chart of spending by category" className="h-52 w-52 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={rows.length > 1 ? 2 : 0} stroke="none">
              {rows.map((r) => <Cell key={r.name} fill={r.fill} />)}
            </Pie>
            <Tooltip content={<MoneyTooltip money={money} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {rows.slice(0, 7).map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.fill }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="tabular text-muted-foreground">{r.pct.toFixed(0)}%</span>
            <span className="tabular w-24 text-right font-medium">{money(r.value)}</span>
          </li>
        ))}
        {rows.length > 7 && <li className="text-xs text-muted-foreground">+ {rows.length - 7} more categories</li>}
      </ul>
    </div>
  );
}
