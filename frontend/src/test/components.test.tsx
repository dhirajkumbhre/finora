import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, EmptyState } from '@/components/common';
import { StatCard } from '@/components/dashboard/StatCard';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Progress } from '@/components/ui/misc';

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.value }));

describe('ProtectedRoute', () => {
  const renderAt = () => render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/dashboard" element={<ProtectedRoute><p>Secret dashboard</p></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );

  beforeEach(() => { auth.value = { user: null, me: null, loading: false, bootstrapError: null, retryBootstrap: vi.fn(), logout: vi.fn() }; });

  it('redirects signed-out visitors to /login', () => {
    renderAt();
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });
  it('renders the page for a signed-in user with a loaded profile', () => {
    auth.value = { ...auth.value, user: { uid: 'u1' }, me: { uid: 'u1' } };
    renderAt();
    expect(screen.getByText('Secret dashboard')).toBeInTheDocument();
  });
  it('shows a retry state when the backend profile could not be loaded', async () => {
    const retry = vi.fn();
    auth.value = { ...auth.value, user: { uid: 'u1' }, bootstrapError: 'server asleep', retryBootstrap: retry };
    renderAt();
    expect(screen.getByRole('alert')).toHaveTextContent('server asleep');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(retry).toHaveBeenCalled();
  });
});

describe('ConfirmDialog', () => {
  it('calls onConfirm only after the user confirms', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmDialog open onOpenChange={() => undefined} title="Delete it?" description="Gone forever" onConfirm={onConfirm} />);
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it('cancel closes without confirming', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(<ConfirmDialog open onOpenChange={onOpenChange} title="Delete it?" description="x" onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('presentational components', () => {
  it('Progress exposes an accessible value and clamps to 100', () => {
    render(<Progress value={140} label="Food budget used" tone="danger" />);
    const bar = screen.getByRole('progressbar', { name: 'Food budget used' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });
  it('StatCard shows label and value', () => {
    render(<StatCard label="Total balance" value="₹1,25,000.00" icon={Wallet} />);
    expect(screen.getByText('Total balance')).toBeInTheDocument();
    expect(screen.getByText('₹1,25,000.00')).toBeInTheDocument();
  });
  it('EmptyState renders its call to action', () => {
    render(<EmptyState icon={Wallet} title="No transactions" description="Add your first one" action={<button>Add transaction</button>} />);
    expect(screen.getByRole('button', { name: 'Add transaction' })).toBeInTheDocument();
  });
});
