import { describe, expect, it } from 'vitest';
import { bytesOf, type Bytes, SAND_BITS } from './board';
import { compact, refill } from './gravity';
import { Stream } from './prng';
import { board, cell } from './testkit';

const clear = (b: Bytes, cells: number[]): void => { for (const i of cells) b[i] &= SAND_BITS; };
const glassAt = (b: Bytes, i: number): number => (b[i] & 7) - 1;

describe('compact', () => {
  it('drops a column to the bottom in order and leaves sand where it is', () => {
    const b = bytesOf(board({}, { floor: ['s......', '.......', '.......', '.......', '.......', '.......', '.......', 'S......'] })).slice();
    const before = [0, 1, 2, 3, 4, 5, 6, 7].map((r) => glassAt(b, cell(0, r)));
    clear(b, [cell(0, 6), cell(0, 3)]);
    const falls = compact(b);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((r) => glassAt(b, cell(0, r)))).toEqual([-1, -1, before[0], before[1], before[2], before[4], before[5], before[7]]);
    expect(falls[0]).toEqual({ from: cell(0, 5), to: cell(0, 6) });
    expect([b[cell(0, 0)] >> 6, b[cell(0, 7)] >> 6, b[cell(0, 2)] >> 6]).toEqual([1, 2, 0]);
  });
  it('lets tiles pass through a hole', () => {
    const b = bytesOf(board({ '2,4': '#.' })).slice();
    const above = glassAt(b, cell(2, 3));
    clear(b, [cell(2, 5)]);
    expect(compact(b)[0]).toEqual({ from: cell(2, 3), to: cell(2, 5) });
    expect(glassAt(b, cell(2, 5))).toBe(above);
    expect(b[cell(2, 4)]).toBe(0x20);
  });
  it.each(['2.', 'dk'])('stops above a fixed cell (%s); the run below fills from its own top', (fixed) => {
    const b = bytesOf(board({ '2,4': fixed })).slice();
    const keep = b[cell(2, 4)];
    clear(b, [cell(2, 7), cell(2, 2)]);
    const falls = compact(b);
    expect(b[cell(2, 4)]).toBe(keep);
    expect(falls.map((f) => [f.from, f.to])).toEqual([
      [cell(2, 6), cell(2, 7)], [cell(2, 5), cell(2, 6)], [cell(2, 1), cell(2, 2)], [cell(2, 0), cell(2, 1)],
    ]);
    const { cells } = refill(b, new Stream(5), 6, false);
    expect(cells).toEqual([cell(2, 5), cell(2, 0)]);
  });
  it('merges the two runs once the barnacle is gone', () => {
    const b = bytesOf(board({ '2,4': '1.' })).slice();
    b[cell(2, 4)] = 0;
    clear(b, [cell(2, 6)]);
    compact(b);
    const { cells } = refill(b, new Stream(5), 6, false);
    expect(cells).toEqual([cell(2, 1), cell(2, 0)]);
  });
});

describe('refill', () => {
  it('draws columns left to right, each from the bottom up, from the stream in order', () => {
    const b = bytesOf(board({})).slice();
    clear(b, [cell(4, 0), cell(4, 1), cell(0, 0), cell(1, 0), cell(1, 1)]);
    const r = refill(b, new Stream(1234), 5, false);
    expect(r.cells).toEqual([cell(0, 0), cell(1, 1), cell(1, 0), cell(4, 1), cell(4, 0)]);
    const reference = new Stream(1234);
    expect(r.glasses).toEqual([1, 2, 3, 4, 5].map(() => reference.int(5)));
  });
  it('avoids lining up when asked to', () => {
    for (let seed = 0; seed < 200; seed++) {
      const b = bytesOf(board({ '1,0': 'a.', '2,0': 'a.' })).slice();
      clear(b, [cell(0, 0)]);
      expect(refill(b, new Stream(seed), 4, true).glasses[0]).not.toBe(0);
    }
  });
  it('pins the generator', () => {
    const s = new Stream(1);
    expect([s.int(6), s.int(6), s.int(6), s.int(6), s.int(6), s.int(6)]).toMatchInlineSnapshot(`
      [
        3,
        0,
        3,
        5,
        5,
        1,
      ]
    `);
    expect(s.s).toBe((1 + 6 * 0x6d2b79f5) >>> 0);
  });
});
