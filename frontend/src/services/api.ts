import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';

export const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api',
  timeout: 30_000, // Render free instances can take a while to wake up
});

// Every request carries the current Firebase ID token (the SDK refreshes it automatically).
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser;
  if (user) config.headers.Authorization = `Bearer ${await user.getIdToken()}`;
  return config;
});

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean };

// On 401: force-refresh the token once and retry; if the backend still refuses, sign out.
api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const config = error.config as Retryable | undefined;
    if (error.response?.status === 401 && auth.currentUser && config && !config._retried) {
      config._retried = true;
      try {
        config.headers.Authorization = `Bearer ${await auth.currentUser.getIdToken(true)}`;
        return await api.request(config);
      } catch {
        await signOut(auth);
      }
    }
    return Promise.reject(error);
  },
);

interface ApiErrorBody { error?: { message?: string; details?: { path: string; message: string }[] } }

/** Turns any thrown value into a message that is safe to show in a toast. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    const first = body?.error?.details?.[0];
    if (first) return `${first.path ? first.path + ': ' : ''}${first.message}`;
    if (body?.error?.message) return body.error.message;
    if (err.code === 'ECONNABORTED' || !err.response) return 'Cannot reach the server. Please check your connection and try again.';
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}
