import { describe, expect, it } from 'vitest';
import { RAFT_SHAPE, TIDE_SHAPE, cleanCode, findCode, groupCode, hasStray, isWhole, joinUrl, parseCode, spellCode } from '../codes';
import { TIDE_ALPHABET, extractTideCode, formatTideCode, generateTideCode, inviteUrl, isTideCode, normalizeTideCode, spellTideCode } from '../tideCode';

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

describe('tide code', () => {
  it('uses the agreed alphabet', () => expect(TIDE_ALPHABET).toBe('CDFGHJKMNPQRTVWXY34679'));
  it('is uniform over 100,000 codes', () => {
    const count = new Map<string, number>();
    for (let i = 0; i < 100_000; i++) {
      const code = generateTideCode(random);
      if (code.length !== 6) throw new Error(code);
      for (const c of code) count.set(c, (count.get(c) ?? 0) + 1);
    }
    expect([...count.keys()].sort().join('')).toBe([...TIDE_ALPHABET].sort().join(''));
    const mean = 600_000 / 22;
    for (const n of count.values()) expect(Math.abs(n / mean - 1)).toBeLessThan(0.03);
  }, 60_000); // a long count on a busy machine
  it('throws bytes from 242 up away instead of folding them', () => {
    const feed = [242, 255, 0, 21, 22, 241, 250, 1, 2];
    const next = (n: number) => Uint8Array.from({ length: n }, () => feed.shift() ?? 0);
    expect(generateTideCode(next)).toBe('C9C9DF');
  });
  it('normalises', () => {
    expect(normalizeTideCode(' k7m-4qx\n')).toBe('K7M4QX');
    expect(normalizeTideCode('k7m.4q')).toBe('K7M4Q');
    expect(isTideCode('K7M4QX')).toBe(true);
    expect(isTideCode('K7M4Q')).toBe(false);
    expect(isTideCode('K7M4QO')).toBe(false);
  });
  it('formats and spells', () => {
    expect(formatTideCode('K7M4QX')).toBe('K7M 4QX');
    expect(formatTideCode('K7M4QX', '-')).toBe('K7M-4QX');
    expect(spellTideCode('K7M4QX')).toBe('K 7 M, 4 Q X');
    expect(inviteUrl('https://otterhalf.example/', 'k7m-4qx')).toBe('https://otterhalf.example/join?c=K7M4QX');
  });
  it.each([
    ['bare', 'K7M4QX', 'K7M4QX'],
    ['lower case', 'k7m4qx', 'K7M4QX'],
    ['hyphen', 'K7M-4QX', 'K7M4QX'],
    ['space', 'K7M 4QX', 'K7M4QX'],
    ['line breaks around it', '\n K7M4QX \n', 'K7M4QX'],
    ['link', 'https://otterhalf.example/join?c=K7M4QX', 'K7M4QX'],
    ['link with other parameters', 'https://otterhalf.example/join?from=chat&c=k7m4qx&x=1', 'K7M4QX'],
    ['whole message', 'I started a Raft for us on Otter Half. Our tide code is K7M-4QX. https://otterhalf.example/join?c=K7M4QX', 'K7M4QX'],
    ['message without link', 'here is the code for K7M-4QX, see you!', 'K7M4QX'],
    ['two candidates: the first valid one', 'old CDF-GHJ new K7M-4QX', 'CDFGHJ'],
    ['none', 'see you at noon', null],
    ['too long to be one', 'K7M4QXK7M4QX', null],
    ['empty', '', null],
  ])('extracts from %s', (_what, text, want) => expect(extractTideCode(text)).toBe(want));
});

describe('codes of either server', () => {
  it('knows both shapes', () => {
    expect(isWhole(TIDE_SHAPE, 'K7M4QX')).toBe(true);
    expect(isWhole(RAFT_SHAPE, 'ABCD2345')).toBe(true);
    expect(parseCode('abcd-2345')).toBe('ABCD2345');
    expect(parseCode('k7m 4qx')).toBe('K7M4QX');
    expect(parseCode('nope')).toBeUndefined();
  });
  it('cleans while typing and notices strays', () => {
    expect(cleanCode(TIDE_SHAPE, 'k7o m')).toBe('K7M');
    expect(hasStray(TIDE_SHAPE, 'k7o m')).toBe(true);
    expect(hasStray(TIDE_SHAPE, 'K7M-4QX')).toBe(false);
    expect(cleanCode(RAFT_SHAPE, 'abcd2345xyz')).toBe('ABCD2345');
  });
  it('groups, spells and links', () => {
    expect(groupCode('ABCD2345', '-')).toBe('ABCD-2345');
    expect(spellCode('ABCD2345')).toBe('A B C D, 2 3 4 5');
    expect(joinUrl('https://o.example', 'ABCD2345')).toBe('https://o.example/join?c=ABCD2345');
  });
  it('finds an eight-symbol code in a message, not in ordinary words', () => {
    expect(findCode(RAFT_SHAPE, 'Our tide code is ABCD-2345. https://o.example/join?c=ABCD2345')).toBe('ABCD2345');
    expect(findCode(RAFT_SHAPE, 'come home soon, bring that nice tart')).toBeNull();
    expect(findCode(RAFT_SHAPE, 'hgkwmnpq')).toBe('HGKWMNPQ');
  });
});
