import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema, transactionSchema } from '@/schemas';

const valid = {
  title: 'Lunch', amount: '250.00', type: 'expense', categoryId: 'sys_exp_food', accountId: 'acc_cash',
  date: '2026-12-03', paymentMethod: 'upi', description: '', notes: '',
};

describe('transactionSchema', () => {
  it('accepts a valid transaction', () => expect(transactionSchema.safeParse(valid).success).toBe(true));
  it('rejects zero, negative and malformed amounts', () => {
    for (const amount of ['0', '-5', 'abc', '10.999', '']) expect(transactionSchema.safeParse({ ...valid, amount }).success).toBe(false);
  });
  it('requires title, category and account', () => {
    expect(transactionSchema.safeParse({ ...valid, title: '  ' }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...valid, categoryId: '' }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...valid, accountId: '' }).success).toBe(false);
  });
});

describe('auth schemas', () => {
  it('login needs a valid email', () => expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false));
  it('register rejects mismatched passwords', () => {
    const r = registerSchema.safeParse({ name: 'Asha', email: 'a@b.co', password: 'Str0ngPass!', confirm: 'different', agree: true });
    expect(r.success).toBe(false);
  });
});
