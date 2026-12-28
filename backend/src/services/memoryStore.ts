import { randomUUID } from 'crypto';
import { AlreadyExistsError, Collection, Doc, Scalar, Store, StoreQuery } from './store';

/** In-memory Store used by the automated tests. Mirrors the semantics of FirestoreStore. */
export class MemoryStore implements Store {
  private cols = new Map<string, Map<string, Doc>>();
  private users = new Map<string, Doc>();

  private bucket(uid: string, col: Collection) {
    const key = `${uid}/${col}`;
    let b = this.cols.get(key);
    if (!b) {
      b = new Map();
      this.cols.set(key, b);
    }
    return b;
  }

  async list<T extends object>(uid: string, col: Collection, q: StoreQuery = {}) {
    let rows = [...this.bucket(uid, col).entries()].map(
      ([id, d]) => ({ ...structuredClone(d), id }) as T & { id: string },
    );
    for (const [field, op, value] of q.where ?? []) {
      rows = rows.filter((r) => {
        const v = (r as Record<string, unknown>)[field] as Scalar;
        if (op === '==') return v === value;
        if (v === null || v === undefined || value === null) return false;
        return op === '>=' ? v >= value : v <= value;
      });
    }
    if (q.orderBy) {
      const [field, dir] = q.orderBy;
      rows.sort((a, b) => {
        const av = (a as Record<string, unknown>)[field] as string | number;
        const bv = (b as Record<string, unknown>)[field] as string | number;
        const c = av < bv ? -1 : av > bv ? 1 : 0;
        return dir === 'asc' ? c : -c;
      });
    }
    return q.limit ? rows.slice(0, q.limit) : rows;
  }

  async get<T extends object>(uid: string, col: Collection, id: string) {
    const d = this.bucket(uid, col).get(id);
    return d ? ({ ...structuredClone(d), id } as T & { id: string }) : null;
  }

  async create(uid: string, col: Collection, id: string | null, data: Doc) {
    const b = this.bucket(uid, col);
    const docId = id ?? randomUUID().replace(/-/g, '');
    if (b.has(docId)) throw new AlreadyExistsError();
    b.set(docId, structuredClone(data));
    return docId;
  }

  async update(uid: string, col: Collection, id: string, patch: Doc) {
    const b = this.bucket(uid, col);
    const cur = b.get(id);
    if (!cur) throw new Error('Document does not exist');
    b.set(id, { ...cur, ...structuredClone(patch) });
  }

  async set(uid: string, col: Collection, id: string, data: Doc) {
    this.bucket(uid, col).set(id, structuredClone(data));
  }

  async mutate<T extends object>(
    uid: string,
    col: Collection,
    id: string,
    fn: (current: (T & { id: string }) | null) => T,
  ) {
    const current = await this.get<T>(uid, col, id);
    const next = fn(current);
    this.bucket(uid, col).set(id, structuredClone(next) as Doc);
    return { ...structuredClone(next), id } as T & { id: string };
  }

  async remove(uid: string, col: Collection, id: string) {
    this.bucket(uid, col).delete(id);
  }

  async getUserDoc(uid: string) {
    const d = this.users.get(uid);
    return d ? structuredClone(d) : null;
  }

  async createUserDoc(uid: string, data: Doc) {
    if (this.users.has(uid)) return false;
    this.users.set(uid, structuredClone(data));
    return true;
  }

  async updateUserDoc(uid: string, patch: Doc) {
    const cur = this.users.get(uid);
    if (!cur) throw new Error('User doc does not exist');
    this.users.set(uid, { ...cur, ...structuredClone(patch) });
  }

  async deleteAllUserData(uid: string) {
    this.users.delete(uid);
    for (const key of [...this.cols.keys()]) if (key.startsWith(`${uid}/`)) this.cols.delete(key);
  }

  async listUserIds() {
    return [...this.users.keys()];
  }
}
