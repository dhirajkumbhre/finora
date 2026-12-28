import type { AppNotification, NotificationType, UserSettings } from '../types';
import { DEFAULT_SETTINGS } from './defaults';
import { AlreadyExistsError, Store } from './store';
import { notFound } from '../utils/errors';

const PREF_FOR: Record<NotificationType, keyof UserSettings['notifications']> = {
  'budget-warning': 'budgetAlerts',
  'budget-exceeded': 'budgetAlerts',
  'goal-milestone': 'goalMilestones',
  'recurring-upcoming': 'recurringReminders',
};

export class NotificationService {
  constructor(
    private store: Store,
    private now: () => Date,
  ) {}

  /**
   * Creates a notification with a DETERMINISTIC id (e.g. "budget-warning_<budgetId>").
   * Creating an id that already exists fails, so the same event can never notify twice,
   * even if two requests race. Returns true only when a new notification was created.
   * Respects the user's notification preferences.
   */
  async push(
    uid: string,
    key: string,
    n: Pick<AppNotification, 'type' | 'title' | 'message' | 'meta'>,
  ): Promise<boolean> {
    const prefs = await this.store.get<UserSettings>(uid, 'settings', 'preferences');
    const enabled = (prefs?.notifications ?? DEFAULT_SETTINGS.notifications)[PREF_FOR[n.type]];
    if (!enabled) return false;
    try {
      await this.store.create(uid, 'notifications', key, {
        userId: uid,
        ...n,
        read: false,
        createdAt: this.now().toISOString(),
      });
      return true;
    } catch (err) {
      if (err instanceof AlreadyExistsError) return false;
      throw err;
    }
  }

  async list(uid: string) {
    const items = await this.store.list<AppNotification>(uid, 'notifications', {
      orderBy: ['createdAt', 'desc'],
      limit: 100,
    });
    return { items, unreadCount: items.filter((i) => !i.read).length };
  }

  async markRead(uid: string, id: string) {
    const n = await this.store.get<AppNotification>(uid, 'notifications', id);
    if (!n) throw notFound('Notification not found');
    if (!n.read) await this.store.update(uid, 'notifications', id, { read: true });
    return { ...n, read: true };
  }

  async markAllRead(uid: string) {
    const unread = await this.store.list<AppNotification>(uid, 'notifications', {
      where: [['read', '==', false]],
      limit: 500,
    });
    await Promise.all(unread.map((n) => this.store.update(uid, 'notifications', n.id, { read: true })));
    return { updated: unread.length };
  }

  async remove(uid: string, id: string) {
    const n = await this.store.get(uid, 'notifications', id);
    if (!n) throw notFound('Notification not found');
    await this.store.remove(uid, 'notifications', id);
  }
}
