import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader, Field } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAppMutation } from '@/hooks/useData';
import { authErrorMessage } from '@/lib/authErrors';
import { errorMessage } from '@/services/api';
import { Api } from '@/services/endpoints';
import type { UserSettings } from '@/types';

const TIMEZONES = ['Asia/Kolkata', 'UTC', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney'];

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-4 py-2 text-sm">
      <span>{label}</span>
      <input id={id} type="checkbox" role="switch" className="h-5 w-5 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export default function Settings() {
  const { me, setSettings, user, resetPassword, deleteAccount, logout } = useAuth();
  const { setTheme } = useTheme();
  const [s, setS] = useState<UserSettings>(me!.settings);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const usesPassword = user?.providerData[0]?.providerId === 'password';
  const dirty = JSON.stringify(s) !== JSON.stringify(me!.settings);
  const zones = TIMEZONES.includes(s.timeZone) ? TIMEZONES : [s.timeZone, ...TIMEZONES];

  const save = useAppMutation<UserSettings, UserSettings>((v) => Api.updateSettings(v), 'Settings saved', (saved) => { setSettings(saved); setTheme(saved.theme); });

  async function onDelete() {
    setDeleting(true);
    try {
      await deleteAccount(password);
      toast.success('Your account and data were deleted');
    } catch (e) {
      toast.error(user && e instanceof Error && 'code' in e ? authErrorMessage(e) : errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" description="Preferences are stored with your account and apply on every device." />
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardHeader><CardTitle>Preferences</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default currency" htmlFor="s-cur" hint="Amounts are stored in minor units; this controls how they are shown.">
                <Select id="s-cur" value={s.defaultCurrency} onChange={(e) => setS({ ...s, defaultCurrency: e.target.value as UserSettings['defaultCurrency'] })}>
                  {['INR', 'USD', 'EUR', 'GBP'].map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Time zone" htmlFor="s-tz" hint="Decides what “today” means for recurring transactions.">
                <Select id="s-tz" value={s.timeZone} onChange={(e) => setS({ ...s, timeZone: e.target.value })}>{zones.map((z) => <option key={z}>{z}</option>)}</Select>
              </Field>
              <Field label="Date format" htmlFor="s-df">
                <Select id="s-df" value={s.dateFormat} onChange={(e) => setS({ ...s, dateFormat: e.target.value as UserSettings['dateFormat'] })}>
                  {['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'].map((f) => <option key={f}>{f}</option>)}
                </Select>
              </Field>
              <Field label="Theme" htmlFor="s-theme">
                <Select id="s-theme" value={s.theme} onChange={(e) => setS({ ...s, theme: e.target.value as UserSettings['theme'] })}>
                  <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
                </Select>
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Choose which in-app notifications you receive.</CardDescription></CardHeader>
          <CardContent className="divide-y divide-border">
            <Toggle id="n-budget" label="Budget alerts (80% used and over budget)" checked={s.notifications.budgetAlerts} onChange={(v) => setS({ ...s, notifications: { ...s.notifications, budgetAlerts: v } })} />
            <Toggle id="n-goal" label="Savings goal milestones" checked={s.notifications.goalMilestones} onChange={(v) => setS({ ...s, notifications: { ...s.notifications, goalMilestones: v } })} />
            <Toggle id="n-rec" label="Upcoming recurring payments" checked={s.notifications.recurringReminders} onChange={(v) => setS({ ...s, notifications: { ...s.notifications, recurringReminders: v } })} />
          </CardContent>
        </Card>
        <div className="flex justify-end"><Button disabled={!dirty || save.isPending} onClick={() => save.mutate(s)}>{save.isPending ? 'Saving…' : 'Save settings'}</Button></div>

        <Card>
          <CardHeader><CardTitle>Account</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {usesPassword && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm">Change your password via an emailed reset link.</p>
                <Button variant="outline" onClick={async () => { try { await resetPassword(me!.profile.email); toast.success('Password reset email sent'); } catch (e) { toast.error(authErrorMessage(e)); } }}>Send reset email</Button>
              </div>
            )}
            <div className="flex items-center justify-between gap-3"><p className="text-sm">Sign out on this device.</p><Button variant="outline" onClick={() => void logout()}>Log out</Button></div>
          </CardContent>
        </Card>

        <Card className="border-destructive/40">
          <CardHeader><CardTitle className="text-destructive-strong">Danger zone</CardTitle><CardDescription>Permanently delete your account and every transaction, budget, goal and setting. This cannot be undone.</CardDescription></CardHeader>
          <CardContent><Button variant="destructive" onClick={() => setConfirmDelete(true)}>Delete my account</Button></CardContent>
        </Card>
      </div>

      <Dialog open={confirmDelete} onOpenChange={(o) => { if (!deleting) { setConfirmDelete(o); if (!o) setPassword(''); } }}>
        <DialogContent title="Delete your account?" description="All of your data will be erased permanently. This cannot be undone." className="max-w-md">
          {usesPassword ? (
            <div className="mt-2 space-y-1.5">
              <label htmlFor="del-pw" className="text-sm font-medium">Enter your password to confirm</label>
              <Input id="del-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          ) : <p className="mt-2 text-sm text-muted-foreground">You will be asked to confirm with Google.</p>}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" disabled={deleting || (usesPassword && !password)} onClick={onDelete}>{deleting ? 'Deleting…' : 'Delete everything'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
