import { describe, expect, it } from 'vitest';
import { makeCipherPuzzle } from './cipher';
import { generateGrid } from './grid';
import { generateLadder } from './ladder';
import { parseCipher, parseGrid, parseLadder, parseRack, parseRing, parseSearchGrid } from './parse';
import { generateRack } from './rack';
import { generateRing } from './ring';
import { forgeRng } from './stream';
import { FIXTURE_GRID_BAND, FIXTURE_RACK_BAND, fixtureDictionary } from './testing/fixture';
import { fillWordSearch } from './wordSearch';

const dict = fixtureDictionary();
const rng = () => forgeRng(21);
const search = fillWordSearch(['otter', 'kelp', 'raft'], rng(), {
  size: 8, directions: 'medium', hiddenMessage: 'hello', isDenied: (w) => dict.isDenied(w),
});
if (!search.ok) throw new Error(search.reason);

const cases = {
  grid: { parse: parseGrid, good: generateGrid(dict, rng(), { size: 4, minLength: 3, band: FIXTURE_GRID_BAND }) },
  ring: { parse: parseRing, good: generateRing(dict, rng()) },
  rack: { parse: parseRack, good: generateRack(dict, rng(), { length: 7, band: FIXTURE_RACK_BAND }) },
  ladder: { parse: parseLadder, good: generateLadder(dict, rng(), { length: 4, distance: 3 }) },
  cipher: { parse: parseCipher, good: makeCipherPuzzle('Meet me by the tide pools.', rng()).puzzle },
  search: { parse: parseSearchGrid, good: search.grid },
} as const;

type Parse = (value: unknown) => unknown;
const parseOf = (name: keyof typeof cases) => cases[name].parse as Parse;
const good = (name: keyof typeof cases) => structuredClone(cases[name].good) as unknown as Record<string, unknown>;

describe.each(Object.keys(cases) as (keyof typeof cases)[])('parse %s', (name) => {
  it('accepts what its generator makes, also after a trip through JSON and from a newer build', () => {
    expect(parseOf(name)(good(name))).toEqual(good(name));
    const newer = JSON.parse(JSON.stringify({ ...good(name), gen: 2, someday: { extra: true } }));
    expect(parseOf(name)(newer)).toBe(newer);
  });
  it('rejects things that are no payload at all', () => {
    for (const bad of [null, undefined, 0, '', 'grid', [], {}, () => 1, new Map(), { gen: 1 }]) {
      expect(parseOf(name)(bad)).toBeNull();
    }
    for (const gen of [0, -1, 1.5, '1', null, undefined, Number.NaN]) {
      expect(parseOf(name)({ ...good(name), gen })).toBeNull();
    }
  });
});

describe('malformed payloads', () => {
  const table: [keyof typeof cases, Record<string, unknown>][] = [
    ['grid', { size: 6 }], ['grid', { size: 5 }], ['grid', { cells: ['a'] }], ['grid', { cells: Array(16).fill('Q') }],
    ['grid', { cells: Array(16).fill('ab') }], ['grid', { cells: new Array(16) }], ['grid', { stats: { common: -1, all: 2 } }],
    ['grid', { stats: null }],
    ['ring', { heart: 'E' }], ['ring', { heart: 'ab' }], ['ring', { petals: ['a', 'b'] }], ['ring', { petals: [...'aabcde'] }],
    ['ring', { heart: 'a', petals: [...'abcdef'] }], ['ring', { petals: 'abcdef' }],
    ['rack', { letters: [...'abcde'] }], ['rack', { letters: [...'abcdefgh'] }], ['rack', { letters: 'abcdefg' }],
    ['rack', { letters: ['qu', ...'abcde'] }],
    ['ladder', { par: 0 }], ['ladder', { par: 2.5 }], ['ladder', { start: 'tide', target: 'tide', commonPath: [] }],
    ['ladder', { start: 'tide', target: 'tides', commonPath: [] }], ['ladder', { start: 'Tide', commonPath: [] }],
    ['ladder', { start: 'tide', target: 'rope', commonPath: ['tide', 'rope'] }], ['ladder', { commonPath: null }],
    ['ladder', { start: 'tide', target: 'rope', commonPath: ['ride', 'rode', 'rope'] }], ['ladder', { commonPath: [1] }],
    ['cipher', { cipherText: 4 }], ['cipher', { digest: -1 }], ['cipher', { digest: 2 ** 33 }], ['cipher', { starters: [] }],
    ['cipher', { starters: { ab: 'c' } }], ['cipher', { starters: { a: 'C' } }], ['cipher', { starters: null }],
    ['search', { size: 7 }], ['search', { size: 9 }], ['search', { cells: Array(64).fill('') }], ['search', { placements: [] }],
    ['search', { placements: [null] }], ['search', { placements: [{ word: 'zzz', start: 0, dir: 0 }] }],
    ['search', { placements: [{ word: 'otter', start: 63, dir: 0 }] }], ['search', { placements: [{ word: 'otter', start: 0, dir: 8 }] }],
    ['search', { messageCells: [3, 3] }], ['search', { messageCells: [64] }], ['search', { messageCells: ['1'] }],
    ['search', { messageCells: null }],
  ];
  it.each(table)('%s %j', (name, change) => {
    expect(parseOf(name)({ ...good(name), ...change })).toBeNull();
  });
  it('a ladder whose shown path is sealed elsewhere still parses', () => {
    expect(parseLadder({ ...good('ladder'), commonPath: [] })).not.toBeNull();
  });
});
