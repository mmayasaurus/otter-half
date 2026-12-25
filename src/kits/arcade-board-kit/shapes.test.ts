import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { floodFill } from './grid';
import {
  DRIFTWOOD_SHAPES, SHAPE_SETS, SHAPE_TONE, anyPlacement, distinctRotations, findLibraryShape, findPlacements, fitsAt,
  makeShape, rotateShape, rotationShift, shapeAt, shapeCellsAt, shapeKey, shapeSize, type ShapeId,
} from './shapes';

// id, name, picture (rows top to bottom), distinct turns, default tone — transcribed from the spec.
const TABLE: Array<[ShapeId, string, string, number, string]> = [
  ['pearl', 'Pearl', '#', 1, 'pearl'],
  ['stub', 'Stub', '##', 2, 'drift'],
  ['twig', 'Twig', '###', 2, 'pale'],
  ['elbow', 'Elbow', '#./##', 4, 'moss'],
  ['plank', 'Plank', '####', 2, 'honey'],
  ['crate', 'Crate', '##/##', 1, 'russet'],
  ['tee', 'Tee', '###/.#.', 4, 'drift'],
  ['hook', 'Hook', '#./#./##', 4, 'honey'],
  ['crook', 'Crook', '.#/.#/##', 4, 'pale'],
  ['zig', 'Zig', '.##/##.', 2, 'moss'],
  ['zag', 'Zag', '##./.##', 2, 'tar'],
  ['spar', 'Spar', '#####', 2, 'honey'],
  ['brace', 'Brace', '#../#../###', 4, 'russet'],
  ['capstan', 'Capstan', '.#./###/.#.', 1, 'tar'],
  ['keg', 'Keg', '##/##/#.', 4, 'russet'],
  ['cask', 'Cask', '##/##/.#', 4, 'drift'],
  ['cradle', 'Cradle', '#.#/###', 4, 'pale'],
  ['mallet', 'Mallet', '###/.#./.#.', 4, 'moss'],
  ['oar', 'Oar', '#./#./#./##', 4, 'honey'],
  ['rudder', 'Rudder', '.#/.#/.#/##', 4, 'pale'],
  ['steps', 'Steps', '#../##./.##', 4, 'tar'],
];
const picture = (text: string) =>
  text.split('/').flatMap((line, r) => [...line].flatMap((ch, c) => (ch === '#' ? [[c, r] as [number, number]] : [])));
const DECK = { cols: 7, rows: 9 };

describe('the library', () => {
  it('matches the table cell for cell', () => {
    expect(Object.keys(DRIFTWOOD_SHAPES)).toEqual(TABLE.map((row) => row[0]));
    for (const [id, name, art, turns, tone] of TABLE) {
      const shape = DRIFTWOOD_SHAPES[id];
      expect(shape).toEqual({ id, name, cells: picture(art), turns: 0 });
      expect(distinctRotations(shape)).toHaveLength(turns);
      expect(SHAPE_TONE[id]).toBe(tone);
      expect(Object.isFrozen(shape) && Object.isFrozen(shape.cells) && Object.isFrozen(shape.cells[0])).toBe(true);
    }
  });

  it('is normalised and connected in every turn, and four turns come home', () => {
    for (const id of SHAPE_SETS.all) {
      for (let turns = 0; turns < 4; turns++) {
        const shape = shapeAt(id, turns);
        expect(shape.turns).toBe(turns);
        expect(Math.min(...shape.cells.map((c) => c[0]))).toBe(0);
        expect(Math.min(...shape.cells.map((c) => c[1]))).toBe(0);
        const g = { cols: 5, rows: 5 };
        const on = new Set(shapeCellsAt(g, shape, 0, 0));
        expect(floodFill(g, [...on][0]!, (i) => on.has(i))).toHaveLength(shape.cells.length);
      }
      expect(rotateShape(shapeAt(id, 3), 1)).toBe(DRIFTWOOD_SHAPES[id]);
    }
  });

  it('has the documented sets', () => {
    expect(SHAPE_SETS.stacker).toEqual(['twig', 'elbow', 'plank', 'crate', 'tee', 'hook', 'crook', 'zig', 'zag']);
    expect(SHAPE_SETS.upToFour).toEqual(['pearl', 'stub', ...SHAPE_SETS.stacker]);
    expect(SHAPE_SETS.all).toEqual([...SHAPE_SETS.upToFour, ...SHAPE_SETS.fives]);
    expect(SHAPE_SETS.fives.every((id) => DRIFTWOOD_SHAPES[id].cells.length === 5)).toBe(true);
  });
});

describe('rotation', () => {
  it('matches the pinned hook vector', () => {
    expect([0, 1, 2, 3].map((t) => shapeKey(shapeAt('hook', t)))).toEqual([
      '0,0;0,1;0,2;1,2', '0,0;1,0;2,0;0,1', '0,0;1,0;1,1;1,2', '2,0;0,1;1,1;2,1',
    ]);
  });

  it('accepts any integer and returns the same object for library shapes', () => {
    expect(shapeAt('tee', -1)).toBe(shapeAt('tee', 3));
    expect(shapeAt('tee', 9)).toBe(shapeAt('tee', 1));
    expect(rotateShape(shapeAt('tee', 1), 1)).toBe(shapeAt('tee', 2));
  });

  it('rotates custom shapes and keeps a rotated piece centred', () => {
    const custom = makeShape('boat', 'Boat', [[5, 5], [4, 5], [4, 4]]);
    expect(custom.cells).toEqual([[0, 0], [0, 1], [1, 1]]);
    expect(rotateShape(custom, 1)).toMatchObject({ id: 'boat', turns: 1, cells: [[0, 0], [1, 0], [0, 1]] });
    expect(shapeKey(rotateShape(rotateShape(custom, 1), 3))).toBe(shapeKey(custom));
    expect(rotationShift(shapeAt('plank'), shapeAt('plank', 1))).toEqual({ dc: 1, dr: -2 });
    expect(shapeSize(shapeAt('plank', 1))).toEqual({ w: 1, h: 4 });
  });

  it('rejects invalid custom shapes', () => {
    const ten = Array.from({ length: 10 }, (_, i) => [i, 0] as const);
    for (const cells of [[], [[0, 0], [0, 0]], [[0.5, 0]], ten]) {
      expect(() => makeShape('x', 'X', cells as Array<[number, number]>)).toThrow(RangeError);
    }
  });
});

describe('findLibraryShape', () => {
  it('finds every library shape at every turn, offset and cell order', () => {
    for (const id of SHAPE_SETS.all) {
      for (let turns = 0; turns < 4; turns++) {
        const shape = shapeAt(id, turns);
        const found = findLibraryShape([...shape.cells].reverse().map(([c, r]) => [c + 7, r - 3] as const));
        expect(found?.id).toBe(id);
        expect(shapeKey(shapeAt(id, found!.turns))).toBe(shapeKey(shape));
        expect(found!.turns).toBeLessThanOrEqual(turns);
      }
    }
  });

  it('never mirrors, and knows nothing about six cells', () => {
    expect(findLibraryShape(DRIFTWOOD_SHAPES.hook.cells.map(([c, r]) => [-c, r] as const))).toEqual({ id: 'crook', turns: 0 });
    expect(findLibraryShape(picture('######'))).toBeNull();
    expect(findLibraryShape([])).toBeNull();
  });
});

describe('placement', () => {
  it('is legal exactly inside the grid, at every edge and corner, for every shape', () => {
    const inside = (i: number) => {
      if (i < 0 || i >= 63) throw new Error(`asked about ${i}`);
      return true;
    };
    for (const id of SHAPE_SETS.all) {
      for (const shape of distinctRotations(DRIFTWOOD_SHAPES[id])) {
        const { w, h } = shapeSize(shape);
        for (let row = -2; row <= 10; row++) {
          for (let col = -2; col <= 8; col++) {
            const legal = col >= 0 && row >= 0 && col + w <= 7 && row + h <= 9;
            expect(fitsAt(DECK, shape, col, row, inside)).toBe(legal);
            expect(shapeCellsAt(DECK, shape, col, row).length === shape.cells.length).toBe(legal);
          }
        }
      }
    }
  });

  it('omits off-board cells from a ghost', () => {
    expect(shapeCellsAt(DECK, shapeAt('plank'), 5, 0)).toEqual([5, 6]);
    expect(shapeCellsAt(DECK, shapeAt('hook'), 0, -1)).toEqual([0, 7, 8]);
  });

  it('lists placements by turn, then row, then column, up to a limit', () => {
    const all = findPlacements({ cols: 3, rows: 2 }, shapeAt('stub'), () => true, true);
    expect(all).toEqual([
      { col: 0, row: 0, turns: 0 }, { col: 1, row: 0, turns: 0 }, { col: 0, row: 1, turns: 0 }, { col: 1, row: 1, turns: 0 },
      { col: 0, row: 0, turns: 1 }, { col: 1, row: 0, turns: 1 }, { col: 2, row: 0, turns: 1 },
    ]);
    expect(findPlacements({ cols: 3, rows: 2 }, shapeAt('stub'), () => true, false)).toEqual(all.slice(0, 4));
    expect(findPlacements({ cols: 3, rows: 2 }, shapeAt('stub'), () => true, true, 5)).toEqual(all.slice(0, 5));
  });

  it('anyPlacement agrees with brute force on 200 random decks', () => {
    const r = rng('placement');
    let yes = 0;
    let no = 0;
    for (let round = 0; round < 200; round++) {
      const fill = r.range(0.4, 0.85);
      const free = Array.from({ length: 63 }, () => !r.chance(fill));
      const base = DRIFTWOOD_SHAPES[r.pick(SHAPE_SETS.all)];
      for (const rotate of [false, true]) {
        let expected = false;
        for (const cells of (rotate ? [0, 1, 2, 3] : [0]).map((t) => rotateShape(base, t).cells)) {
          for (let at = 0; at < 63 && !expected; at++) {
            expected = cells.every(([c, y]) => (at % 7) + c < 7 && Math.floor(at / 7) + y < 9 && free[at + c + y * 7]);
          }
        }
        expect(anyPlacement(DECK, base, (i) => free[i]!, rotate)).toBe(expected);
        if (expected) yes++;
        else no++;
      }
    }
    expect(Math.min(yes, no)).toBeGreaterThan(40); // both answers are really exercised
  });
});
