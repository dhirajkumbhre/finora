import { timingSafeEqual } from 'crypto';
import { Router, type RequestHandler } from 'express';
import type { TokenVerifier } from '../config/firebase';
import type { Env } from '../config/env';
import { createControllers } from '../controllers';
import {
  asyncHandler,
  authLimiter,
  destructiveLimiter,
  requireAuth,
  sensitiveLimiter,
  validate,
} from '../middleware';
import type { Services } from '../services';
import { unauthorized } from '../utils/errors';
import * as v from '../validators';

/** Constant-time comparison for the cron secret. */
const cronAuth =
  (secret: string | null): RequestHandler =>
  (req, _res, next) => {
    const given = Buffer.from(String(req.headers['x-cron-secret'] ?? ''));
    const expected = Buffer.from(secret ?? '');
    if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return next(unauthorized('Invalid cron secret'));
    }
    next();
  };

export function buildRoutes(deps: { services: Services; verifier: TokenVerifier; env: Env }) {
  const c = createControllers(deps.services);
  const r = Router();
  const h = asyncHandler;

  // Scheduler endpoint: NOT behind Firebase auth, only reachable with the shared secret.
  if (deps.env.cronSecret) {
    r.post('/internal/recurring/run', sensitiveLimiter, cronAuth(deps.env.cronSecret), h(c.recurring.runAll));
  }

  // Everything below requires a valid Firebase ID token. The uid comes from the token only.
  r.use(requireAuth(deps.verifier));

  r.get('/auth/me', authLimiter, h(c.auth.me));
  r.put('/auth/profile', validate({ body: v.profileInput }), h(c.auth.updateProfile));
  r.get('/settings', h(c.auth.getSettings));
  r.put('/settings', validate({ body: v.settingsInput }), h(c.auth.updateSettings));
  r.delete('/auth/me', destructiveLimiter, h(c.auth.deleteMe));

  r.get('/transactions', validate({ query: v.transactionListQuery }), h(c.transactions.list));
  r.post('/transactions', validate({ body: v.transactionInput }), h(c.transactions.create));
  r.get('/transactions/:id', validate({ params: v.idParams }), h(c.transactions.get));
  r.put('/transactions/:id', validate({ params: v.idParams, body: v.transactionInput }), h(c.transactions.update));
  r.delete('/transactions/:id', validate({ params: v.idParams }), h(c.transactions.remove));

  r.get('/categories', h(c.categories.list));
  r.post('/categories', validate({ body: v.categoryCreateInput }), h(c.categories.create));
  r.put('/categories/:id', validate({ params: v.idParams, body: v.categoryUpdateInput }), h(c.categories.update));
  r.delete('/categories/:id', validate({ params: v.idParams }), h(c.categories.remove));

  r.get('/accounts', h(c.accounts.list));
  r.post('/accounts', validate({ body: v.accountInput }), h(c.accounts.create));
  r.put('/accounts/:id', validate({ params: v.idParams, body: v.accountInput }), h(c.accounts.update));
  r.delete('/accounts/:id', validate({ params: v.idParams }), h(c.accounts.remove));

  r.get('/budgets', validate({ query: v.budgetListQuery }), h(c.budgets.list));
  r.post('/budgets', validate({ body: v.budgetInput }), h(c.budgets.create));
  r.put('/budgets/:id', validate({ params: v.idParams, body: v.budgetInput }), h(c.budgets.update));
  r.delete('/budgets/:id', validate({ params: v.idParams }), h(c.budgets.remove));

  r.get('/goals', h(c.goals.list));
  r.post('/goals', validate({ body: v.goalCreateInput }), h(c.goals.create));
  r.put('/goals/:id', validate({ params: v.idParams, body: v.goalUpdateInput }), h(c.goals.update));
  r.post('/goals/:id/contributions', validate({ params: v.idParams, body: v.contributionInput }), h(c.goals.contribute));
  r.delete('/goals/:id', validate({ params: v.idParams }), h(c.goals.remove));

  r.get('/recurring', h(c.recurring.list));
  r.post('/recurring', validate({ body: v.recurringInput }), h(c.recurring.create));
  r.post('/recurring/process', sensitiveLimiter, h(c.recurring.process));
  r.put('/recurring/:id', validate({ params: v.idParams, body: v.recurringInput }), h(c.recurring.update));
  r.post('/recurring/:id/pause', validate({ params: v.idParams }), h(c.recurring.pause));
  r.post('/recurring/:id/resume', validate({ params: v.idParams }), h(c.recurring.resume));
  r.delete('/recurring/:id', validate({ params: v.idParams }), h(c.recurring.remove));

  r.get('/notifications', h(c.notifications.list));
  r.post('/notifications/read-all', h(c.notifications.markAllRead));
  r.post('/notifications/:id/read', validate({ params: v.idParams }), h(c.notifications.markRead));
  r.delete('/notifications/:id', validate({ params: v.idParams }), h(c.notifications.remove));

  r.get('/reports/overview', validate({ query: v.rangeQuery }), h(c.reports.overview));
  r.get('/reports/monthly', validate({ query: v.monthlyReportQuery }), h(c.reports.monthly));
  r.get('/reports/categories', validate({ query: v.categoryReportQuery }), h(c.reports.categories));
  r.get('/reports/export.csv', sensitiveLimiter, validate({ query: v.rangeQuery }), h(c.reports.exportCsv));

  return r;
}
