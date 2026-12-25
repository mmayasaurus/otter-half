import { describe, expect, it } from 'vitest';
import { fieldKey, hash53, ownedId, safeId } from './ids';

const ID = /^[A-Za-z0-9._-]{1,80}$/;

describe('ids', () => {
  it('hashes deterministically and spreads similar keys', () => {
    expect(hash53('table-chess:m1:win')).toBe(hash53('table-chess:m1:win'));
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(hash53(`feature:match-${i}:win`));
    expect(seen.size).toBe(5000);
  });

  it('makes any key a valid document id', () => {
    for (const key of ['a', 'table-chess:m42:win', 'ünïcödé ✨ key', ':::', 'x'.repeat(500), 'a.b/c d']) {
      const id = safeId(key);
      expect(id).toMatch(ID);
      expect(id.length).toBeLessThanOrEqual(44);
    }
  });

  it('keeps keys apart that only differ in punctuation', () => {
    expect(safeId('a:b')).not.toBe(safeId('a-b'));
    expect(safeId('a:b')).not.toBe(safeId('a.b'));
    expect(safeId('A')).not.toBe(safeId('a'));
  });

  it('builds owner-scoped ids inside the limit', () => {
    const id = ownedId('01JABCDEFGHJKMNPQRSTVWXYZ0', 'word-daily:2026-12-25:both-finished');
    expect(id).toMatch(ID);
    expect(id.startsWith('01JABCDEFGHJKMNPQRSTVWXYZ0.')).toBe(true);
    expect(ownedId('m'.repeat(200), 'k'.repeat(200))).toMatch(ID);
    expect(ownedId('a', 'k')).not.toBe(ownedId('b', 'k'));
  });

  it('makes field path segments without dots', () => {
    expect(fieldKey('us-lists')).toBe('us-lists');
    expect(fieldKey('best.of.3')).toBe('best_of_3');
    expect(fieldKey('')).toBe('_');
  });
});
