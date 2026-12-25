import { describe, expect, it } from 'vitest';
import { cluesOf, maskOfArt } from './clues';
import { commitStroke, withChanges } from './play';
import {
  applyCellPatch, cellKey, codeChanges, packFinished, redoPatch, seatOf, strokePatch, toGrid, undoPatch, unpackFinished,
  type CellMap,
} from './shared';

describe('shared grids', () => {
  it('keys grains in two characters and seats members by when they joined', () => {
    expect([0, 35, 36, 143].map(cellKey)).toEqual(['00', '0z', '10', '3z']);
    const members = [{ id: 'b', joinedAt: 2 }, { id: 'a', joinedAt: 1 }];
    expect([seatOf(members, 'a'), seatOf(members, 'b'), seatOf([], 'x')]).toEqual([0, 1, 0]);
  });

  it('merges different grains in either order, and the same grain to the later patch', () => {
    const a = { '00': 1, '01': 1 } as const;
    const b = { '02': 2, '05': 4 } as const;
    expect(applyCellPatch(applyCellPatch({}, a), b)).toEqual(applyCellPatch(applyCellPatch({}, b), a));
    expect(applyCellPatch(applyCellPatch({}, a), { '01': 4, '02': 2 })).toEqual({ '00': 1, '01': 4, '02': 2 });
    expect(applyCellPatch({ '00': 1 }, { '00': null })).toEqual({});
    expect(applyCellPatch(applyCellPatch({ '00': 1 }, { '00': null }), { '00': 2 })).toEqual({ '00': 2 });
    expect(applyCellPatch(undefined, { '03': 3 })).toEqual({ '03': 3 });
  });

  it('writes exactly what the stroke did', () => {
    const clues = cluesOf(maskOfArt(['aa.', 'a..', '...']), 3);
    const map: CellMap = { '08': 3 };
    const before = toGrid(map, 3).states;
    const changes = commitStroke(before, clues, new Set(), { cells: [0, 1], from: 0, to: 1 }, { autoPebble: true });
    const after = applyCellPatch(map, strokePatch(codeChanges(map, changes, 1)));
    expect(toGrid(after, 3).states).toEqual(withChanges(before, changes));
    expect(after['00']).toBe(2);
    expect(after['02']).toBe(4);
  });

  it('never undoes a grain the other seat changed afterwards', () => {
    const mine = codeChanges({}, [{ i: 0, before: 0, after: 1 }, { i: 1, before: 0, after: 1 }], 1);
    const map = applyCellPatch(applyCellPatch({}, strokePatch(mine)), { '01': 1 });
    expect(undoPatch(map, mine)).toEqual({ '00': null });
    expect(redoPatch({ '01': 1 }, mine)).toEqual({ '00': 2 });
  });

  it('restores a partner\'s grain with its owner when I undo clearing it', () => {
    const map: CellMap = { '00': 1 };
    const cleared = codeChanges(map, [{ i: 0, before: 1, after: 0 }], 1);
    expect(undoPatch(applyCellPatch(map, strokePatch(cleared)), cleared)).toEqual({ '00': 1 });
  });

  it('reads states and owners, ignoring anything it does not know', () => {
    const { states, owners } = toGrid({ '00': 1, '01': 2, '02': 3, '03': 4, zz: 9 } as unknown as CellMap, 2);
    expect([...states]).toEqual([1, 1, 2, 2]);
    expect([...owners]).toEqual([1, 2, 1, 2]);
  });

  it('packs a finished board', () => {
    const mask = Uint8Array.from([1, 1, 0, 0]);
    const { final, by } = packFinished({ '00': 1, '01': 2, '02': 4 }, mask, 2);
    const back = unpackFinished(final, by, 2);
    expect(back.mask).toEqual(mask);
    expect([...back.owners]).toEqual([1, 2, 0, 0]);
    expect(unpackFinished('!!', undefined, 2).mask).toBeNull();
  });
});
