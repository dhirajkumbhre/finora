import {
  ArrowLeftRight, Bell, Calendar, FolderTree, Landmark, LayoutDashboard, LogOut, Menu, Moon, PiggyBank, Repeat,
  Settings as SettingsIcon, Sun, Target, User as UserIcon, BarChart3, X,
} from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Spinner, Logo } from '@/components/common';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useNotifications } from '@/hooks/useData';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/accounts', label: 'Accounts', icon: Landmark },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/goals', label: 'Savings goals', icon: Target },
  { to: '/recurring', label: 'Recurring', icon: Repeat },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];
const NAV_BOTTOM = [
  { to: '/profile', label: 'Profile', icon: UserIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

function NavItem({ to, label, icon: Icon, badge, onClick }: { to: string; label: string; icon: typeof Calendar; badge?: number; onClick?: () => void }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive ? 'bg-primary/15 text-primary' : 'text-slate-300 hover:bg-white/5 hover:text-white')
      }
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
      <span className="flex-1">{label}</span>
      {!!badge && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{badge > 99 ? '99+' : badge}</span>}
    </NavLink>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout, me } = useAuth();
  const unread = useNotifications().data?.unreadCount ?? 0;
  return (
    <div className="flex h-full flex-col bg-sidebar px-3 py-4 text-white">
      <Logo to="/dashboard" className="mb-6 px-2 text-xl text-white" />
      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
        {NAV.map((n) => <NavItem key={n.to} {...n} badge={n.to === '/notifications' ? unread : undefined} onClick={onNavigate} />)}
      </nav>
      <div className="mt-4 space-y-1 border-t border-white/10 pt-4">
        {NAV_BOTTOM.map((n) => <NavItem key={n.to} {...n} onClick={onNavigate} />)}
        <button onClick={() => void logout()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white">
          <LogOut className="h-[18px] w-[18px]" aria-hidden /> Log out
        </button>
        <p className="truncate px-3 pt-2 text-xs text-slate-400">{me?.profile.email}</p>
      </div>
    </div>
  );
}

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { resolved, setTheme } = useTheme();
  const { me } = useAuth();
  const unread = useNotifications().data?.unreadCount ?? 0;
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><SidebarContent /></aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button aria-label="Close menu" className="absolute inset-0 bg-slate-900/60" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 max-w-[85%]">
            <SidebarContent onNavigate={() => setOpen(false)} />
            <button aria-label="Close menu" className="absolute right-2 top-3 rounded-md p-1 text-slate-300" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="flex-1" />
          <Button variant="ghost" size="icon" aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}>
            {resolved === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          <Link to="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="relative rounded-lg p-2 hover:bg-muted">
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-background" />}
          </Link>
          <Link to="/profile" className="ml-1 flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted">
            {me?.profile.photoURL ? (
              <img src={me.profile.photoURL} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full object-cover" />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">{me?.profile.displayName.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="hidden text-sm font-medium sm:inline">{me?.profile.displayName}</span>
          </Link>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Suspense fallback={<div className="flex justify-center py-20"><Spinner className="h-7 w-7 text-primary" /></div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
