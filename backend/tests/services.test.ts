import { beforeEach, describe, expect, it } from 'vitest';
import { transactionInput, transactionListQuery, recurringInput, goalCreateInput } from '../src/validators';
import { makeServices, validTx } from './helpers';

type Ctx = ReturnType<typeof makeServices>;
let ctx: Ctx;

const alice = { uid: 'alice', email: 'alice@example.com', name: 'Alice' };
const bob = { uid: 'bob', email: 'bob@example.com', name: 'Bob' };
const tx = (over = {}) => transactionInput.parse(validTx(over));
const list = (uid: string, q: Record<string, unknown> = {}) =>
  ctx.services.transactions.list(uid, transactionListQuery.parse(q));

beforeEach(async () => {
  ctx = makeServices();
  await ctx.services.users.ensureUser(alice);
  await ctx.services.users.ensureUser(bob);
});

describe('first login', () => {
  it('creates profile, default settings and a Cash account once', async () => {
    const me = await ctx.services.users.ensureUser(alice); // second call must not duplicate
    expect(me.profile.displayName).toBe('Alice');
    expect(me.settings.defaultCurrency).toBe('INR');
    const accounts = await ctx.services.accounts.list('alice');
    expect(accounts.items).toHaveLength(1);
    expect(accounts.items[0].name).toBe('Cash');
  });
});

describe('transactions: create, edit, delete', () => {
  it('creates with server-set userId and timestamps', async () => {
    const t = await ctx.services.transactions.create('alice', tx());
    expect(t.userId).toBe('alice');
    expect(t.createdAt).toBe('2026-06-15T10:00:00.000Z');
    expect(t.recurringId).toBeNull();
  });
  it('rejects unknown account / category and wrong-type category', async () => {
    await expect(ctx.services.transactions.create('alice', tx({ accountId: 'nope' }))).rejects.toMatchObject({ status: 400 });
    await expect(ctx.services.transactions.create('alice', tx({ categoryId: 'nope' }))).rejects.toMatchObject({ status: 400 });
    await expect(ctx.services.transactions.create('alice', tx({ categoryId: 'sys_inc_salary' }))).rejects.toMatchObject({ status: 400 });
  });
  it('edits and deletes', async () => {
    const t = await ctx.services.transactions.create('alice', tx());
    const u = await ctx.services.transactions.update('alice', t.id, tx({ title: 'Dinner', amountMinor: 99900 }));
    expect(u.title).toBe('Dinner');
    expect((await ctx.services.transactions.get('alice', t.id)).amountMinor).toBe(99900);
    await ctx.services.transactions.remove('alice', t.id);
    await expect(ctx.services.transactions.get('alice', t.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('transaction listing', () => {
  beforeEach(async () => {
    const s = ctx.services.transactions;
    await s.create('alice', tx({ title: 'Coffee', amountMinor: 15000, date: '2026-06-01' }));
    await s.create('alice', tx({ title: 'Groceries', amountMinor: 250000, date: '2026-06-05', categoryId: 'sys_exp_shopping' }));
    await s.create('alice', tx({ title: 'Salary', amountMinor: 5000000, type: 'income', categoryId: 'sys_inc_salary', date: '2026-06-02' }));
    await s.create('alice', tx({ title: 'Old', amountMinor: 100, date: '2026-01-01' }));
  });
  it('filters by date, type, category and search', async () => {
    expect((await list('alice', { from: '2026-06-01', to: '2026-06-30' })).meta.total).toBe(3);
    expect((await list('alice', { type: 'income' })).items[0].title).toBe('Salary');
    expect((await list('alice', { categoryId: 'sys_exp_shopping' })).meta.total).toBe(1);
    expect((await list('alice', { search: 'COFF' })).items[0].title).toBe('Coffee');
  });
  it('sorts and paginates, with totals for the whole filtered set', async () => {
    const r = await list('alice', { sortBy: 'amount', sortDir: 'desc', pageSize: 2, page: 1 });
    expect(r.items.map((i) => i.title)).toEqual(['Salary', 'Groceries']);
    expect(r.meta.totalPages).toBe(2);
    const p2 = await list('alice', { sortBy: 'amount', sortDir: 'desc', pageSize: 2, page: 2 });
    expect(p2.items).toHaveLength(2);
    expect(r.meta.totals.incomeMinor).toBe(5000000);
    expect(r.meta.totals.expenseMinor).toBe(265100);
  });
});

describe('USER DATA ISOLATION (IDOR)', () => {
  it("bob cannot read, edit or delete alice's transaction by id", async () => {
    const t = await ctx.services.transactions.create('alice', tx());
    await expect(ctx.services.transactions.get('bob', t.id)).rejects.toMatchObject({ status: 404 });
    await expect(ctx.services.transactions.update('bob', t.id, tx({ title: 'hacked' }))).rejects.toMatchObject({ status: 404 });
    await expect(ctx.services.transactions.remove('bob', t.id)).rejects.toMatchObject({ status: 404 });
    expect((await ctx.services.transactions.get('alice', t.id)).title).toBe('Lunch'); // untouched
  });
  it("lists, reports and exports only the caller's data", async () => {
    await ctx.services.transactions.create('alice', tx({ title: 'AliceSecret' }));
    expect((await list('bob')).meta.total).toBe(0);
    const o = await ctx.services.reports.overview('bob', '2026-01-01', '2026-12-31');
    expect(o.transactionCount).toBe(0);
    const csv = await ctx.services.reports.exportCsv('bob', '2026-01-01', '2026-12-31');
    expect(csv.includes('AliceSecret')).toBe(false);
    expect((await ctx.services.reports.exportCsv('alice', '2026-01-01', '2026-12-31')).includes('AliceSecret')).toBe(true);
  });
  it("cannot use another user's account or custom category in a transaction", async () => {
    const bobCat = await ctx.services.categories.create('bob', { name: 'BobOnly', type: 'expense', color: '#112233' });
    await expect(ctx.services.transactions.create('alice', tx({ categoryId: bobCat.id }))).rejects.toMatchObject({ status: 400 });
    const bobAcc = await ctx.services.accounts.create('bob', { name: 'B', type: 'bank', openingBalanceMinor: 0, currency: 'INR' });
    await expect(ctx.services.transactions.create('alice', tx({ accountId: bobAcc.id }))).rejects.toMatchObject({ status: 400 });
  });
  it("cannot touch another user's budgets, goals, accounts or notifications", async () => {
    const goal = await ctx.services.goals.create('alice', goalCreateInput.parse({ name: 'Laptop', targetAmountMinor: 100000 }));
    await expect(ctx.services.goals.contribute('bob', goal.id, { amountMinor: 100, note: '' })).rejects.toMatchObject({ status: 404 });
    await expect(ctx.services.goals.remove('bob', goal.id)).rejects.toMatchObject({ status: 404 });
    const b = await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: null, amountMinor: 1000 });
    await expect(ctx.services.budgets.remove('bob', b.id)).rejects.toMatchObject({ status: 404 });
    await expect(ctx.services.accounts.remove('bob', 'acc_cash')).resolves.toBeUndefined(); // bob's OWN empty cash account
    expect((await ctx.services.accounts.list('alice')).items).toHaveLength(1); // alice's survives
  });
});

describe('categories', () => {
  it('lists the 12 + 6 system categories plus custom ones', async () => {
    await ctx.services.categories.create('alice', { name: 'Pets', type: 'expense', color: '#123456' });
    const all = await ctx.services.categories.list('alice');
    expect(all.filter((c) => c.isSystem)).toHaveLength(18);
    expect(all.filter((c) => !c.isSystem)).toHaveLength(1);
  });
  it('protects system categories and rejects duplicates', async () => {
    await expect(ctx.services.categories.remove('alice', 'sys_exp_food')).rejects.toMatchObject({ status: 403 });
    await expect(ctx.services.categories.update('alice', 'sys_exp_food', { name: 'x', color: '#000000' })).rejects.toMatchObject({ status: 403 });
    await expect(ctx.services.categories.create('alice', { name: 'food', type: 'expense', color: '#000000' })).rejects.toMatchObject({ status: 409 });
  });
  it('refuses to delete a category that is in use', async () => {
    const c = await ctx.services.categories.create('alice', { name: 'Pets', type: 'expense', color: '#123456' });
    await ctx.services.transactions.create('alice', tx({ categoryId: c.id }));
    await expect(ctx.services.categories.remove('alice', c.id)).rejects.toMatchObject({ status: 409 });
  });
});

describe('accounts', () => {
  it('balance = opening + income - expenses; total sums accounts', async () => {
    const acc = await ctx.services.accounts.create('alice', { name: 'HDFC', type: 'bank', openingBalanceMinor: 1000000, currency: 'INR' });
    await ctx.services.transactions.create('alice', tx({ accountId: acc.id, amountMinor: 200000, type: 'income', categoryId: 'sys_inc_salary' }));
    await ctx.services.transactions.create('alice', tx({ accountId: acc.id, amountMinor: 50000 }));
    const { items, totalBalanceMinor } = await ctx.services.accounts.list('alice');
    expect(items.find((a) => a.id === acc.id)!.currentBalanceMinor).toBe(1150000);
    expect(totalBalanceMinor).toBe(1150000);
  });
  it('refuses to delete an account with transactions', async () => {
    await ctx.services.transactions.create('alice', tx());
    await expect(ctx.services.accounts.remove('alice', 'acc_cash')).rejects.toMatchObject({ status: 409 });
  });
});

describe('budgets and notifications', () => {
  it('computes spent/remaining from actual transactions of the budget month only', async () => {
    await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: 'sys_exp_food', amountMinor: 100000 });
    await ctx.services.transactions.create('alice', tx({ amountMinor: 30000 }));
    await ctx.services.transactions.create('alice', tx({ amountMinor: 99999, date: '2026-05-31' })); // other month
    await ctx.services.transactions.create('alice', tx({ amountMinor: 70000, categoryId: 'sys_exp_travel' })); // other category
    const { items } = await ctx.services.budgets.list('alice', '2026-06');
    expect(items[0].spentMinor).toBe(30000);
    expect(items[0].remainingMinor).toBe(70000);
    expect(items[0].level).toBe('ok');
  });
  it('overall budget counts every expense category', async () => {
    await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: null, amountMinor: 100000 });
    await ctx.services.transactions.create('alice', tx({ amountMinor: 30000 }));
    await ctx.services.transactions.create('alice', tx({ amountMinor: 70000, categoryId: 'sys_exp_travel' }));
    expect((await ctx.services.budgets.list('alice', '2026-06')).overall!.spentMinor).toBe(100000);
  });
  it('raises one warning at 80% and one exceeded alert at >100%, never duplicates', async () => {
    await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: 'sys_exp_food', amountMinor: 100000 });
    await ctx.services.transactions.create('alice', tx({ amountMinor: 79000 }));
    expect((await ctx.services.notifications.list('alice')).items).toHaveLength(0);
    await ctx.services.transactions.create('alice', tx({ amountMinor: 1000 })); // exactly 80%
    await ctx.services.transactions.create('alice', tx({ amountMinor: 500 })); // still warning: no second alert
    let n = await ctx.services.notifications.list('alice');
    expect(n.items.map((i) => i.type)).toEqual(['budget-warning']);
    await ctx.services.transactions.create('alice', tx({ amountMinor: 30000 })); // 110.5%
    await ctx.services.transactions.create('alice', tx({ amountMinor: 100 }));
    n = await ctx.services.notifications.list('alice');
    expect(n.items.map((i) => i.type).sort()).toEqual(['budget-exceeded', 'budget-warning']);
    expect(n.unreadCount).toBe(2);
  });
  it('marks notifications read and respects preferences', async () => {
    await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: null, amountMinor: 1000 });
    await ctx.services.transactions.create('alice', tx({ amountMinor: 5000 }));
    const n = await ctx.services.notifications.list('alice');
    await ctx.services.notifications.markRead('alice', n.items[0].id);
    expect((await ctx.services.notifications.list('alice')).unreadCount).toBe(0);
    await expect(ctx.services.notifications.markRead('bob', n.items[0].id)).rejects.toMatchObject({ status: 404 });

    const settings = await ctx.services.users.getSettings('bob');
    await ctx.services.users.updateSettings('bob', { ...settings, notifications: { ...settings.notifications, budgetAlerts: false } });
    await ctx.services.budgets.create('bob', { month: '2026-06', categoryId: null, amountMinor: 1000 });
    await ctx.services.transactions.create('bob', tx({ amountMinor: 5000 }));
    expect((await ctx.services.notifications.list('bob')).items).toHaveLength(0);
  });
  it('rejects duplicate budgets for the same month+category', async () => {
    await ctx.services.budgets.create('alice', { month: '2026-06', categoryId: 'sys_exp_food', amountMinor: 1000 });
    await expect(ctx.services.budgets.create('alice', { month: '2026-06', categoryId: 'sys_exp_food', amountMinor: 2000 })).rejects.toMatchObject({ status: 409 });
    await expect(ctx.services.budgets.create('alice', { month: '2026-06', categoryId: 'sys_inc_salary', amountMinor: 2000 })).rejects.toMatchObject({ status: 400 });
  });
});

describe('goals', () => {
  it('tracks contributions, progress, milestones and completion', async () => {
    const g = await ctx.services.goals.create('alice', goalCreateInput.parse({ name: 'Laptop', targetAmountMinor: 100000 }));
    let r = await ctx.services.goals.contribute('alice', g.id, { amountMinor: 30000, note: 'first' });
    expect(r.progressPct).toBe(30);
    r = await ctx.services.goals.contribute('alice', g.id, { amountMinor: 70000, note: '' });
    expect(r.status).toBe('completed');
    expect(r.progressPct).toBe(100);
    expect(r.contributions).toHaveLength(2);
    const types = (await ctx.services.notifications.list('alice')).items.map((i) => Number(i.meta.milestone)).sort((a, b) => a - b);
    expect(types).toEqual([25, 50, 75, 100]);
    await expect(ctx.services.goals.contribute('alice', g.id, { amountMinor: 1, note: '' })).rejects.toMatchObject({ status: 409 });
  });
});

describe('recurring transactions', () => {
  const rec = (over = {}) =>
    recurringInput.parse({
      title: 'Rent', amountMinor: 1500000, type: 'expense', categoryId: 'sys_exp_housing',
      accountId: 'acc_cash', frequency: 'monthly', startDate: '2026-04-10', ...over,
    });
  it('catches up missed occurrences and never duplicates on repeat runs', async () => {
    await ctx.services.recurring.create('alice', rec());
    expect((await ctx.services.recurring.processDue('alice')).created).toBe(3); // Apr, May, Jun 10
    expect((await ctx.services.recurring.processDue('alice')).created).toBe(0);
    expect((await list('alice')).meta.total).toBe(3);
    const [r] = await ctx.services.recurring.list('alice');
    expect(r.nextRunDate).toBe('2026-07-10');
    expect(r.runCount).toBe(3);
  });
  it('is idempotent even if the schedule bookkeeping write was lost (crash recovery)', async () => {
    const r = await ctx.services.recurring.create('alice', rec());
    await ctx.services.recurring.processDue('alice');
    await ctx.store.update('alice', 'recurringTransactions', r.id, { runCount: 0, nextRunDate: '2026-04-10' }); // simulate crash
    expect((await ctx.services.recurring.processDue('alice')).created).toBe(0);
    expect((await list('alice')).meta.total).toBe(3);
  });
  it('does not generate while paused, and catches up after resume', async () => {
    const r = await ctx.services.recurring.create('alice', rec());
    await ctx.services.recurring.setStatus('alice', r.id, 'paused');
    expect((await ctx.services.recurring.processDue('alice')).created).toBe(0);
    await ctx.services.recurring.setStatus('alice', r.id, 'active');
    expect((await ctx.services.recurring.processDue('alice')).created).toBe(3);
  });
  it('locks schedule fields after generation and isolates users', async () => {
    const r = await ctx.services.recurring.create('alice', rec());
    await ctx.services.recurring.processDue('alice');
    await expect(ctx.services.recurring.update('alice', r.id, rec({ frequency: 'weekly' }))).rejects.toMatchObject({ status: 400 });
    await expect(ctx.services.recurring.update('bob', r.id, rec())).rejects.toMatchObject({ status: 404 });
    expect((await ctx.services.recurring.processDue('bob')).created).toBe(0);
  });
  it('reminds about a payment due within 3 days exactly once', async () => {
    await ctx.services.recurring.create('alice', rec({ startDate: '2026-06-17' }));
    await ctx.services.recurring.processDue('alice');
    await ctx.services.recurring.processDue('alice');
    const n = (await ctx.services.notifications.list('alice')).items.filter((i) => i.type === 'recurring-upcoming');
    expect(n).toHaveLength(1);
  });
});

describe('reports', () => {
  it('overview, monthly and category reports come from real data', async () => {
    const s = ctx.services.transactions;
    await s.create('alice', tx({ amountMinor: 400000, type: 'income', categoryId: 'sys_inc_salary', date: '2026-06-01' }));
    await s.create('alice', tx({ amountMinor: 100000, date: '2026-06-03' }));
    await s.create('alice', tx({ amountMinor: 50000, date: '2026-05-03', categoryId: 'sys_exp_travel' }));
    const o = await ctx.services.reports.overview('alice', '2026-06-01', '2026-06-30');
    expect(o.totals.incomeMinor).toBe(400000);
    expect(o.totals.savingsMinor).toBe(300000);
    expect(o.totals.savingsRatePct).toBe(75);
    expect(o.expenseByCategory[0].categoryId).toBe('sys_exp_food');
    const m = await ctx.services.reports.monthly('alice', 2026);
    expect(m.months).toHaveLength(12);
    expect(m.months[4].expenseMinor).toBe(50000);
    expect(m.months[5].savingsRatePct).toBe(75);
    const c = await ctx.services.reports.categoryReport('alice', '2026-01-01', '2026-12-31', 'expense');
    expect(c.categories).toHaveLength(2);
  });
  it('CSV neutralises formula injection in user-controlled fields', async () => {
    await ctx.services.transactions.create('alice', tx({ title: '=cmd|\' /C calc\'!A0', description: 'a,"b"' }));
    const csv = await ctx.services.reports.exportCsv('alice', '2026-01-01', '2026-12-31');
    expect(csv.includes("'=cmd")).toBe(true);
    expect(csv.includes(',=cmd')).toBe(false);
    expect(csv.split('\r\n')[1].includes('-250.50')).toBe(true); // expenses are exported as negatives
  });
});
