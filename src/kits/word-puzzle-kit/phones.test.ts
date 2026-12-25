// Two phones, each with its own copy of the dictionary: what one makes, the other plays exactly the same.
import { describe, expect, it } from 'vitest';
import {
  checkLadder, fillWordSearch, forgeRng, GEN_VERSION, generateGrid, generateLadder, generateRack, generateRing,
  makeCipherPuzzle, parseCipher, parseGrid, parseLadder, parseRack, parseRing, parseSearchGrid, pickAnswer, scramble,
  solveGrid, solveRack, solveRing, wordFromPath,
} from './index';
import type { Dictionary } from '@/kits/word-kit';
import { FIXTURE_GRID_BAND, FIXTURE_RACK_BAND, fixtureDictionary } from './testing/fixture';

const phoneA = fixtureDictionary();
const phoneB = fixtureDictionary();
const overTheWire = <T>(payload: T): unknown => JSON.parse(JSON.stringify(payload));

const makeAll = (dict: Dictionary, seed: number) => ({
  answer: pickAnswer(dict, forgeRng(seed), { length: 6 }),
  grid: generateGrid(dict, forgeRng(seed), { size: 4, minLength: 3, band: FIXTURE_GRID_BAND }),
  lagoon: generateGrid(dict, forgeRng(seed), { size: 5, minLength: 4, band: FIXTURE_GRID_BAND, plantLongWord: true }),
  ring: generateRing(dict, forgeRng(seed)),
  rack: generateRack(dict, forgeRng(seed), { length: 7, band: FIXTURE_RACK_BAND }),
  tangle: scramble(dict, 'lantern', forgeRng(seed)),
  ladder: generateLadder(dict, forgeRng(seed), { length: 4, distance: 4 }),
  cipher: makeCipherPuzzle('See you by the kelp at eight.', forgeRng(seed)),
  search: fillWordSearch(['otter', 'kelp', 'raft', 'shell'], forgeRng(seed), {
    size: 9, directions: 'hard', hiddenMessage: 'hold my paw', isDenied: (w) => dict.isDenied(w),
  }),
});

describe('two phones', () => {
  it('make the same puzzles from the same seed', () => {
    expect(phoneA).not.toBe(phoneB);
    for (const seed of [1, 2, 3, 4, 5]) expect(makeAll(phoneB, seed)).toEqual(makeAll(phoneA, seed));
  });

  it('phone B reads phone A’s stored payloads and finds the same solutions', () => {
    const a = makeAll(phoneA, 77);
    const grid = parseGrid(overTheWire(a.grid))!;
    expect(grid).toEqual(a.grid);
    const [seenByA, seenByB] = [solveGrid(phoneA, a.grid, 3), solveGrid(phoneB, grid, 3)];
    expect(seenByB).toEqual(seenByA);
    for (const [word, path] of seenByA.paths) expect(wordFromPath(grid, path)).toBe(word);

    expect(solveRing(phoneB, parseRing(overTheWire(a.ring))!)).toEqual(solveRing(phoneA, a.ring));
    expect(solveRack(phoneB, parseRack(overTheWire(a.rack))!, 3)).toEqual(solveRack(phoneA, a.rack, 3));
    expect(parseCipher(overTheWire(a.cipher.puzzle))).toEqual(a.cipher.puzzle);
    expect(a.search.ok && parseSearchGrid(overTheWire(a.search.grid))).toEqual(a.search.ok && a.search.grid);
    const ladder = parseLadder(overTheWire(a.ladder))!;
    expect(checkLadder(phoneB, ladder.start, ladder.target)).toMatchObject({ par: a.ladder.par });
  });

  it('a puzzle from a newer build still parses and plays', () => {
    const newer = { ...makeAll(phoneA, 5).grid, gen: GEN_VERSION + 1 };
    const grid = parseGrid(overTheWire(newer))!;
    expect(grid.gen).toBe(GEN_VERSION + 1);
    expect(solveGrid(phoneB, grid, 3).common.length).toBeGreaterThan(0);
  });
});
