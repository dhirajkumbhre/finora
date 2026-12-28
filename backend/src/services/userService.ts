import type { AuthUser, UserProfile, UserSettings } from '../types';
import { DEFAULT_ACCOUNT_ID, DEFAULT_SETTINGS } from './defaults';
import { AlreadyExistsError, type Store } from './store';

export class UserService {
  constructor(
    private store: Store,
    private now: () => Date,
  ) {}

  /**
   * Called by GET /api/auth/me. On a user's first request it creates users/{uid}, default
   * settings and one empty "Cash" account (opening balance 0, editable/deletable by the user).
   * The users/{uid} create() call acts as the lock, so concurrent first requests are safe.
   */
  async ensureUser(user: AuthUser) {
    let profile = (await this.store.getUserDoc(user.uid)) as unknown as UserProfile | null;
    if (!profile) {
      const ts = this.now().toISOString();
      const fresh: UserProfile = {
        email: user.email ?? '',
        displayName: (user.name ?? user.email?.split('@')[0] ?? 'there').slice(0, 60),
        photoURL: user.picture?.startsWith('https://') ? user.picture : '',
        onboarded: false,
        createdAt: ts,
        updatedAt: ts,
      };
      const created = await this.store.createUserDoc(user.uid, fresh as unknown as Record<string, unknown>);
      if (created) {
        await this.store.set(user.uid, 'settings', 'preferences', DEFAULT_SETTINGS as unknown as Record<string, unknown>);
        try {
          await this.store.create(user.uid, 'accounts', DEFAULT_ACCOUNT_ID, {
            userId: user.uid,
            name: 'Cash',
            type: 'cash',
            openingBalanceMinor: 0,
            currency: DEFAULT_SETTINGS.defaultCurrency,
            createdAt: ts,
            updatedAt: ts,
          });
        } catch (e) {
          if (!(e instanceof AlreadyExistsError)) throw e;
        }
      }
      profile = (await this.store.getUserDoc(user.uid)) as unknown as UserProfile;
    }
    const settings = await this.getSettings(user.uid);
    return { uid: user.uid, profile, settings };
  }

  async getSettings(uid: string): Promise<UserSettings> {
    const s = await this.store.get<UserSettings>(uid, 'settings', 'preferences');
    if (!s) return DEFAULT_SETTINGS;
    const { id: _id, ...rest } = s;
    void _id;
    return { ...DEFAULT_SETTINGS, ...rest, notifications: { ...DEFAULT_SETTINGS.notifications, ...rest.notifications } };
  }

  async updateSettings(uid: string, input: UserSettings) {
    await this.store.set(uid, 'settings', 'preferences', input as unknown as Record<string, unknown>);
    return input;
  }

  async updateProfile(uid: string, input: { displayName: string; photoURL: string; onboarded?: boolean }) {
    const patch: Record<string, unknown> = {
      displayName: input.displayName,
      photoURL: input.photoURL,
      updatedAt: this.now().toISOString(),
    };
    if (input.onboarded !== undefined) patch.onboarded = input.onboarded;
    await this.store.updateUserDoc(uid, patch);
    return (await this.store.getUserDoc(uid)) as unknown as UserProfile;
  }

  /** Permanently removes all of the user's Firestore data. The frontend then deletes the Firebase Auth user. */
  deleteAllData(uid: string) {
    return this.store.deleteAllUserData(uid);
  }
}
