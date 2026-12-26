import { describe, expect, it } from 'vitest';
import { ROW_DROP, layoutHand, nearestSlot, type HandLayoutInput } from './handLayout';

const base = { card: 62, height: 87, minStrip: 28 };
const lay = (n: number, width: number, more: Partial<HandLayoutInput> = {}) => layoutHand({ ...base, n, width, ...more });

describe('layoutHand', () => {
  it('knows how many cards fit a row', () => {
    expect([336, 366, 406].map((w) => lay(1, w).perRow)).toEqual([10, 11, 13]);
    expect([336, 366, 406].map((w) => lay(1, w, { minStrip: 34 }).perRow)).toEqual([9, 9, 11]);
  });

  it('chooses one row, two rows or a sliding row', () => {
    expect(lay(10, 336)).toMatchObject({ mode: 'row', rows: [10] });
    expect(lay(11, 336)).toMatchObject({ mode: 'rows', rows: [6, 5] });
    expect(lay(20, 336)).toMatchObject({ mode: 'rows', rows: [10, 10] });
    expect(lay(21, 336).mode).toBe('scroll');
    expect(lay(11, 336, { overflow: 'scroll' }).mode).toBe('scroll');
    expect(lay(21, 336).contentWidth).toBe(62 + 20 * 34);
  });

  it('never leaves the box and never hides an index', () => {
    for (const width of [300, 336, 366, 406]) {
      for (let n = 1; n <= 20; n++) {
        const l = lay(n, width);
        if (l.mode === 'scroll') continue;
        for (const s of l.slots) {
          expect(s.x).toBeGreaterThanOrEqual(-0.01);
          expect(s.x + 62).toBeLessThanOrEqual(width + 0.01);
        }
        l.strips.forEach((strip, r) => l.rows[r]! > 1 && expect(strip).toBeGreaterThanOrEqual(28));
      }
    }
  });

  it('centres a small hand with a little air between cards', () => {
    const l = lay(3, 336);
    expect(l.strips).toEqual([68]);
    expect(l.slots[1]!.x).toBeCloseTo((336 - 62) / 2);
    expect(l.slots[0]!.x + l.slots[2]!.x + 62).toBeCloseTo(336);
  });

  it('bends a single row into an arc, unless it is flat, grouped or alone', () => {
    const l = lay(10, 336);
    expect(l.slots[0]!.rotate).toBeCloseTo(-7);
    expect(l.slots[9]!.rotate).toBeCloseTo(7);
    expect(l.slots[0]!.y).toBeCloseTo(0.35 * 49);
    for (const flat of [lay(10, 336, { flat: true }), lay(1, 336), lay(10, 336, { groups: [3] }), lay(12, 336)]) {
      expect(flat.slots.every((s) => s.rotate === 0)).toBe(true);
    }
  });

  it('marks the groups of the back row inside the strip that shows, not across the front row', () => {
    const two = lay(11, 336, { groups: [3, 3, 3] });
    expect(two.mode).toBe('rows');
    const back = two.brackets.filter((b) => b.side === 'above');
    const front = two.brackets.filter((b) => b.side === 'below');
    expect(back.length).toBeGreaterThan(0);
    expect(front.length).toBeGreaterThan(0);
    for (const b of back) expect(b.y).toBeLessThan(ROW_DROP);
    for (const b of front) expect(b.y).toBeGreaterThan(ROW_DROP + 80);
    // a line still ends where the next card covers its group
    for (const [i, b] of two.brackets.entries()) if (two.brackets[i + 1]?.side === b.side) expect(b.x + b.width).toBeLessThan(two.brackets[i + 1]!.x);
    expect(lay(7, 366, { groups: [3] }).brackets.map((b) => b.side)).toEqual(['below']);
  });
  it('sets groups apart and moves the row break to a group boundary nearby', () => {
    const one = lay(7, 366, { groups: [3] });
    expect(one.slots[3]!.x - one.slots[2]!.x).toBeCloseTo(one.strips[0]! + 8);
    expect(one.brackets).toHaveLength(1);
    expect(one.brackets[0]!.x).toBeCloseTo(one.slots[0]!.x);
    expect(one.brackets[0]!.x + one.brackets[0]!.width).toBeLessThan(one.slots[3]!.x);
    expect(lay(13, 336, { groups: [4, 4] }).rows).toEqual([8, 5]);
    expect(lay(13, 336, { groups: [3, 3] }).rows).toEqual([6, 7]);
    expect(lay(13, 336, { groups: [3] }).rows).toEqual([7, 6]);
    const tight = lay(10, 336, { groups: [3, 3, 3] });
    expect(tight.slots[9]!.x + 62).toBeLessThanOrEqual(336.01);
  });

  it('mirrors the overlap for a left-handed fan', () => {
    const right = lay(8, 336);
    const left = lay(8, 336, { mirrored: true });
    expect(left.slots.map((s) => s.x)).toEqual(right.slots.map((s) => s.x));
    expect(right.slots.map((s) => s.z)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(left.slots.map((s) => s.z)).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    const rows = lay(12, 336, { mirrored: true });
    expect(Math.min(...rows.slots.filter((s) => s.row === 1).map((s) => s.z))).toBeGreaterThan(Math.max(...rows.slots.filter((s) => s.row === 0).map((s) => s.z)));
  });

  it('handles an empty hand', () => {
    expect(lay(0, 336)).toMatchObject({ slots: [], rows: [0], mode: 'row' });
  });
});

describe('nearestSlot', () => {
  it('finds the gap under the finger, across rows, within the loose cards', () => {
    const l = lay(12, 336, { flat: true });
    expect(nearestSlot(l, l.slots[4]!.x + 3, 0, 0, 11)).toBe(4);
    expect(nearestSlot(l, l.slots[8]!.x, 46, 0, 11)).toBe(8);
    expect(nearestSlot(l, -200, 0, 3, 11)).toBe(3);
    expect(nearestSlot(l, 900, 90, 0, 11)).toBe(11);
  });
});
