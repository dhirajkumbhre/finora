import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import { TextField } from '@/components/common';
import { AuthShell } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { authErrorMessage } from '@/lib/authErrors';
import { forgotSchema } from '@/schemas';

type Values = z.infer<typeof forgotSchema>;

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(forgotSchema) });

  return (
    <AuthShell title="Reset your password" subtitle="We will email you a link to choose a new one." footer={<Link to="/login" className="font-medium text-primary-strong hover:underline">Back to log in</Link>}>
      {sent ? (
        <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
          <MailCheck className="h-10 w-10 text-primary-strong" aria-hidden />
          <p className="text-sm">If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder).</p>
        </div>
      ) : (
        <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
          setError('');
          try { await resetPassword(v.email); } catch (e) {
            // Do not reveal whether the email exists: only surface network/rate-limit problems.
            const code = (e as { code?: string }).code;
            if (code && code !== 'auth/user-not-found' && code !== 'auth/invalid-email') { setError(authErrorMessage(e)); return; }
          }
          setSent(true);
        })}>
          <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          {error && <p role="alert" className="text-sm text-destructive-strong">{error}</p>}
          <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
    </AuthShell>
  );
}
