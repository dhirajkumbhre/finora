import { AlertTriangle, Loader2, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Label, Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary-strong">
        <Icon className="h-7 w-7" aria-hidden />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong while loading this.', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive-strong" aria-hidden />
      <p className="text-sm">{message}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export const Spinner = ({ className }: { className?: string }) => <Loader2 aria-label="Loading" className={cn('h-5 w-5 animate-spin', className)} />;

export const FullPageSpinner = () => (
  <div className="flex min-h-screen items-center justify-center bg-background"><Spinner className="h-8 w-8 text-primary" /></div>
);

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  );
}

export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel = 'Delete', onConfirm, busy,
}: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; confirmLabel?: string; onConfirm: () => void; busy?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} className="max-w-md">
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Label + control + inline error, wired with aria attributes. */
export function Field({ label, error, hint, children, htmlFor, className }: { label: string; error?: string; hint?: string; children: ReactNode; htmlFor: string; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" id={`${htmlFor}-error`} className="text-xs text-destructive-strong">{error}</p>}
    </div>
  );
}

type FP = { label: string; error?: string; hint?: string; id: string; className?: string };
export const TextField = forwardRef<HTMLInputElement, FP & InputHTMLAttributes<HTMLInputElement>>(({ label, error, hint, id, className, ...p }, ref) => (
  <Field label={label} error={error} hint={hint} htmlFor={id} className={className}>
    <Input id={id} ref={ref} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...p} />
  </Field>
));
TextField.displayName = 'TextField';
export const SelectField = forwardRef<HTMLSelectElement, FP & SelectHTMLAttributes<HTMLSelectElement>>(({ label, error, hint, id, className, children, ...p }, ref) => (
  <Field label={label} error={error} hint={hint} htmlFor={id} className={className}>
    <Select id={id} ref={ref} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...p}>{children}</Select>
  </Field>
));
SelectField.displayName = 'SelectField';
export const TextAreaField = forwardRef<HTMLTextAreaElement, FP & TextareaHTMLAttributes<HTMLTextAreaElement>>(({ label, error, hint, id, className, ...p }, ref) => (
  <Field label={label} error={error} hint={hint} htmlFor={id} className={className}>
    <Textarea id={id} ref={ref} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...p} />
  </Field>
));
TextAreaField.displayName = 'TextAreaField';

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  return (
    <Link to={to} className={cn('flex items-center gap-2 font-bold tracking-tight', className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground" aria-hidden>
        <svg viewBox="0 0 32 32" className="h-5 w-5"><path d="M9 22V10h13M9 16h9" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
      </span>
      Finora
    </Link>
  );
}

/** Amount coloured by direction, with an explicit +/− sign so colour is never the only signal. */
export function Amount({ minor, type, text }: { minor: number; type: 'income' | 'expense'; text: string }) {
  void minor;
  return (
    <span className={cn('tabular font-semibold', type === 'income' ? 'text-primary-strong' : 'text-foreground')}>
      {type === 'income' ? '+' : '−'}{text}
    </span>
  );
}
