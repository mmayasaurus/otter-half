import { describe, expect, it } from 'vitest';
import { excerpt, haystack, matches, normalize, pushRecentSearch, queryReady, searchThread, termsOf } from './search';
import { A, B, MIN, T0, labels, msg } from './testkit';

describe('search', () => {
  it('normalize lower-cases and strips accents', () => {
    expect(normalize('Crème BRÛLÉE')).toBe('creme brulee');
    expect(normalize('São Tomé')).toBe('sao tome');
    expect(normalize('ÅNGSTRÖM')).toBe('angstrom');
  });
  it('requires every term, as substrings', () => {
    expect(matches('Dinner at the harbour café', termsOf('cafe dinner'))).toBe(true);
    expect(matches('Dinner at the harbour café', termsOf('cafe lunch'))).toBe(false);
    expect(matches('Dinner', termsOf('inn'))).toBe(true);
    expect(matches('Dinner', [])).toBe(false);
    expect(queryReady('a')).toBe(false);
    expect(queryReady(' ab ')).toBe(true);
  });
  it('builds the haystack from text and labels, never from unsent or ear rows', () => {
    expect(haystack(msg(A, T0, { kind: 'sticker', text: undefined, sticker: 'kelp-heart' }), labels)).toBe('Love');
    expect(haystack(msg(A, T0, { kind: 'tap', text: undefined, tap: 'on-my-way' }), labels)).toBe('On my way');
    expect(haystack(msg(A, T0, { kind: 'share', text: 'tonight?', share: { module: 'us-lists', kind: 'list', id: '1', title: 'Groceries' } }), labels))
      .toBe('tonight? · Groceries');
    expect(haystack(msg(A, T0, { unsentAt: T0, text: 'gone' }), labels)).toBe('');
    expect(haystack(msg(A, T0, { kind: 'ear', text: undefined, ear: { mode: 'listen', note: 'work' } }), labels)).toBe('');
  });
  it('excerpt windows around the first match and marks hits in the original spelling', () => {
    const text = `${'a'.repeat(50)} the CAFÉ by the water ${'b'.repeat(50)}`;
    const parts = excerpt(text, termsOf('cafe'));
    expect(parts[0]).toEqual({ v: '…', hit: false });
    expect(parts.find((p) => p.hit)).toEqual({ v: 'CAFÉ', hit: true });
    expect(parts[parts.length - 1]).toEqual({ v: '…', hit: false });
    const shown = parts.map((p) => p.v).join('');
    expect(shown.length).toBeLessThanOrEqual(30 + 4 + 30 + 2);
  });
  it('excerpt marks every term and needs no ellipsis for short text', () => {
    const parts = excerpt('oat milk and more oat', termsOf('oat milk'));
    expect(parts.filter((p) => p.hit).map((p) => p.v)).toEqual(['oat', 'milk', 'oat']);
    expect(parts.map((p) => p.v).join('')).toBe('oat milk and more oat');
  });
  it('searchThread returns newest first and honours the cap', () => {
    const list = [
      msg(A, T0, { text: 'Oat milk please' }),
      msg(B, T0 + MIN, { text: 'no milk today' }),
      msg(A, T0 + 2 * MIN, { text: 'oat MILK again' }),
      msg(A, T0 + 3 * MIN, { unsentAt: T0, text: 'oat milk secret' }),
    ];
    const hits = searchThread(list, 'OAT milk', labels);
    expect(hits.map((h) => h.msg.id)).toEqual([list[2]!.id, list[0]!.id]);
    expect(searchThread(list, 'milk', labels, 1)).toHaveLength(1);
    expect(searchThread(list, 'm', labels)).toEqual([]);
  });
  it('recent searches are de-duplicated and capped', () => {
    expect(pushRecentSearch(['b', 'a'], 'A')).toEqual(['A', 'b']);
    expect(pushRecentSearch(['1', '2', '3', '4', '5'], '6')).toEqual(['6', '1', '2', '3', '4']);
    expect(pushRecentSearch(['x'], '  ')).toEqual(['x']);
  });
});
