import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { PACK_FORMAT, PackError, packCells, packedLength, tryUnpackCells, unpackCells, type BitsPerCell } from './pack';

const WIDTHS: BitsPerCell[] = [1, 2, 3, 4, 5, 6, 7, 8];

describe('packed boards', () => {
  // These vectors are a wire format. Never update one to make a test pass.
  it.each<[number[], BitsPerCell, string]>([
    [[1, 0, 1, 1, 0, 0, 0, 1], 1, 'sQ'],
    [[3, 0, 2, 1], 2, 'yQ'],
    [[5, 2, 7], 3, 'q4A'],
    [[9, 0, 15, 6, 1], 4, 'kPYQ'],
    [[17, 3, 30], 5, 'iPw'],
    [[63, 0, 33, 12], 6, '_AhM'],
    [[127, 1, 64], 7, '_gYA'],
    [[255, 0, 62], 8, '_wA-'],
  ])('packs %j at %i bits as %s', (cells, bits, packed) => {
    expect(packCells(cells, bits)).toBe(packed);
    expect([...unpackCells(packed, bits, cells.length)]).toEqual(cells);
  });

  it('is format 1 and packs an empty board as an empty string at every width', () => {
    expect(PACK_FORMAT).toBe(1);
    for (const bits of WIDTHS) {
      expect(packCells([], bits)).toBe('');
      expect(unpackCells('', bits, 0)).toHaveLength(0);
    }
  });

  it('round-trips random boards at every width', () => {
    const r = rng('pack');
    for (const bits of WIDTHS) {
      for (const count of [0, 1, 7, 8, 9, 63, 64, 112, 4096]) {
        const cells = Uint8Array.from({ length: count }, () => r.int(0, 2 ** bits - 1));
        const packed = packCells(cells, bits);
        expect(packed).toHaveLength(packedLength(count, bits));
        expect(packed).toMatch(/^[A-Za-z0-9_-]*$/);
        expect(unpackCells(packed, bits, count)).toEqual(cells);
      }
    }
  });

  it('knows the documented sizes', () => {
    expect([[112, 4], [120, 2], [63, 3], [81, 4], [144, 1], [56, 6]].map(([n, b]) => packedLength(n!, b as BitsPerCell)))
      .toEqual([75, 40, 32, 55, 24, 56]);
  });

  it('rejects values that do not fit, and never wraps them', () => {
    for (const bad of [2 ** 3, -1, 1.5, NaN, Infinity]) expect(() => packCells([0, bad], 3)).toThrow(PackError);
    expect(() => packCells([0], 9 as BitsPerCell)).toThrow(PackError);
    expect(() => packCells([0], 0 as BitsPerCell)).toThrow(PackError);
  });

  it('rejects bad characters and wrong lengths; tryUnpackCells returns null instead', () => {
    for (const [packed, count] of [['kPY=', 5], ['kP+Q', 5], ['kP\u00e9Q', 5], ['kPY', 5], ['kPYQA', 5], ['', 1]] as const) {
      expect(() => unpackCells(packed, 4, count)).toThrow(PackError);
      expect(tryUnpackCells(packed, 4, count)).toBeNull();
    }
    expect(tryUnpackCells(undefined as unknown as string, 4, 5)).toBeNull();
    expect([...tryUnpackCells('kPYQ', 4, 5)!]).toEqual([9, 0, 15, 6, 1]);
  });

  it('ignores non-zero padding bits', () => {
    expect([...unpackCells('sf', 1, 8)]).toEqual([1, 0, 1, 1, 0, 0, 0, 1]);
  });
});
