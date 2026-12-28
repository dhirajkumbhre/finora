import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorState, FullPageSpinner } from '@/components/common';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Gate for every signed-in page. This is a UX convenience only: the real protection is the
 * backend, which verifies the Firebase ID token and ownership on every API request.
 */
export function ProtectedRoute({ children }: { children?: React.ReactNode }) {
  const { user, me, loading, bootstrapError, retryBootstrap, logout } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (bootstrapError || !me) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <div className="w-full space-y-3">
          <ErrorState message={bootstrapError ?? 'Could not load your profile.'} onRetry={retryBootstrap} />
          <button className="mx-auto block text-sm text-muted-foreground underline" onClick={() => void logout()}>Sign out</button>
        </div>
      </div>
    );
  }
  return <>{children ?? <Outlet />}</>;
}

/** Login/register pages bounce signed-in users to the dashboard. */
export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return user ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}
