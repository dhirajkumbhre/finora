import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';

export function StatCard({ label, value, sub, icon: Icon, tone = 'neutral', loading }: {
  label: string; value: string; sub?: string; icon: LucideIcon; tone?: 'neutral' | 'success' | 'danger' | 'accent'; loading?: boolean;
}) {
  const iconTone = { neutral: 'bg-muted text-foreground', success: 'bg-primary/15 text-primary-strong', danger: 'bg-destructive/15 text-destructive-strong', accent: 'bg-accent/15 text-accent dark:text-indigo-300' }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', iconTone)}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-32" /> : <p className="tabular mt-2 text-2xl font-bold tracking-tight">{value}</p>}
      {sub && !loading && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}
