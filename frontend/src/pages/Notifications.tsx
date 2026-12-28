import { AlertTriangle, Bell, CalendarClock, CheckCheck, Target, Trash2, type LucideIcon } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAppMutation, useNotifications } from '@/hooks/useData';
import { cn } from '@/lib/utils';
import { Api } from '@/services/endpoints';
import type { AppNotification } from '@/types';

const ICONS: Record<AppNotification['type'], { icon: LucideIcon; cls: string }> = {
  'budget-warning': { icon: AlertTriangle, cls: 'bg-warning/20 text-warning-strong' },
  'budget-exceeded': { icon: AlertTriangle, cls: 'bg-destructive/15 text-destructive-strong' },
  'goal-milestone': { icon: Target, cls: 'bg-primary/15 text-primary-strong' },
  'recurring-upcoming': { icon: CalendarClock, cls: 'bg-accent/15 text-accent dark:text-indigo-300' },
};

export default function Notifications() {
  const q = useNotifications();
  const markRead = useAppMutation((id: string) => Api.markRead(id));
  const markAll = useAppMutation(() => Api.markAllRead(), 'All notifications marked as read');
  const remove = useAppMutation((id: string) => Api.deleteNotification(id));
  const items = q.data?.items ?? [];
  const unread = q.data?.unreadCount ?? 0;

  return (
    <>
      <PageHeader title="Notifications" description="Budget alerts, goal milestones and upcoming recurring payments."
        actions={<Button variant="outline" disabled={!unread || markAll.isPending} onClick={() => markAll.mutate(undefined)}><CheckCheck className="h-4 w-4" /> Mark all as read</Button>} />
      {q.isLoading ? <ListSkeleton /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !items.length ? (
        <EmptyState icon={Bell} title="You are all caught up" description="We only notify you about real events: a budget reaching 80% or 100%, a goal milestone, or a recurring payment coming up." />
      ) : (
        <ul className="space-y-3">
          {items.map((n) => {
            const { icon: Icon, cls } = ICONS[n.type];
            return (
              <li key={n.id}>
                <Card className={cn('flex items-start gap-3 p-4', !n.read && 'border-primary/40 bg-primary/5')}>
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', cls)}><Icon className="h-5 w-5" aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{n.title}{!n.read && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">New</span>}</p>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDistanceToNow(parseISO(n.createdAt), { addSuffix: true })}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!n.read && <Button size="sm" variant="outline" onClick={() => markRead.mutate(n.id)}>Mark read</Button>}
                    <Button size="icon" variant="ghost" aria-label="Delete notification" onClick={() => remove.mutate(n.id)}><Trash2 className="h-4 w-4 text-destructive-strong" /></Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
