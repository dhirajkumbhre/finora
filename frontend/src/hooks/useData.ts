import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { errorMessage } from '@/services/api';
import { Api, type TxQuery } from '@/services/endpoints';
import { formatMoney } from '@/utils/money';
import { formatDisplayDate } from '@/utils/date';

/** Queries only run for a signed-in user; keys include the uid so caches never cross accounts. */
function useUid() {
  return useAuth().user?.uid ?? 'anon';
}

const opts = (uid: string) => ({ enabled: uid !== 'anon', staleTime: 30_000 });

export const useAccounts = () => { const uid = useUid(); return useQuery({ queryKey: [uid, 'accounts'], queryFn: Api.accounts, ...opts(uid) }); };
export const useCategories = () => { const uid = useUid(); return useQuery({ queryKey: [uid, 'categories'], queryFn: Api.categories, ...opts(uid), staleTime: 300_000 }); };
export const useTransactions = (q: TxQuery) => {
  const uid = useUid();
  return useQuery({ queryKey: [uid, 'transactions', q], queryFn: () => Api.transactions(q), placeholderData: keepPreviousData, ...opts(uid) });
};
export const useTransaction = (id: string | undefined) => {
  const uid = useUid();
  return useQuery({ queryKey: [uid, 'transaction', id], queryFn: () => Api.getTransaction(id!), enabled: !!id && uid !== 'anon' });
};
export const useBudgets = (month: string) => { const uid = useUid(); return useQuery({ queryKey: [uid, 'budgets', month], queryFn: () => Api.budgets(month), ...opts(uid) }); };
export const useGoals = () => { const uid = useUid(); return useQuery({ queryKey: [uid, 'goals'], queryFn: Api.goals, ...opts(uid) }); };
export const useRecurring = () => { const uid = useUid(); return useQuery({ queryKey: [uid, 'recurring'], queryFn: Api.recurring, ...opts(uid) }); };
export const useNotifications = () => {
  const uid = useUid();
  return useQuery({ queryKey: [uid, 'notifications'], queryFn: Api.notifications, refetchInterval: 120_000, ...opts(uid) });
};

export const useOverview = (from: string, to: string) => {
  const uid = useUid();
  return useQuery({ queryKey: [uid, 'overview', from, to], queryFn: () => Api.overview(from, to), placeholderData: keepPreviousData, ...opts(uid) });
};
export const useMonthly = (year: number) => { const uid = useUid(); return useQuery({ queryKey: [uid, 'monthly', year], queryFn: () => Api.monthly(year), ...opts(uid) }); };

/**
 * Mutation wrapper: toasts success/failure and refetches everything for the current user.
 * One transaction can change balances, budgets, notifications and reports at once, so a broad
 * invalidation is simpler and safer than tracking each dependency by hand.
 */
export function useAppMutation<TVars, TData = unknown>(fn: (vars: TVars) => Promise<TData>, successMessage?: string, onDone?: (d: TData) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.invalidateQueries();
      if (successMessage) toast.success(successMessage);
      onDone?.(data);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
}

/** Formatters bound to the signed-in user's currency and date-format settings. */
export function useFormat() {
  const settings = useAuth().me?.settings;
  const currency = settings?.defaultCurrency ?? 'INR';
  const pattern = settings?.dateFormat ?? 'dd/MM/yyyy';
  return {
    currency,
    money: (minor: number, cur: string = currency) => formatMoney(minor, cur),
    date: (d: string) => formatDisplayDate(d, pattern),
  };
}
