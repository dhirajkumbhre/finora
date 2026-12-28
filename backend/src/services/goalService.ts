import { randomUUID } from 'crypto';
import type { Goal, UserSettings } from '../types';
import { conflict, notFound } from '../utils/errors';
import { todayInTimeZone } from '../utils/dates';
import { formatMinor } from '../utils/money';
import { goalProgressPct, milestonesCrossed } from './calculations';
import { DEFAULT_SETTINGS } from './defaults';
import type { NotificationService } from './notificationService';
import type { Store } from './store';

const withProgress = <T extends Goal>(g: T) => ({
  ...g,
  progressPct: goalProgressPct(g.currentAmountMinor, g.targetAmountMinor),
});

export class GoalService {
  constructor(
    private store: Store,
    private notifications: NotificationService,
    private now: () => Date,
  ) {}

  async list(uid: string) {
    const goals = await this.store.list<Goal>(uid, 'goals', { orderBy: ['createdAt', 'desc'] });
    return goals.map(withProgress);
  }

  async create(uid: string, input: Pick<Goal, 'name' | 'description' | 'targetAmountMinor' | 'currentAmountMinor' | 'targetDate'>) {
    const ts = this.now().toISOString();
    const done = input.currentAmountMinor >= input.targetAmountMinor;
    const doc: Goal = {
      userId: uid,
      ...input,
      status: done ? 'completed' : 'active',
      contributions: [],
      createdAt: ts,
      updatedAt: ts,
    };
    const id = await this.store.create(uid, 'goals', null, doc as unknown as Record<string, unknown>);
    return withProgress({ ...doc, id });
  }

  async update(
    uid: string,
    id: string,
    input: { name: string; description: string; targetAmountMinor: number; targetDate: string | null; status: 'active' | 'paused' },
  ) {
    const next = await this.store.mutate<Goal>(uid, 'goals', id, (cur) => {
      if (!cur) throw notFound('Goal not found');
      const { id: _id, ...rest } = cur;
      void _id;
      // Status is derived: reaching the target means "completed" regardless of what the client sends.
      const status =
        cur.currentAmountMinor >= input.targetAmountMinor ? 'completed' : input.status;
      return { ...rest, ...input, status, updatedAt: this.now().toISOString() };
    });
    return withProgress(next);
  }

  async remove(uid: string, id: string) {
    const cur = await this.store.get<Goal>(uid, 'goals', id);
    if (!cur) throw notFound('Goal not found');
    await this.store.remove(uid, 'goals', id);
  }

  /**
   * Adds a contribution atomically (read-modify-write in a Firestore transaction) and raises
   * 25/50/75/100% milestone notifications. Milestone ids are deterministic so each fires once.
   */
  async contribute(uid: string, id: string, input: { amountMinor: number; date?: string; note: string }) {
    const settings = await this.store.get<UserSettings>(uid, 'settings', 'preferences');
    const tz = settings?.timeZone ?? DEFAULT_SETTINGS.timeZone;
    const currency = settings?.defaultCurrency ?? DEFAULT_SETTINGS.defaultCurrency;
    let prev = 0;
    const next = await this.store.mutate<Goal>(uid, 'goals', id, (cur) => {
      if (!cur) throw notFound('Goal not found');
      if (cur.status === 'completed') throw conflict('This goal is already completed');
      prev = cur.currentAmountMinor;
      const { id: _id, ...rest } = cur;
      void _id;
      const current = cur.currentAmountMinor + input.amountMinor;
      return {
        ...rest,
        currentAmountMinor: current,
        status: current >= cur.targetAmountMinor ? 'completed' : cur.status,
        contributions: [
          ...cur.contributions,
          {
            id: randomUUID().replace(/-/g, ''),
            amountMinor: input.amountMinor,
            date: input.date ?? todayInTimeZone(tz, this.now()),
            note: input.note,
          },
        ].slice(-100), // keep the document small: last 100 contributions
        updatedAt: this.now().toISOString(),
      };
    });
    for (const m of milestonesCrossed(prev, next.currentAmountMinor, next.targetAmountMinor)) {
      await this.notifications.push(uid, `goal-milestone_${id}_${m}`, {
        type: 'goal-milestone',
        title: m === 100 ? `Goal reached: ${next.name}` : `${m}% of "${next.name}" saved`,
        message: `You have saved ${formatMinor(next.currentAmountMinor, currency)} of ${formatMinor(next.targetAmountMinor, currency)}.`,
        meta: { goalId: id, milestone: m },
      });
    }
    return withProgress(next);
  }
}
