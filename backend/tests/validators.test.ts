import { describe, expect, it } from 'vitest';
import { budgetInput, idSchema, recurringInput, transactionInput, transactionListQuery } from '../src/validators';
import { validTx } from './helpers';

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => s.safeParse(v).success;

describe('transaction validation', () => {
  it('accepts a valid transaction and applies defaults', () => {
    const r = transactionInput.parse(validTx());
    expect(r.paymentMethod).toBe('other');
    expect(r.description).toBe('');
  });
  it('rejects fractional, zero and negative paise amounts', () => {
    expect(ok(transactionInput, validTx({ amountMinor: 10.5 }))).toBe(false);
    expect(ok(transactionInput, validTx({ amountMinor: 0 }))).toBe(false);
    expect(ok(transactionInput, validTx({ amountMinor: -100 }))).toBe(false);
    expect(ok(transactionInput, validTx({ amountMinor: '100' }))).toBe(false);
  });
  it('rejects impossible dates and bad types', () => {
    expect(ok(transactionInput, validTx({ date: '2026-02-30' }))).toBe(false);
    expect(ok(transactionInput, validTx({ type: 'transfer' }))).toBe(false);
  });
  it('rejects empty and oversized titles, strips control characters', () => {
    expect(ok(transactionInput, validTx({ title: '   ' }))).toBe(false);
    expect(ok(transactionInput, validTx({ title: 'x'.repeat(101) }))).toBe(false);
    expect(transactionInput.parse(validTx({ title: 'Tea\u0000\u0007 time ' })).title).toBe('Tea time');
  });
  it('ignores a client-supplied userId (unknown keys are stripped)', () => {
    const r = transactionInput.parse(validTx({ userId: 'someone-else' })) as Record<string, unknown>;
    expect(r.userId).toBeUndefined();
  });
});

describe('other validators', () => {
  it('limits ids to a safe charset', () => {
    expect(ok(idSchema, 'abc_DEF-123')).toBe(true);
    expect(ok(idSchema, '../other')).toBe(false);
    expect(ok(idSchema, 'a/b')).toBe(false);
  });
  it('coerces and bounds list query params', () => {
    const q = transactionListQuery.parse({ page: '2', pageSize: '50' });
    expect(q.page).toBe(2);
    expect(ok(transactionListQuery, { pageSize: '1000' })).toBe(false);
    expect(ok(transactionListQuery, { from: '2026-02-01', to: '2026-01-01' })).toBe(false);
  });
  it('validates budgets and recurring schedules', () => {
    expect(ok(budgetInput, { month: '2026-13', amountMinor: 100 })).toBe(false);
    expect(budgetInput.parse({ month: '2026-06', amountMinor: 100 }).categoryId).toBeNull();
    const rec = { title: 'Rent', amountMinor: 1000, type: 'expense', categoryId: 'sys_exp_housing', accountId: 'a', frequency: 'monthly', startDate: '2026-06-01' };
    expect(ok(recurringInput, rec)).toBe(true);
    expect(ok(recurringInput, { ...rec, endDate: '2026-05-01' })).toBe(false);
    expect(ok(recurringInput, { ...rec, frequency: 'hourly' })).toBe(false);
  });
});
