import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { TextField } from '@/components/common';
import { AuthShell } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { authErrorMessage } from '@/lib/authErrors';
import { registerSchema } from '@/schemas';
import { GoogleButton } from './Login';

type Values = z.infer<typeof registerSchema>;

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(registerSchema) });

  return (
    <AuthShell title="Create your account" subtitle="Start tracking your money in minutes. Free, no card needed." footer={<>Already have an account? <Link to="/login" className="font-medium text-primary-strong hover:underline">Log in</Link></>}>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        setError('');
        try { await signUp(v.name, v.email, v.password); navigate('/dashboard', { replace: true }); } catch (e) { setError(authErrorMessage(e)); }
      })}>
        <TextField id="name" label="Full name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField id="password" label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" error={errors.password?.message} {...register('password')} />
        <TextField id="confirm" label="Confirm password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-500" {...register('agree')} />
            <span>I agree to the <Link to="/terms" className="text-primary-strong underline">Terms</Link> and <Link to="/privacy" className="text-primary-strong underline">Privacy Policy</Link>.</span>
          </label>
          {errors.agree && <p role="alert" className="mt-1 text-xs text-destructive-strong">{errors.agree.message}</p>}
        </div>
        {error && <p role="alert" className="text-sm text-destructive-strong">{error}</p>}
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />OR<span className="h-px flex-1 bg-border" /></div>
      <GoogleButton label="Sign up with Google" onError={setError} />
    </AuthShell>
  );
}
