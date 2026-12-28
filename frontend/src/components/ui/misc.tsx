import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes, LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const Label = ({ className, ...p }: LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn('text-sm font-medium leading-none', className)} {...p} />
);

export const Skeleton = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div aria-hidden className={cn('animate-pulse rounded-lg bg-muted', className)} {...p} />
);

const badge = cva('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      neutral: 'bg-muted text-muted-foreground',
      success: 'bg-primary/15 text-primary-strong',
      danger: 'bg-destructive/15 text-destructive-strong',
      warning: 'bg-warning/20 text-warning-strong',
      accent: 'bg-accent/15 text-accent dark:text-indigo-300',
    },
  },
  defaultVariants: { tone: 'neutral' },
});
export const Badge = ({ className, tone, ...p }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) => (
  <span className={cn(badge({ tone }), className)} {...p} />
);

/** Accessible progress bar. `tone` switches colour for warning/exceeded budgets. */
export function Progress({ value, tone = 'success', label }: { value: number; tone?: 'success' | 'warning' | 'danger' | 'accent'; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const colour = { success: 'bg-primary', warning: 'bg-warning', danger: 'bg-destructive', accent: 'bg-accent' }[tone];
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn('h-full rounded-full transition-all duration-500', colour)} style={{ width: `${pct}%` }} />
    </div>
  );
}
