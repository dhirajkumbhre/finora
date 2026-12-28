import type { Category, WithId } from '../types';
import { conflict, forbidden, notFound } from '../utils/errors';
import { isSystemCategoryId, SYSTEM_CATEGORIES } from './defaults';
import type { Store } from './store';

export class CategoryService {
  constructor(
    private store: Store,
    private now: () => Date,
  ) {}

  async list(uid: string): Promise<WithId<Category>[]> {
    const custom = await this.store.list<Category>(uid, 'categories');
    return [...SYSTEM_CATEGORIES, ...custom.map((c) => ({ ...c, isSystem: false }))];
  }

  /** Looks up a system or custom category. Returns null if it does not exist for this user. */
  async resolve(uid: string, id: string): Promise<WithId<Category> | null> {
    if (isSystemCategoryId(id)) return SYSTEM_CATEGORIES.find((c) => c.id === id) ?? null;
    return this.store.get<Category>(uid, 'categories', id);
  }

  private async assertNameFree(uid: string, name: string, type: string, exceptId?: string) {
    const all = await this.list(uid);
    const clash = all.some(
      (c) => c.id !== exceptId && c.type === type && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) throw conflict(`A ${type} category called "${name}" already exists`);
  }

  async create(uid: string, input: { name: string; type: 'income' | 'expense'; color: string }) {
    await this.assertNameFree(uid, input.name, input.type);
    const ts = this.now().toISOString();
    const doc = { userId: uid, ...input, isSystem: false, createdAt: ts, updatedAt: ts };
    const id = await this.store.create(uid, 'categories', null, doc);
    return { ...doc, id };
  }

  async update(uid: string, id: string, input: { name: string; color: string }) {
    if (isSystemCategoryId(id)) throw forbidden('System categories cannot be modified');
    const cur = await this.store.get<Category>(uid, 'categories', id);
    if (!cur) throw notFound('Category not found');
    await this.assertNameFree(uid, input.name, cur.type, id);
    const patch = { ...input, updatedAt: this.now().toISOString() };
    await this.store.update(uid, 'categories', id, patch);
    return { ...cur, ...patch };
  }

  async remove(uid: string, id: string) {
    if (isSystemCategoryId(id)) throw forbidden('System categories cannot be deleted');
    const cur = await this.store.get<Category>(uid, 'categories', id);
    if (!cur) throw notFound('Category not found');
    // A category that is still referenced must not disappear (it would orphan history).
    for (const col of ['transactions', 'budgets', 'recurringTransactions'] as const) {
      const used = await this.store.list(uid, col, { where: [['categoryId', '==', id]], limit: 1 });
      if (used.length) {
        throw conflict('This category is in use. Re-assign or delete the related records first.');
      }
    }
    await this.store.remove(uid, 'categories', id);
  }
}
