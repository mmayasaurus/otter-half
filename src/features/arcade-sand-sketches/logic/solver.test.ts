import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { cluesOf, maskOfArt, runsOf } from './clues';
import { gradeOf, solveGrid, solveLine } from './solver';
import { BOAT, BOAT_OPEN } from './testArt';

function brute(clue: string, known: Uint8Array): Uint8Array | null {
  const n = known.length;
  let ones = 0;
  let zeros = 0;
  let any = false;
  for (let bits = 0; bits < 1 << n; bits++) {
    const line = Array.from({ length: n }, (_, k) => (bits >> k) & 1);
    if (line.some((v, k) => (known[k] === 1 && !v) || (known[k] === 2 && v))) continue;
    if (runsOf(line).join() !== clue) continue;
    any = true;
    ones |= bits;
    zeros |= ~bits & ((1 << n) - 1);
  }
  if (!any) return null;
  return Uint8Array.from({ length: n }, (_, k) => ((ones >> k) & 1 ? ((zeros >> k) & 1 ? 0 : 1) : 2));
}

describe('solveLine', () => {
  it('matches brute force for every clue of every length to 8', () => {
    const R = rng(4242);
    for (let n = 1; n <= 8; n++) {
      const clues = new Map<string, number[]>();
      for (let bits = 0; bits < 1 << n; bits++) {
        const runs = runsOf(Array.from({ length: n }, (_, k) => (bits >> k) & 1));
        clues.set(runs.join(), runs);
      }
      for (const [key, clue] of clues) {
        for (let t = 0; t < 6; t++) {
          const known = Uint8Array.from({ length: n }, () => (t === 0 || R.int(0, 9) < 6 ? 0 : R.int(1, 2)));
          expect([key, [...known], solveLine(clue, known)]).toEqual([key, [...known], brute(key, known)]);
        }
      }
    }
  });

  it('handles the textbook cases', () => {
    expect([...solveLine([5], [0, 0, 0, 0, 0])!]).toEqual([1, 1, 1, 1, 1]);
    expect([...solveLine([], [0, 0, 0])!]).toEqual([2, 2, 2]);
    expect([...solveLine([3], [0, 0, 0, 0, 0])!]).toEqual([0, 0, 1, 0, 0]);
    expect([...solveLine([2], [1, 0, 0, 0, 0])!]).toEqual([1, 1, 2, 2, 2]);
    expect(solveLine([3], [0, 2, 0])).toBeNull();
    expect(solveLine([1], [1, 0, 1])).toBeNull();
  });
});

describe('solveGrid', () => {
  it('solves the Heart in four rounds', () => {
    const heart = maskOfArt(['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..']);
    const r = solveGrid(5, cluesOf(heart, 5));
    expect(r).toMatchObject({ status: 'solved', rounds: 4 });
    if (r.status === 'solved') expect(r.grid).toEqual(heart.map((v) => (v ? 1 : 2)));
  });

  it('leaves exactly four grains of the boat open, and one given settles them', () => {
    const boat = maskOfArt(BOAT);
    const clues = cluesOf(boat, 5);
    const r = solveGrid(5, clues);
    expect(r.status).toBe('stuck');
    if (r.status === 'stuck') expect(r.unknown).toEqual(BOAT_OPEN);
    expect(solveGrid(5, clues, [{ i: 11, v: 2 }]).status).toBe('solved');
  });

  it('reports conflicting givens', () => {
    const clues = cluesOf(maskOfArt(['aa', '..']), 2);
    expect(solveGrid(2, clues, [{ i: 0, v: 2 }]).status).toBe('contradiction');
    expect(solveGrid(2, clues, [{ i: 0, v: 1 }, { i: 0, v: 2 }]).status).toBe('contradiction');
  });

  it('does not depend on the order lines are visited: the turned grid gives the turned answer', () => {
    const boat = maskOfArt(BOAT);
    const { rows, cols } = cluesOf(boat, 5);
    const a = solveGrid(5, { rows, cols });
    const b = solveGrid(5, { rows: cols, cols: rows });
    if (a.status === 'contradiction' || b.status === 'contradiction') throw new Error('unexpected');
    expect(b.rounds).toBe(a.rounds);
    expect(b.firstRound).toBe(a.firstRound);
    expect(b.grid).toEqual(a.grid.map((_, i) => a.grid[(i % 5) * 5 + Math.floor(i / 5)]!));
  });

  it('grades by rounds', () => {
    expect([1, 3, 4, 6, 7, 12].map(gradeOf)).toEqual(['gentle', 'gentle', 'standard', 'standard', 'deep', 'deep']);
  });
});
