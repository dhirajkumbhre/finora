import type { Firestore, Query } from 'firebase-admin/firestore';
import { AlreadyExistsError, Collection, Doc, Store, StoreQuery } from './store';

const ALREADY_EXISTS = 6; // gRPC status code

/** Production Store backed by Cloud Firestore through the Admin SDK. */
export class FirestoreStore implements Store {
  constructor(private readonly db: Firestore) {}

  private userRef(uid: string) {
    return this.db.collection('users').doc(uid);
  }

  private col(uid: string, col: Collection) {
    return this.userRef(uid).collection(col);
  }

  async list<T extends object>(uid: string, col: Collection, q: StoreQuery = {}) {
    let ref: Query = this.col(uid, col);
    for (const [field, op, value] of q.where ?? []) ref = ref.where(field, op, value);
    if (q.orderBy) ref = ref.orderBy(q.orderBy[0], q.orderBy[1]);
    if (q.limit) ref = ref.limit(q.limit);
    const snap = await ref.get();
    // id is spread last so a stored field called "id" can never override the document id.
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as unknown as T & { id: string });
  }

  async get<T extends object>(uid: string, col: Collection, id: string) {
    const snap = await this.col(uid, col).doc(id).get();
    return snap.exists ? ({ ...snap.data(), id: snap.id } as unknown as T & { id: string }) : null;
  }

  async create(uid: string, col: Collection, id: string | null, data: Doc) {
    const ref = id ? this.col(uid, col).doc(id) : this.col(uid, col).doc();
    try {
      await ref.create(data);
    } catch (err) {
      const e = err as { code?: number; message?: string };
      if (e.code === ALREADY_EXISTS || /ALREADY_EXISTS/.test(e.message ?? '')) {
        throw new AlreadyExistsError();
      }
      throw err;
    }
    return ref.id;
  }

  async update(uid: string, col: Collection, id: string, patch: Doc) {
    await this.col(uid, col).doc(id).update(patch);
  }

  async set(uid: string, col: Collection, id: string, data: Doc) {
    await this.col(uid, col).doc(id).set(data);
  }

  async mutate<T extends object>(
    uid: string,
    col: Collection,
    id: string,
    fn: (current: (T & { id: string }) | null) => T,
  ) {
    const ref = this.col(uid, col).doc(id);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists
        ? ({ ...snap.data(), id: snap.id } as unknown as T & { id: string })
        : null;
      const next = fn(current);
      tx.set(ref, next as unknown as Doc);
      return { ...next, id } as T & { id: string };
    });
  }

  async remove(uid: string, col: Collection, id: string) {
    await this.col(uid, col).doc(id).delete();
  }

  async getUserDoc(uid: string) {
    const snap = await this.userRef(uid).get();
    return snap.exists ? (snap.data() as Doc) : null;
  }

  async createUserDoc(uid: string, data: Doc) {
    try {
      await this.userRef(uid).create(data);
      return true;
    } catch (err) {
      const e = err as { code?: number; message?: string };
      if (e.code === ALREADY_EXISTS || /ALREADY_EXISTS/.test(e.message ?? '')) return false;
      throw err;
    }
  }

  async updateUserDoc(uid: string, patch: Doc) {
    await this.userRef(uid).update(patch);
  }

  async deleteAllUserData(uid: string) {
    await this.db.recursiveDelete(this.userRef(uid));
  }

  async listUserIds() {
    const refs = await this.db.collection('users').listDocuments();
    return refs.map((r) => r.id);
  }
}
