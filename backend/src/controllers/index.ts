import type { Request, Response } from 'express';
import type { Services } from '../services';
import { getValid, uidOf } from '../middleware';
import type { RecurringInput, RangeQuery, TransactionInput, TransactionListQuery } from '../validators';

/**
 * Thin HTTP layer: read the validated input, take the uid from the verified token (uidOf),
 * call a service, wrap the result as { data, meta? }. All business rules live in services.
 */
type Id = { id: string };
const send = (res: Response, data: unknown, meta?: unknown, status = 200) =>
  res.status(status).json(meta === undefined ? { data } : { data, meta });

export function createControllers(s: Services) {
  return {
    auth: {
      me: async (req: Request, res: Response) => send(res, await s.users.ensureUser(req.user!)),
      updateProfile: async (req: Request, res: Response) =>
        send(res, await s.users.updateProfile(uidOf(req), getValid(req, 'body'))),
      getSettings: async (req: Request, res: Response) => send(res, await s.users.getSettings(uidOf(req))),
      updateSettings: async (req: Request, res: Response) =>
        send(res, await s.users.updateSettings(uidOf(req), getValid(req, 'body'))),
      deleteMe: async (req: Request, res: Response) => {
        await s.users.deleteAllData(uidOf(req));
        res.status(204).end();
      },
    },

    transactions: {
      list: async (req: Request, res: Response) => {
        const { items, meta } = await s.transactions.list(uidOf(req), getValid<TransactionListQuery>(req, 'query'));
        send(res, items, meta);
      },
      get: async (req: Request, res: Response) =>
        send(res, await s.transactions.get(uidOf(req), getValid<Id>(req, 'params').id)),
      create: async (req: Request, res: Response) =>
        send(res, await s.transactions.create(uidOf(req), getValid<TransactionInput>(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.transactions.update(uidOf(req), getValid<Id>(req, 'params').id, getValid<TransactionInput>(req, 'body'))),
      remove: async (req: Request, res: Response) => {
        await s.transactions.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    categories: {
      list: async (req: Request, res: Response) => send(res, await s.categories.list(uidOf(req))),
      create: async (req: Request, res: Response) =>
        send(res, await s.categories.create(uidOf(req), getValid(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.categories.update(uidOf(req), getValid<Id>(req, 'params').id, getValid(req, 'body'))),
      remove: async (req: Request, res: Response) => {
        await s.categories.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    accounts: {
      list: async (req: Request, res: Response) => {
        const { items, totalBalanceMinor } = await s.accounts.list(uidOf(req));
        send(res, items, { totalBalanceMinor });
      },
      create: async (req: Request, res: Response) =>
        send(res, await s.accounts.create(uidOf(req), getValid(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.accounts.update(uidOf(req), getValid<Id>(req, 'params').id, getValid(req, 'body'))),
      remove: async (req: Request, res: Response) => {
        await s.accounts.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    budgets: {
      list: async (req: Request, res: Response) => {
        const { items, overall } = await s.budgets.list(uidOf(req), getValid<{ month: string }>(req, 'query').month);
        send(res, items, { overall });
      },
      create: async (req: Request, res: Response) =>
        send(res, await s.budgets.create(uidOf(req), getValid(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.budgets.update(uidOf(req), getValid<Id>(req, 'params').id, getValid(req, 'body'))),
      remove: async (req: Request, res: Response) => {
        await s.budgets.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    goals: {
      list: async (req: Request, res: Response) => send(res, await s.goals.list(uidOf(req))),
      create: async (req: Request, res: Response) =>
        send(res, await s.goals.create(uidOf(req), getValid(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.goals.update(uidOf(req), getValid<Id>(req, 'params').id, getValid(req, 'body'))),
      contribute: async (req: Request, res: Response) =>
        send(res, await s.goals.contribute(uidOf(req), getValid<Id>(req, 'params').id, getValid(req, 'body')), undefined, 201),
      remove: async (req: Request, res: Response) => {
        await s.goals.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    recurring: {
      list: async (req: Request, res: Response) => send(res, await s.recurring.list(uidOf(req))),
      create: async (req: Request, res: Response) =>
        send(res, await s.recurring.create(uidOf(req), getValid<RecurringInput>(req, 'body')), undefined, 201),
      update: async (req: Request, res: Response) =>
        send(res, await s.recurring.update(uidOf(req), getValid<Id>(req, 'params').id, getValid<RecurringInput>(req, 'body'))),
      pause: async (req: Request, res: Response) =>
        send(res, await s.recurring.setStatus(uidOf(req), getValid<Id>(req, 'params').id, 'paused')),
      resume: async (req: Request, res: Response) =>
        send(res, await s.recurring.setStatus(uidOf(req), getValid<Id>(req, 'params').id, 'active')),
      remove: async (req: Request, res: Response) => {
        await s.recurring.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
      process: async (req: Request, res: Response) => send(res, await s.recurring.processDue(uidOf(req))),
      /** Called by an external scheduler; protected by CRON_SECRET in the route. */
      runAll: async (_req: Request, res: Response) => send(res, await s.recurring.processAllUsers()),
    },

    notifications: {
      list: async (req: Request, res: Response) => {
        const { items, unreadCount } = await s.notifications.list(uidOf(req));
        send(res, items, { unreadCount });
      },
      markRead: async (req: Request, res: Response) =>
        send(res, await s.notifications.markRead(uidOf(req), getValid<Id>(req, 'params').id)),
      markAllRead: async (req: Request, res: Response) => send(res, await s.notifications.markAllRead(uidOf(req))),
      remove: async (req: Request, res: Response) => {
        await s.notifications.remove(uidOf(req), getValid<Id>(req, 'params').id);
        res.status(204).end();
      },
    },

    reports: {
      overview: async (req: Request, res: Response) => {
        const q = getValid<RangeQuery>(req, 'query');
        send(res, await s.reports.overview(uidOf(req), q.from, q.to));
      },
      monthly: async (req: Request, res: Response) =>
        send(res, await s.reports.monthly(uidOf(req), getValid<{ year: number }>(req, 'query').year)),
      categories: async (req: Request, res: Response) => {
        const q = getValid<RangeQuery & { type: 'income' | 'expense' }>(req, 'query');
        send(res, await s.reports.categoryReport(uidOf(req), q.from, q.to, q.type));
      },
      exportCsv: async (req: Request, res: Response) => {
        const q = getValid<RangeQuery>(req, 'query');
        const csv = await s.reports.exportCsv(uidOf(req), q.from, q.to);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="finora-${q.from}_to_${q.to}.csv"`);
        res.setHeader('Cache-Control', 'no-store');
        res.send('﻿' + csv); // BOM so Excel reads UTF-8 (₹, accents) correctly
      },
    },
  };
}
