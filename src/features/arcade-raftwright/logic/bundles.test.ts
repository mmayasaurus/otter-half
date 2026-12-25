// The bundle table is stored in documents as codes, so it is frozen here. A change needs a RULES_VERSION bump.
import { describe, expect, test } from 'vitest';
import {
  BUNDLE_COUNT, FAMILIES, ORIENTATIONS, PILE_SIZE, RECIPES, allBundles, bundle, bundleLabel, cellsKey, isBundleCode,
  mirrorCells, sameBundleTurned, turnCode, turnCycle,
} from './bundles';

const TABLE = [
  '1 peg 0,0',
  '2 twig 0,0;1,0',
  '3 twig 0,0;0,1',
  '4 slat 0,0;1,0;2,0',
  '5 slat 0,0;0,1;0,2',
  '6 elbow 0,0;0,1;1,1',
  '7 elbow 0,0;1,0;0,1',
  '8 elbow 0,0;1,0;1,1',
  '9 elbow 1,0;0,1;1,1',
  '10 spar 0,0;1,0;2,0;3,0',
  '11 spar 0,0;0,1;0,2;0,3',
  '12 crate 0,0;1,0;0,1;1,1',
  '13 hook 0,0;0,1;0,2;1,2',
  '14 hook 0,0;1,0;2,0;0,1',
  '15 hook 0,0;1,0;1,1;1,2',
  '16 hook 2,0;0,1;1,1;2,1',
  '17 hook 1,0;1,1;0,2;1,2',
  '18 hook 0,0;0,1;1,1;2,1',
  '19 hook 0,0;1,0;0,1;0,2',
  '20 hook 0,0;1,0;2,0;2,1',
  '21 tiller 0,0;1,0;2,0;1,1',
  '22 tiller 1,0;0,1;1,1;1,2',
  '23 tiller 1,0;0,1;1,1;2,1',
  '24 tiller 0,0;0,1;1,1;0,2',
  '25 zig 1,0;2,0;0,1;1,1',
  '26 zig 0,0;0,1;1,1;1,2',
  '27 zig 0,0;1,0;1,1;2,1',
  '28 zig 1,0;0,1;1,1;0,2',
  '29 beam 0,0;1,0;2,0;3,0;4,0',
  '30 beam 0,0;0,1;0,2;0,3;0,4',
  '31 knee 0,0;0,1;0,2;1,2;2,2',
  '32 knee 0,0;1,0;2,0;0,1;0,2',
  '33 knee 0,0;1,0;2,0;2,1;2,2',
  '34 knee 2,0;2,1;0,2;1,2;2,2',
  '35 thwart 0,0;2,0;0,1;1,1;2,1',
  '36 thwart 0,0;1,0;0,1;0,2;1,2',
  '37 thwart 0,0;1,0;2,0;0,1;2,1',
  '38 thwart 0,0;1,0;1,1;0,2;1,2',
  '39 crossbrace 1,0;0,1;1,1;2,1;1,2',
];

const TURNS = [1,3,2,5,4,7,8,9,6,11,10,12,14,15,16,13,18,19,20,17,22,23,24,21,26,25,28,27,30,29,32,33,34,31,36,37,38,35,39];

describe('bundle table', () => {
  test('39 codes, frozen', () => {
    expect(BUNDLE_COUNT).toBe(39);
    expect(allBundles().map((b) => `${b.code} ${b.family} ${cellsKey(b.cells)}`)).toEqual(TABLE);
  });

  test('orientation counts per family match the design table', () => {
    expect(FAMILIES.map((f) => ORIENTATIONS[f.id].length)).toEqual([1, 2, 2, 4, 2, 1, 8, 4, 4, 2, 4, 4, 1]);
  });

  test('turning is frozen, cycles in 1, 2 or 4 and comes home', () => {
    expect(allBundles().map((b) => turnCode(b.code))).toEqual(TURNS);
    for (const b of allBundles()) {
      const cycle = turnCycle(b.code);
      expect([1, 2, 4]).toContain(cycle.length);
      expect(turnCode(cycle.at(-1)!)).toBe(b.code);
      expect(cycle.every((c) => bundle(c).family === b.family)).toBe(true);
    }
  });

  test('turning never mirrors: a hook only reaches four of its eight orientations', () => {
    const cycle = turnCycle(13);
    expect(cycle).toHaveLength(4);
    const mirrored = cellsKey(mirrorCells(bundle(13).cells));
    expect(cycle.map((c) => cellsKey(bundle(c).cells))).not.toContain(mirrored);
    expect(sameBundleTurned(13, 17)).toBe(false);
    expect(sameBundleTurned(13, 15)).toBe(true);
  });

  test('recipes hold 18 bundles, 59 and 67 cells', () => {
    const cells = (id: 'standard' | 'choppy') =>
      RECIPES[id].reduce((n, [family, count]) => n + count * bundle(ORIENTATIONS[family][0]!).n, 0);
    const count = (id: 'standard' | 'choppy') => RECIPES[id].reduce((n, [, c]) => n + c, 0);
    expect([count('standard'), count('choppy')]).toEqual([PILE_SIZE, PILE_SIZE]);
    expect([cells('standard'), cells('choppy')]).toEqual([59, 67]);
  });

  test('labels read well', () => {
    expect(bundleLabel(10)).toBe('Spar, 4 cells, lying flat');
    expect(bundleLabel(11)).toBe('Spar, 4 cells, standing');
    expect(bundleLabel(1)).toBe('Peg, 1 cell');
    expect(bundleLabel(18)).toBe('Hook, 4 cells, mirrored, turned once');
  });

  test('code guard', () => {
    expect([0, 40, 1.5, '3', null].some(isBundleCode)).toBe(false);
    expect(isBundleCode(39)).toBe(true);
  });
});
