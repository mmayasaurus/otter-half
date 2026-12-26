import { describe, expect, it } from 'vitest';
import { hash10, nameId, normalizeName } from './names';

describe('normalizeName', () => {
  const rows: [string[], string][] = [
    [['Lemons', 'lemon', ' LEMON  '], 'lemon'], [['Oat  Milk', 'oat milk'], 'oat milk'],
    [['Crème fraîche', 'creme fraiche'], 'creme fraiche'], [['JALAPEÑOS', 'jalapeno'], 'jalapeno'],
    [['Tomatoes', 'tomato'], 'tomato'], [['Berries', 'berry'], 'berry'], [['cookie', 'Cookies'], 'cooky'],
    [['Mac & Cheese', 'mac and cheese'], 'mac and cheese'], [['the bins', 'Bin'], 'bin'],
    [["Mum's card", 'mums card', 'Mum’s card'], 'mums card'], [['ice-cream', 'Ice Cream'], 'ice cream'],
    [['Loaves', 'loaf'], 'loaf'], [['glasses', 'glass'], 'glass'], [['AA batteries', 'aa battery'], 'aa battery'],
    [['Straße', 'strasse'], 'strasse'], [['hummus'], 'hummus'], [['peaches', 'peach'], 'peach'], [['tea bag', 'tea bags'], 'tea bag'],
    [['pies', 'pie'], 'pie'], [['shoes', 'shoe'], 'shoe'], [['boxes', 'box'], 'box'], [['lens', 'lenses'], 'lens'], [['the'], 'the'],
  ];
  it.each(rows)('%j → %s', (inputs, want) => {
    for (const input of inputs) expect(normalizeName(input)).toBe(want);
  });
  it('folds what everyday typing leaves out', () => {
    const same = [
      ['\uff76\uff9e', 'ガ'], ['が', 'か\u3099'], ['한국', '한국'.normalize('NFD')], ['شَاي', 'شاي'], ['חָלָב', 'חלב'], ['Ёлка', 'елка'],
      ['choco\u00adlate', 'chocolate'], ['Καφές', 'καφες'], ['1\ufe0f\u20e3 milk', '1 milk'], ['İnek', 'inek'],
    ];
    for (const [a, b] of same) expect(normalizeName(a), a).toBe(normalizeName(b));
  });
  it('keeps names apart that only their marks tell apart', () => {
    for (const [a, b] of [['かき', 'かぎ'], ['くり', 'ぐり'], ['ハン', 'パン'], ['दाल', 'दिल'], ['ข้าว', 'ขาว'], ['বালি', 'বালু']]) {
      expect(nameId('L1', a), a).not.toBe(nameId('L1', b));
      expect(nameId('L1', a)).toBe(nameId('L1', a.normalize('NFD')));
    }
  });
  it('keeps different things apart', () => {
    for (const [a, b] of [['milk', 'oat milk'], ['peas', 'pear'], ['tea bags', 'teas bag']]) expect(normalizeName(a)).not.toBe(normalizeName(b));
  });
});

describe('nameId', () => {
  it('is readable for plain names and hashed for the rest', () => {
    expect(nameId('L1', 'Oat Milks')).toBe('L1.oat-milk');
    expect(hash10('молоко')).toBe('1mhgzwu163');
    expect(hash10('牛乳')).toBe('09cvoff0gh');
    expect(nameId('L1', 'Молоко')).toBe('L1._1mhgzwu163');
  });
  it('is always a legal document id', () => {
    const scope = 'x'.repeat(40);
    const names = ['milk', 'Crème brûlée', 'молоко', '牛乳', '🥑', '🥑🥑', 'a'.repeat(200), 'ø'.repeat(200), 'кофе and milk'];
    const ids = names.flatMap((n) => [nameId('L1', n), nameId(scope, n)]);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
    expect(new Set(ids).size).toBe(ids.length);
    expect(nameId('L1', 'a'.repeat(200))).not.toBe(nameId('L1', 'a'.repeat(201)));
    expect(nameId('L1', '🥑')).toBe(nameId('L1', ' 🥑 '));
  });
  it('refuses bad scopes and empty names', () => {
    for (const scope of ['', 'a.b', 'a b', 'x'.repeat(41)]) expect(() => nameId(scope, 'milk')).toThrow(RangeError);
    expect(() => nameId('L1', '   ')).toThrow('empty name');
  });
});
