import { describe, expect, it } from 'vitest';
import { balanceOf, formatMoney, minorDigits, parseMoney, splitShares } from './money';
import type { LedgerEntryLike, SplitMode } from './types';

/** Intl uses no-break spaces in some locales; compare with plain ones. */
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('splitShares', () => {
  it('matches the documented examples', () => {
    expect(splitShares(1001, 'even')).toEqual({ payer: 501, other: 500 });
    expect(splitShares(1, 'even')).toEqual({ payer: 1, other: 0 });
    expect(splitShares(1001, 'usual', { usualPayerPct: 60 })).toEqual({ payer: 601, other: 400 });
    expect(splitShares(999, 'usual', { usualPayerPct: 60 })).toEqual({ payer: 600, other: 399 });
    expect(splitShares(1000, 'usual', { usualPayerPct: 33 })).toEqual({ payer: 330, other: 670 });
    expect(splitShares(1000, 'usual')).toEqual({ payer: 500, other: 500 });
    expect(splitShares(700, 'all-payer')).toEqual({ payer: 700, other: 0 });
    expect(splitShares(700, 'treat')).toEqual({ payer: 700, other: 0 });
    expect(splitShares(700, 'all-other')).toEqual({ payer: 0, other: 700 });
    expect(splitShares(700, 'exact', { otherExact: 123 })).toEqual({ payer: 577, other: 123 });
  });
  it('always adds up', () => {
    let broken = 0;
    const see = (amount: number, mode: SplitMode, opts?: { usualPayerPct?: number; otherExact?: number }) => {
      const r = splitShares(amount, mode, opts);
      if (r.payer + r.other !== amount || r.payer < 0 || r.other < 0 || !Number.isInteger(r.other)) broken++;
    };
    for (let amount = 0; amount <= 2000; amount++) {
      for (const mode of ['even', 'all-payer', 'all-other', 'treat'] as const) see(amount, mode);
      see(amount, 'exact', { otherExact: Math.floor(amount / 3) });
      for (let pct = 0; pct <= 100; pct++) see(amount, 'usual', { usualPayerPct: pct });
    }
    expect(broken).toBe(0);
  });
  it('refuses fractions, negatives and impossible shares', () => {
    for (const fn of [
      () => splitShares(1.5, 'even'), () => splitShares(-1, 'even'), () => splitShares(NaN, 'even'), () => splitShares(10, 'exact'),
      () => splitShares(10, 'exact', { otherExact: 11 }), () => splitShares(10, 'usual', { usualPayerPct: 101 }), () => splitShares(10, 'usual', { usualPayerPct: 0.5 }),
    ]) expect(fn).toThrow(RangeError);
  });
});

describe('balanceOf', () => {
  const e = (paidBy: string, otherShare: number, kind: LedgerEntryLike['kind'] = 'expense'): LedgerEntryLike => ({ paidBy, otherShare, kind });
  it('walks the ledger', () => {
    expect(balanceOf([], 'a')).toBe(0);
    expect(balanceOf([e('a', 500), e('b', 200)], 'a')).toBe(300);
    expect(balanceOf([e('a', 500), e('b', 500, 'payment')], 'a')).toBe(0);
    expect(balanceOf([e('a', 500), e('b', 999, 'even-out'), e('b', 50)], 'a')).toBe(-50);
    expect(balanceOf([e('a', 500), e('a', 0, 'even-out'), e('b', 0, 'even-out')], 'a')).toBe(0);
  });
  it('is antisymmetric', () => {
    let x = 5;
    const next = (n: number) => (x = (x * 48271) % 2147483647) % n;
    for (let i = 0; i < 200; i++) {
      const ledger = Array.from({ length: next(20) }, () => e(next(2) ? 'a' : 'b', next(5000), (['expense', 'expense', 'payment', 'even-out'] as const)[next(4)]));
      expect(balanceOf(ledger, 'a') + balanceOf(ledger, 'b')).toBe(0);
    }
  });
});

describe('formatMoney', () => {
  it('formats minor units', () => {
    expect([minorDigits('USD'), minorDigits('JPY'), minorDigits('KWD'), minorDigits('??')]).toEqual([2, 0, 3, 2]);
    expect(formatMoney(1250, 'USD', { locale: 'en-US' })).toBe('$12.50');
    expect(formatMoney(1250, 'JPY', { locale: 'en-US' })).toBe('¥1,250');
    expect(formatMoney(-305, 'EUR', { locale: 'en-GB' })).toBe('-€3.05');
    expect(plain(formatMoney(1250, 'KWD', { locale: 'en-US' }))).toBe('KWD 1.250');
    expect(formatMoney(1250, 'USD', { locale: 'en-US', sign: 'always' })).toBe('+$12.50');
    expect(formatMoney(0, 'USD', { locale: 'en-US', sign: 'always' })).toBe('$0.00');
    expect(formatMoney(-1250, 'USD', { locale: 'en-US', sign: 'never' })).toBe('$12.50');
    expect(formatMoney(1250, 'XY', { locale: 'en-US' })).toBe('12.50 XY');
  });
});

describe('parseMoney', () => {
  it.each([
    ['12.50', 'USD', 1250], ['12,5', 'EUR', 1250], ['1,000', 'USD', 100000], ['1.234,56', 'EUR', 123456], ['1,234.56', 'USD', 123456],
    ['12', 'USD', 1200], ['', 'USD', null], ['abc', 'USD', null], ['1250', 'JPY', 1250], ['1,250', 'JPY', 1250], ['12.5', 'JPY', null],
    ['1.250', 'KWD', 1250], ['1.2505', 'KWD', null], ['12.505', 'USD', 1250500], ['12.5055', 'USD', null], ['-5', 'USD', null],
    ['$ 12.50', 'USD', 1250], ['12,50 €', 'EUR', 1250], ['1 234,50', 'EUR', 123450], ['1,000,000', 'USD', 100000000], ['.5', 'USD', 50],
    ['0.29', 'USD', 29], ['1.2.3', 'USD', null],
    ['kr. 50', 'DKK', 5000], ['50 kr.', 'DKK', 5000], ['Rs.1,500', 'INR', 150000], ['$.50', 'USD', 50], ['50 د.إ', 'AED', 5000],
    ['0.125', 'USD', null], ['0,500', 'EUR', null], ['.125', 'USD', null], ['0.125', 'KWD', 125], ['0.500', 'JPY', null],
    ['1e3', 'USD', null], ['12€50', 'EUR', null], ['5k', 'USD', null], ['5 K', 'USD', null], ['5 kr', 'SEK', 500],
    ['12 30', 'EUR', null], ['1 234 567', 'EUR', 123456700], ["1'000.50", 'CHF', 100050], ['1’000', 'CHF', 100000],
    ['1234,567', 'EUR', null], ['1.234,567,89', 'EUR', null], ['1,00,000', 'INR', 10000000], ['1,2.50', 'USD', null], ['5.', 'USD', 500],
  ] as const)('%j in %s → %s', (input, currency, want) => expect(parseMoney(input, currency)).toBe(want));
  it('reads back what formatMoney writes', () => {
    const places = [
      ['en-US', 'USD'], ['en-GB', 'GBP'], ['de-DE', 'EUR'], ['fr-FR', 'EUR'], ['de-CH', 'CHF'], ['da-DK', 'DKK'], ['sv-SE', 'SEK'],
      ['pl-PL', 'PLN'], ['en-IN', 'INR'], ['ja-JP', 'JPY'], ['pt-BR', 'BRL'], ['he-IL', 'ILS'], ['en-US', 'KWD'],
    ];
    for (const [locale, currency] of places) {
      for (const minor of [0, 5, 50, 1250, 100000, 123456, 123456789]) {
        const shown = formatMoney(minor, currency, { locale });
        expect(parseMoney(shown, currency), `${locale} ${shown}`).toBe(minor);
      }
    }
  });
});
