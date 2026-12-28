import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { TextField } from '@/components/common';
import { AuthShell } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { firebaseConfigured } from '@/lib/firebase';
import { authErrorMessage } from '@/lib/authErrors';
import { loginSchema } from '@/schemas';
import type { z } from 'zod';

type Values = z.infer<typeof loginSchema>;

export function GoogleButton({ onError, label }: { onError: (m: string) => void; label: string }) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" className="w-full" disabled={busy} onClick={async () => {
      setBusy(true);
      try { await signInWithGoogle(); } catch (e) { onError(authErrorMessage(e)); } finally { setBusy(false); }
    }}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z" /><path fill="#34A853" d="M12 24c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.6 14.7a7.2 7.2 0 0 1 0-4.6v-3H1.8a12 12 0 0 0 0 10.6l3.8-3z" /><path fill="#EA4335" d="M12 4.8c1.7 0 3.2.6 4.4 1.7l3.3-3.3A12 12 0 0 0 1.8 7.1l3.8 3C6.5 6.8 9 4.8 12 4.8z" /></svg>
      {label}
    </Button>
  );
}

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard';
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your finances." footer={<>New to Finora? <Link to="/register" className="font-medium text-primary-strong hover:underline">Create an account</Link></>}>
      {!firebaseConfigured && <p role="alert" className="mb-4 rounded-lg bg-warning/15 p-3 text-sm text-warning-strong">Firebase is not configured. Copy <code>.env.example</code> to <code>.env</code> and fill in your Firebase web app values.</p>}
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError('');
        try { await signIn(v.email, v.password); navigate(from, { replace: true }); } catch (e) { setError(authErrorMessage(e)); }
      })}>
        <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField id="password" label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <div className="text-right"><Link to="/forgot-password" className="text-sm text-primary-strong hover:underline">Forgot password?</Link></div>
        {error && <p role="alert" className="text-sm text-destructive-strong">{error}</p>}
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Log in'}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />OR<span className="h-px flex-1 bg-border" /></div>
      <GoogleButton label="Continue with Google" onError={setError} />
    </AuthShell>
  );
}
