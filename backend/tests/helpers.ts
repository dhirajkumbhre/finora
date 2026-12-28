import { loadEnv } from '../src/config/env';
import type { TokenVerifier } from '../src/config/firebase';
import { MemoryStore } from '../src/services/memoryStore';
import { createServices } from '../src/services';
import { unauthorized } from '../src/utils/errors';

/** Tokens look like "token-<uid>"; anything else is rejected like an invalid Firebase token. */
export const fakeVerifier: TokenVerifier = {
  async verify(token) {
    const m = token.match(/^token-([a-z0-9]+)$/);
    if (!m) throw unauthorized('bad token');
    return { uid: m[1], email: `${m[1]}@example.com`, name: m[1] };
  },
};

export const testEnv = () =>
  loadEnv({ NODE_ENV: 'test', CORS_ORIGINS: 'http://localhost:5173', CRON_SECRET: 'test-secret-1234567' } as NodeJS.ProcessEnv);

/** Fixed clock: 15 June 2026, 10:00 UTC. */
export const FIXED_NOW = new Date('2026-06-15T10:00:00Z');

export function makeServices(now: () => Date = () => FIXED_NOW) {
  const store = new MemoryStore();
  return { store, services: createServices(store, now) };
}

export const bearer = (uid: string) => ({ Authorization: `Bearer token-${uid}` });

export const validTx = (over: Record<string, unknown> = {}) => ({
  title: 'Lunch',
  amountMinor: 25050,
  type: 'expense',
  categoryId: 'sys_exp_food',
  accountId: 'acc_cash',
  date: '2026-06-10',
  ...over,
});
