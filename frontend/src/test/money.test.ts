import { describe, expect, it } from 'vitest';
import { formatMoney, minorToInput, parseMoneyToMinor } from '@/utils/money';

describe('parseMoneyToMinor', () => {
  it('converts typed amounts to integer paise without float error', () => {
    expect(parseMoneyToMinor('1250.50')).toBe(125050);
    expect(parseMoneyToMinor('0.1')).toBe(10);
    expect(parseMoneyToMinor('0.07')).toBe(7);
    expect(parseMoneyToMinor('19.99')).toBe(1999);
    expect(parseMoneyToMinor('1,25,000')).toBe(12500000);
    expect(parseMoneyToMinor('₹ 500')).toBe(50000);
  });
  it('rejects invalid input', () => {
    for (const bad of ['', 'abc', '1.234', '-5', '1e5', '12345678901', '1..2']) expect(parseMoneyToMinor(bad)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('uses Indian digit grouping for INR', () => {
    expect(formatMoney(12500000)).toBe('₹1,25,000.00');
    expect(formatMoney(5)).toBe('₹0.05');
  });
  it('uses US grouping for USD', () => {
    expect(formatMoney(12500000, 'USD')).toBe('$125,000.00');
  });
});

describe('minorToInput', () => {
  it('round-trips with parseMoneyToMinor', () => {
    for (const n of [0, 5, 100, 125050, 99999999]) expect(parseMoneyToMinor(minorToInput(n))).toBe(n);
  });
});
