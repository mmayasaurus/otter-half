import { describe, expect, it } from 'vitest';
import { cluesOf, maskOfArt } from './clues';
import { solveGrid } from './solver';
import { BOAT, BOAT_OPEN } from './testArt';
import { applyFlip, orderRepairs, suggestRepairs, suggestRepairsSliced, validatePicture } from './validate';

const boat = maskOfArt(BOAT);

describe('validatePicture', () => {
  it('wants enough traced and enough sand', () => {
    expect(validatePicture(new Uint8Array(100), 10)).toEqual({ kind: 'thin' });
    expect(validatePicture(new Uint8Array(100).fill(1, 0, 93), 10)).toEqual({ kind: 'full' });
  });
  it('is fair, stuck, or fair with givens', () => {
    expect(validatePicture(new Uint8Array(100).fill(1, 0, 30), 10)).toEqual({ kind: 'fair', rounds: 1, grade: 'gentle' });
    expect(validatePicture(boat, 5)).toEqual({ kind: 'stuck', unknown: BOAT_OPEN });
    expect(validatePicture(boat, 5, [{ i: 11, v: 2 }]).kind).toBe('fair');
  });
});

describe('suggestRepairs', () => {
  it('offers the boat its three flips in order, and one given first of all', () => {
    const r = suggestRepairs(boat, 5);
    expect(r.flips).toEqual([
      { kind: 'flip', i: 11, to: 1 }, { kind: 'flip', i: 24, to: 1 }, { kind: 'flip', i: 14, to: 0 },
    ]);
    expect(r.givens).toEqual({ kind: 'givens', cells: [{ i: 11, v: 2 }] });
    expect(orderRepairs(r)[0]).toEqual(r.givens);
  });

  it('only offers fixes that work, and prunes the givens', () => {
    const wide = new Uint8Array(100);
    BOAT.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '#') { wide[y * 10 + x] = 1; wide[(y + 5) * 10 + x + 5] = 1; }
    }));
    const r = suggestRepairs(wide, 10);
    for (const f of r.flips) {
      const m = wide.slice();
      m[f.i] = f.to;
      expect(validatePicture(m, 10).kind).toBe('fair');
    }
    const cells = r.givens!.cells;
    const clues = cluesOf(wide, 10);
    expect(solveGrid(10, clues, cells).status).toBe('solved');
    for (const g of cells) expect(solveGrid(10, clues, cells.filter((x) => x !== g)).status).toBe('stuck');
  });

  it('gives up on givens past eight', () => {
    const checks = Uint8Array.from({ length: 100 }, (_, i) => ((i + Math.floor(i / 10)) % 2));
    checks[0] = 0;
    const scattered = Uint8Array.from({ length: 100 }, (_, i) => (i % 11 === 0 ? 1 : 0));
    expect(suggestRepairs(scattered, 10).givens).toBeNull();
    expect(validatePicture(checks, 10).kind).not.toBe('thin');
  });

  it('gives the same answer in slices, and stops when told to', async () => {
    expect(await suggestRepairsSliced(boat, 5, () => false)).toEqual(suggestRepairs(boat, 5));
    expect(await suggestRepairsSliced(boat, 5, () => true)).toBeNull();
  });
});

it('gives an added grain a neighbour\'s ink', () => {
  const inks = new Uint8Array(9);
  inks[3] = 4;
  inks[1] = 2;
  expect(applyFlip(inks, 3, { kind: 'flip', i: 4, to: 1 }, 6)[4]).toBe(2);
  expect(applyFlip(new Uint8Array(9), 3, { kind: 'flip', i: 4, to: 1 }, 6)[4]).toBe(6);
  expect(applyFlip(inks, 3, { kind: 'flip', i: 1, to: 0 }, 6)[1]).toBe(0);
});
