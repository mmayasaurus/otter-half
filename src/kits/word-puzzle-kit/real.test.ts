// The shipped constants against word-kit's real lists: this is where fairness is measured. Run with
// --reporter=verbose to see the numbers quoted in README.md, "Calibration".
import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { RING_PACK_LIMITS, RING_VETO } from './data/ringPack';
import {
  answerPool, forgeRng, generateGrid, generateLadder, generateRack, generateRing, isExpected, RING_PACK, RING_PACK_MIN,
  RING_RULES, ringFromPack, ringFromWord, scramble, solveGrid, solveRing, warmUp,
} from './index';
import { searchForGrid } from './grid';
import { countRing, failedGate, maskOf, wordsInSet, type RingWords } from './ringCore';
import { GRID_BANDS, GRID_TRIES } from './tuning';

const dict = loadTestDictionary('core');
const seeds = Array.from({ length: 300 }, (_, i) => i * 7919 + 11);
const percent = (hits: number) => (hits / seeds.length) * 100;
const spread = (counts: number[]) => {
  const sorted = [...counts].sort((a, b) => a - b);
  return `${sorted[0]} / ${sorted[sorted.length >> 1]} / ${sorted[sorted.length - 1]}`;
};
const report = (line: string) => console.log(`[calibration] ${line}`);

it('never chooses or asks for a brand or an unkind word', () => {
  // word-kit keeps these on quiet.txt: a player who types one is credited, nobody has to.
  const quiet = 'google yahoo coke jeep snoopy taser moron idiot dummy fatty hag midget obese psycho gulag tarty noose'.split(' ');
  expect(quiet.filter((word) => dict.isCommon(word) || isExpected(dict, word))).toEqual([]);
  expect(quiet.filter((word) => !dict.has(word))).toEqual([]);
});

it('an early warmUp changes nothing but the moment the work is done', () => {
  const cold = loadTestDictionary('core');
  const warm = loadTestDictionary('core');
  warmUp(warm, 'pool', 'ring', 'ladder4', 'ladder5');
  for (const d of [cold, warm]) warmUp(d);
  const play = (d: typeof dict) => [
    generateGrid(d, forgeRng(3), { size: 4, minLength: 3 }), generateRing(d, forgeRng(3)),
    generateLadder(d, forgeRng(3), { length: 5, distance: 4 }),
  ];
  expect(play(warm)).toEqual(play(cold));
}, 60_000);

describe('letter pools', () => {
  it.each([4, 5] as const)('size %i', (size) => {
    const minLength = size === 4 ? 3 : 4;
    generateGrid(dict, forgeRng(0), { size, minLength }); // indexes are built on first use
    const started = performance.now();
    const made = seeds.map((seed) => searchForGrid(dict, forgeRng(seed), { size, minLength }));
    const average = (performance.now() - started) / seeds.length;
    const grids = made.map((m) => m.grid);
    const planted = percent(made.filter((m) => m.tries > GRID_TRIES).length);
    const relaxed = percent(grids.filter((g) => g.relaxed).length);
    report(`grid ${size}x${size}: fallback ${planted.toFixed(1)}%, relaxed ${relaxed.toFixed(1)}%, tries ${spread(made.map((m) => m.tries))}, expected words ${spread(grids.map((g) => g.stats!.common))}, `
      + `all words ${spread(grids.map((g) => g.stats!.all))}, ${average.toFixed(1)} ms each`);
    for (const grid of grids) {
      const { denied, common, longestCommon } = solveGrid(dict, grid, 3);
      expect(denied).toEqual([]);
      expect(common.length).toBe(grid.stats!.common);
      if (grid.relaxed) continue;
      expect(common.length).toBeGreaterThanOrEqual(GRID_BANDS[size][0]);
      expect(common.length).toBeLessThanOrEqual(GRID_BANDS[size][1]);
      expect(longestCommon?.length).toBeGreaterThanOrEqual(6);
    }
    expect(planted).toBeLessThan(5);
    expect(relaxed).toBeLessThan(1);
    expect(average).toBeLessThan(400);
  }, 300_000);
});

describe('racks', () => {
  it.each([6, 7] as const)('%i letters', (length) => {
    const racks = seeds.map((seed) => generateRack(dict, forgeRng(seed), { length }));
    const relaxed = percent(racks.filter((r) => r.relaxed).length);
    report(`rack ${length}: relaxed ${relaxed.toFixed(1)}%, expected words ${spread(racks.map((r) => r.stats!.common))}`);
    for (const rack of racks) expect(dict.inBase(rack.letters.join(''))).toBe(false);
    expect(relaxed).toBeLessThan(2);
  }, 120_000);
});

describe('tangles', () => {
  it('no seven-letter answer ever comes out as a word', () => {
    for (const word of answerPool(dict, 7)) expect(dict.inBase(scramble(dict, word, forgeRng(5)))).toBe(false);
  }, 60_000);
});

describe('ladders', () => {
  it.each([[4, 3, 10], [4, 4, 10], [4, 5, 10], [4, 6, 10], [5, 3, 25], [5, 4, 25]] as const)(
    'length %i, distance %i', (length, distance, limit) => {
      const ladders = seeds.map((seed) => generateLadder(dict, forgeRng(seed), { length, distance }));
      const relaxed = percent(ladders.filter((l) => l.relaxed).length);
      report(`ladder ${length} letters, distance ${distance}: relaxed ${relaxed.toFixed(1)}%, par ${spread(ladders.map((l) => l.par))}`);
      for (const { start, target, commonPath } of ladders) {
        expect(dict.isCommon(start) && dict.isCommon(target)).toBe(true);
        expect(commonPath.every((w) => isExpected(dict, w))).toBe(true);
      }
      expect(relaxed).toBeLessThan(limit);
    }, 300_000);
});

describe('rings', () => {
  const words: RingWords = {
    withMask: (mask) => dict.byMask(mask, 'all'),
    isRequired: (w) => isExpected(dict, w),
    isAnswer: (w) => dict.isCommon(w) && !RING_VETO.includes(w),
    isDenied: (w) => dict.isDenied(w),
  };
  it('every ring in the pack passes every gate', () => {
    expect(RING_PACK.length).toBeGreaterThanOrEqual(RING_PACK_MIN);
    expect(new Set(RING_PACK).size).toBe(RING_PACK.length);
    expect(RING_RULES).toMatchObject(RING_PACK_LIMITS);
    const failures: string[] = [];
    const required: number[] = [];
    for (const ring of RING_PACK) {
      expect(ring).toMatch(/^[a-z]{7}$/);
      const mask = maskOf(ring);
      const count = countRing(words, wordsInSet(words, mask), mask, ring[0]);
      const gate = failedGate(words, count, mask, ring[0], RING_RULES);
      if (gate) failures.push(`${ring} ${gate}`);
      required.push(count.required.length);
    }
    report(`ring pack: ${RING_PACK.length} rings on ${new Set(RING_PACK.map(maskOf)).size} letter sets, required ${spread(required)}`);
    expect(failures).toEqual([]);
  }, 120_000);
  it('solveRing agrees with the gates, petals run a to z', () => {
    for (let i = 0; i < 40; i++) {
      const puzzle = ringFromPack(i * 13);
      expect(puzzle.petals.join('')).toBe([...puzzle.petals].sort((a, b) => (a < b ? -1 : 1)).join(''));
      const { required, bonus, fullBlooms } = solveRing(dict, puzzle);
      expect(required.length).toBeGreaterThanOrEqual(RING_RULES.required[0]);
      expect(required.length).toBeLessThanOrEqual(RING_RULES.required[1]);
      expect(bonus.length).toBeLessThan(RING_RULES.bonusMax);
      expect(fullBlooms.length).toBeGreaterThan(0);
      expect([...bonus, ...fullBlooms].filter((w) => dict.isDeniedForm(w))).toEqual([]);
    }
  });
  it('practice rings hardly ever relax', () => {
    const rings = seeds.map((seed) => generateRing(dict, forgeRng(seed)));
    report(`practice rings: relaxed ${percent(rings.filter((r) => r.relaxed).length).toFixed(1)}%`);
    expect(rings.some((r) => r.relaxed)).toBe(false);
  }, 120_000);
  it('couples can make rings from everyday words', () => {
    const usable = [7, 8].flatMap((n) => answerPool(dict, n)).filter((w) => new Set(w).size === 7);
    const refused = usable.filter((w) => !ringFromWord(dict, w).ok);
    report(`custom rings: ${usable.length - refused.length} of ${usable.length} fitting answers work`);
    expect(refused.length / usable.length).toBeLessThan(0.1);
    expect(refused.map((w) => ringFromWord(dict, w)).filter((r) => !r.ok && r.reason === 'too-many-answers')).toEqual([]);
    expect(ringFromWord(dict, 'holiday').ok).toBe(true);
    // Friendly letters, as names and private words have them, make long rings.
    for (const name of ['adelinr', 'aeinrts']) expect(ringFromWord(dict, name)).toMatchObject({ ok: true });
  }, 60_000);
});
