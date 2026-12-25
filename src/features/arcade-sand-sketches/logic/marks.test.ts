import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { PUZZLES } from '../content/pack';
import { cluesOf, isSolved, maskOfArt } from './clues';
import { clueMarks, slipsOf, sniff } from './marks';

const line = (s: string): number[] => [...s].map(Number);

describe('clueMarks', () => {
  it('fades from the left, from the right, and from both ends', () => {
    expect(clueMarks([1, 2, 1], line('2120000000')).done).toEqual([true, false, false]);
    expect(clueMarks([1, 2, 1], line('0000000021')).done).toEqual([false, false, true]);
    expect(clueMarks([1, 2, 1], line('1200000021')).done).toEqual([true, false, true]);
  });

  it('stops at the first sand grain and at a run of the wrong length', () => {
    expect(clueMarks([1, 3, 2], line('10002112')).done).toEqual([false, false, true]);
    expect(clueMarks([1, 2], line('1122000')).done).toEqual([false, false]);
    expect(clueMarks([2, 1], line('1000000')).done).toEqual([false, false]);
  });

  it('finishes a line with or without its pebbles', () => {
    expect(clueMarks([2], line('01100'))).toEqual({ done: [true], lineDone: true, lineOff: false });
    expect(clueMarks([2], line('21122')).lineDone).toBe(true);
  });

  it('notices a full line that does not match', () => {
    expect(clueMarks([2], line('21222'))).toMatchObject({ lineDone: false, lineOff: true });
    expect(clueMarks([2], line('21220')).lineOff).toBe(false);
  });

  it('treats an empty clue as done until something is traced', () => {
    expect(clueMarks([], line('000'))).toEqual({ done: [], lineDone: true, lineOff: false });
    expect(clueMarks([], line('010')).lineDone).toBe(false);
  });
});

describe('slips and Sniff', () => {
  it('finds both kinds of slip', () => {
    expect(slipsOf(line('1212'), [1, 1, 0, 0])).toEqual([1, 2]);
    expect(slipsOf(line('0000'), [1, 1, 0, 0])).toEqual([]);
  });

  it('prefers the line with the most to give, rows first, then the lower index', () => {
    const clues = cluesOf(maskOfArt(['aaa', 'aaa', '...']), 3);
    expect(sniff(new Uint8Array(9), clues)).toEqual({ axis: 'row', index: 0, count: 3 });
    expect(sniff(Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 0, 0]), clues)).toEqual({ axis: 'row', index: 1, count: 3 });
    expect(sniff(new Uint8Array(9), clues, ['col'])).toEqual({ axis: 'col', index: 0, count: 1 });
  });

  it('can have nothing certain on one axis', () => {
    expect(sniff(new Uint8Array(9), { rows: [[1], [1], [1]], cols: [[3], [], []] }, ['row'])).toBeNull();
  });

  it('always finds a line on a slip-free partial grid of a bundled picture', () => {
    const R = rng(99);
    for (const p of PUZZLES) {
      const mask = maskOfArt(p.art);
      const clues = cluesOf(mask, p.size);
      const cells = mask.map((v) => (R.int(0, 9) < 5 ? 0 : v ? 1 : 2));
      if (!isSolved(cells, clues)) expect(sniff(cells, clues), p.id).not.toBeNull();
    }
  });
});
