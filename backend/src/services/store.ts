/**
 * Persistence abstraction.
 *
 * Every method takes the authenticated user's uid and addresses data ONLY inside
 * users/{uid}/..., so a document id supplied by a client can never reach another user's data.
 * Production uses FirestoreStore; unit/API tests use MemoryStore (no emulator required).
 */
export type Collection =
  | 'transactions'
  | 'categories'
  | 'budgets'
  | 'goals'
  | 'accounts'
  | 'recurringTransactions'
  | 'notifications'
  | 'settings';

export type WhereOp = '==' | '>=' | '<=';
export type Scalar = string | number | boolean | null;

export interface StoreQuery {
  where?: [field: string, op: WhereOp, value: Scalar][];
  orderBy?: [field: string, direction: 'asc' | 'desc'];
  limit?: number;
}

/** Thrown by create() when a document with the explicit id already exists. */
export class AlreadyExistsError extends Error {
  constructor() {
    super('Document already exists');
    this.name = 'AlreadyExistsError';
  }
}

export type Doc = Record<string, unknown>;

export interface Store {
  list<T extends object>(uid: string, col: Collection, q?: StoreQuery): Promise<(T & { id: string })[]>;
  get<T extends object>(uid: string, col: Collection, id: string): Promise<(T & { id: string }) | null>;
  /** Creates a document. With an explicit id it fails with AlreadyExistsError if present (idempotency key). */
  create(uid: string, col: Collection, id: string | null, data: Doc): Promise<string>;
  /** Merges fields into an existing document. */
  update(uid: string, col: Collection, id: string, patch: Doc): Promise<void>;
  /** Create-or-replace (used for the settings document). */
  set(uid: string, col: Collection, id: string, data: Doc): Promise<void>;
  /**
   * Atomic read-modify-write. `fn` receives the current document (or null) and returns the new
   * document, or throws to abort. Firestore runs this in a transaction.
   */
  mutate<T extends object>(
    uid: string,
    col: Collection,
    id: string,
    fn: (current: (T & { id: string }) | null) => T,
  ): Promise<T & { id: string }>;
  remove(uid: string, col: Collection, id: string): Promise<void>;

  getUserDoc(uid: string): Promise<Doc | null>;
  /** Creates users/{uid}; returns false when it already existed. */
  createUserDoc(uid: string, data: Doc): Promise<boolean>;
  updateUserDoc(uid: string, patch: Doc): Promise<void>;
  /** Permanently deletes users/{uid} and every sub-collection. */
  deleteAllUserData(uid: string): Promise<void>;
  listUserIds(): Promise<string[]>;
}
