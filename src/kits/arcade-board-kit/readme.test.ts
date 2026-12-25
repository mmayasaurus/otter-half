import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import {
  DRIFTWOOD_SHAPES, SHAPE_SETS, SHAPE_TONE, cellCoord, cellIndex, chainFrequency, chainSemitone, distinctRotations,
  findLibraryShape, fitsAt, floodFill, hexNeighbors, inBounds, makeBag, neighbors4, neighbors8, packCells, packedLength,
  rotateShape, rotationShift, rowCells, shapeAt, shapeKey, shapeSize, tokenLabel, unpackCells,
} from './index';

// Every value README.md states next to an example.
describe('README examples', () => {
  const g = { cols: 8, rows: 14 };

  it('grid and packing', () => {
    expect([cellIndex(g, 2, 1), inBounds(g, 8, 0)]).toEqual([10, false]);
    expect(cellCoord(g, 10)).toEqual({ col: 2, row: 1 });
    expect(neighbors4({ cols: 3, rows: 3 }, 4)).toEqual([1, 5, 7, 3]);
    expect(neighbors8({ cols: 3, rows: 3 }, 0)).toEqual([1, 4, 3]);
    expect(hexNeighbors({ cols: 4, rows: 3 }, 5)).toEqual([6, 10, 9, 4, 1, 2]);
    expect(rowCells(g, 1)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(floodFill(g, 0, () => true, hexNeighbors)).toHaveLength(112);
    expect(packCells([9, 0, 15, 6, 1], 4)).toBe('kPYQ');
    expect([...unpackCells('kPYQ', 4, 5)]).toEqual([9, 0, 15, 6, 1]);
    expect(packedLength(112, 4)).toBe(75);
  });

  it('shapes, bags, labels and pitch', () => {
    const tee = shapeAt('tee', 1);
    expect(rotateShape(tee, -1)).toBe(DRIFTWOOD_SHAPES.tee);
    expect(shapeSize(tee)).toEqual({ w: 2, h: 3 });
    expect(shapeKey(DRIFTWOOD_SHAPES.stub)).toBe('0,0;1,0');
    expect(distinctRotations(DRIFTWOOD_SHAPES.zig)).toHaveLength(2);
    expect(rotationShift(shapeAt('plank'), shapeAt('plank', 1))).toEqual({ dc: 1, dr: -2 });
    expect(findLibraryShape([[7, 3], [8, 3]])).toEqual({ id: 'stub', turns: 0 });
    expect(fitsAt(g, tee, 3, 0, () => true)).toBe(true);
    expect(SHAPE_TONE.tee).toBe('drift');
    const bag = makeBag(SHAPE_SETS.stacker, rng('seed').fork('pieces'));
    for (let i = 0; i < 13; i++) bag.next();
    const resumed = makeBag(SHAPE_SETS.stacker, rng('seed').fork('pieces'), { skip: bag.drawn });
    expect(resumed.peek(20)).toEqual(bag.peek(20));
    expect(tokenLabel('teal')).toBe('Teal wave');
    expect([chainSemitone(5), chainFrequency(5)]).toEqual([12, 1046.5]);
  });
});
