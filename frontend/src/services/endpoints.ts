import { api } from './api';
import type {
  Account, AppNotification, Budget, Category, Goal, Me, MonthlyReport, Overview,
  RecurringTransaction, Transaction, TransactionListMeta, UserProfile, UserSettings,
} from '@/types';

const unwrap = <T>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

export interface TxQuery {
  from?: string; to?: string; type?: string; categoryId?: string; accountId?: string; search?: string;
  sortBy?: string; sortDir?: string; page?: number; pageSize?: number;
}
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined));

export const Api = {
  me: () => unwrap<Me>(api.get('/auth/me')),
  updateProfile: (b: { displayName: string; photoURL: string; onboarded?: boolean }) => unwrap<UserProfile>(api.put('/auth/profile', b)),
  updateSettings: (b: UserSettings) => unwrap<UserSettings>(api.put('/settings', b)),
  deleteMe: () => api.delete('/auth/me'),

  transactions: (q: TxQuery) =>
    api.get('/transactions', { params: clean(q) }).then((r) => ({ items: r.data.data as Transaction[], meta: r.data.meta as TransactionListMeta })),
  createTransaction: (b: unknown) => unwrap<Transaction>(api.post('/transactions', b)),
  updateTransaction: (id: string, b: unknown) => unwrap<Transaction>(api.put(`/transactions/${id}`, b)),
  deleteTransaction: (id: string) => api.delete(`/transactions/${id}`),
  getTransaction: (id: string) => unwrap<Transaction>(api.get(`/transactions/${id}`)),

  categories: () => unwrap<Category[]>(api.get('/categories')),
  createCategory: (b: unknown) => unwrap<Category>(api.post('/categories', b)),
  updateCategory: (id: string, b: unknown) => unwrap<Category>(api.put(`/categories/${id}`, b)),
  deleteCategory: (id: string) => api.delete(`/categories/${id}`),

  accounts: () => api.get('/accounts').then((r) => ({ items: r.data.data as Account[], totalBalanceMinor: r.data.meta.totalBalanceMinor as number })),
  createAccount: (b: unknown) => unwrap<Account>(api.post('/accounts', b)),
  updateAccount: (id: string, b: unknown) => unwrap<Account>(api.put(`/accounts/${id}`, b)),
  deleteAccount: (id: string) => api.delete(`/accounts/${id}`),

  budgets: (month: string) => unwrap<Budget[]>(api.get('/budgets', { params: { month } })),
  createBudget: (b: unknown) => unwrap<Budget>(api.post('/budgets', b)),
  updateBudget: (id: string, b: unknown) => unwrap<Budget>(api.put(`/budgets/${id}`, b)),
  deleteBudget: (id: string) => api.delete(`/budgets/${id}`),

  goals: () => unwrap<Goal[]>(api.get('/goals')),
  createGoal: (b: unknown) => unwrap<Goal>(api.post('/goals', b)),
  updateGoal: (id: string, b: unknown) => unwrap<Goal>(api.put(`/goals/${id}`, b)),
  contribute: (id: string, b: unknown) => unwrap<Goal>(api.post(`/goals/${id}/contributions`, b)),
  deleteGoal: (id: string) => api.delete(`/goals/${id}`),

  recurring: () => unwrap<RecurringTransaction[]>(api.get('/recurring')),
  createRecurring: (b: unknown) => unwrap<RecurringTransaction>(api.post('/recurring', b)),
  updateRecurring: (id: string, b: unknown) => unwrap<RecurringTransaction>(api.put(`/recurring/${id}`, b)),
  setRecurringStatus: (id: string, action: 'pause' | 'resume') => unwrap<RecurringTransaction>(api.post(`/recurring/${id}/${action}`)),
  deleteRecurring: (id: string) => api.delete(`/recurring/${id}`),
  processRecurring: () => unwrap<{ created: number }>(api.post('/recurring/process')),

  notifications: () => api.get('/notifications').then((r) => ({ items: r.data.data as AppNotification[], unreadCount: r.data.meta.unreadCount as number })),
  markRead: (id: string) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
  deleteNotification: (id: string) => api.delete(`/notifications/${id}`),

  overview: (from: string, to: string) => unwrap<Overview>(api.get('/reports/overview', { params: { from, to } })),
  monthly: (year: number) => unwrap<MonthlyReport>(api.get('/reports/monthly', { params: { year } })),
  exportCsv: async (from: string, to: string) =>
    (await api.get('/reports/export.csv', { params: { from, to }, responseType: 'blob' })).data as Blob,
};
