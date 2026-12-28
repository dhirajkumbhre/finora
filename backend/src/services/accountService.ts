import type { Account, Transaction, WithId } from '../types';
import { conflict, notFound } from '../utils/errors';
import { accountBalance } from './calculations';
import type { Store } from './store';

type AccountInput = Pick<Account, 'name' | 'type' | 'openingBalanceMinor' | 'currency'>;

export class AccountService {
  constructor(
    private store: Store,
    private now: () => Date,
  ) {}

  /**
   * Lists accounts with a COMPUTED current balance:
   *   current = opening balance + income - expenses on that account.
   * The balance is derived on read (never stored) so it can never drift out of sync with the
   * transactions. Goal contributions do not affect account balances.
   */
  async list(uid: string) {
    const [accounts, txs] = await Promise.all([
      this.store.list<Account>(uid, 'accounts', { orderBy: ['createdAt', 'asc'] }),
      this.store.list<Transaction>(uid, 'transactions', { limit: 20000 }),
    ]);
    const byAccount = new Map<string, Transaction[]>();
    for (const t of txs) {
      const arr = byAccount.get(t.accountId) ?? [];
      arr.push(t);
      byAccount.set(t.accountId, arr);
    }
    const items = accounts.map((a) => ({
      ...a,
      currentBalanceMinor: accountBalance(a.openingBalanceMinor, byAccount.get(a.id) ?? []),
    }));
    return {
      items,
      /** Sum across accounts that share the user's accounts' currencies (see README: single-currency totals). */
      totalBalanceMinor: items.reduce((s, a) => s + a.currentBalanceMinor, 0),
    };
  }

  get(uid: string, id: string): Promise<WithId<Account> | null> {
    return this.store.get<Account>(uid, 'accounts', id);
  }

  async create(uid: string, input: AccountInput) {
    const ts = this.now().toISOString();
    const doc = { userId: uid, ...input, createdAt: ts, updatedAt: ts };
    const id = await this.store.create(uid, 'accounts', null, doc);
    return { ...doc, id, currentBalanceMinor: input.openingBalanceMinor };
  }

  async update(uid: string, id: string, input: AccountInput) {
    const cur = await this.get(uid, id);
    if (!cur) throw notFound('Account not found');
    const patch = { ...input, updatedAt: this.now().toISOString() };
    await this.store.update(uid, 'accounts', id, patch);
    return { ...cur, ...patch };
  }

  async remove(uid: string, id: string) {
    const cur = await this.get(uid, id);
    if (!cur) throw notFound('Account not found');
    for (const col of ['transactions', 'recurringTransactions'] as const) {
      const used = await this.store.list(uid, col, { where: [['accountId', '==', id]], limit: 1 });
      if (used.length) {
        throw conflict('This account has transactions. Delete or move them before removing the account.');
      }
    }
    await this.store.remove(uid, 'accounts', id);
  }
}
