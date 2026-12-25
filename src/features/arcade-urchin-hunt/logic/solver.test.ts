import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { chebyshev } from './grid';
import { boardFor, generatePool } from './layout';
import { deduce, hintCell, solvesFrom, type View } from './solver';
import { dip, newPool, poolStatus } from './pool';
import { drawn, mask } from './fixtures';
import { SPECS } from './spec';

function view(rows: string[], open: string[], shown?: string[], total?: number): View {
  const { spec, counts, layout } = drawn(rows);
  const v: View = { spec, counts, open: mask(open), shown: shown ? mask(shown) : new Uint8Array(layout.length), total: total ?? spec.urchins };
  v.open.forEach((o, c) => {
    if (o && layout[c]) throw new Error('fixture opens an urchin');
  });
  return v;
}

describe('deduce, one constraint', () => {
  it('a number with as many covered neighbours as urchins names them all', () => {
    const v = view(['*..'], ['.oo']);
    expect(deduce(v)).toMatchObject({ urchins: [0], safe: [] });
    expect(deduce(v).because.get(0)).toEqual([1]);
  });
  it('a number already satisfied by an exposed urchin frees the rest', () => {
    const v = view(['*..', '...'], ['.o.', '...'], ['o..', '...']);
    const d = deduce(v);
    expect(d.urchins).toEqual([]);
    expect(d.safe).toEqual([2, 3, 4, 5]);
    expect(d.because.get(2)).toEqual([1]);
  });
});

describe('deduce, pairs of constraints', () => {
  it('solves the 1-2-1 wall', () => {
    // Top row covered; urchins under the two 1s. The open row reads 1 2 1 in the middle.
    const v = view(['.*.*.', '.....', '.....'], ['.....', 'ooooo', 'ooooo']);
    const d = deduce(v);
    expect(d.urchins).toEqual([1, 3]);
    expect(d.safe).toEqual([0, 2, 4]);
    expect(d.because.get(2)!.length).toBeGreaterThan(0);
  });
  it('uses a subset: 1 beside 1 at the wall frees the third cell', () => {
    // Open row under a covered row; the left 1 sees cells 0-1, the next 1 sees cells 0-2 → cell 2 is safe.
    const v = view(['*......', '.......'], ['.......', 'oo.....'], undefined, 1);
    const d = deduce(v);
    expect(d.safe).toContain(2);
    expect(d.because.get(2)!.slice().sort((a, b) => a - b)).toEqual([7, 8]);
  });
});

describe('deduce, the urchins left', () => {
  it('no urchins left: everything still covered is safe, proven by the count alone', () => {
    const v = view(['*....', '.....', '.....'], ['.....', '.....', '....o'], ['o....', '.....', '.....']);
    // Cell 14 is a 0, so its neighbours follow locally; the far cells need the global count.
    const d = deduce(v);
    expect(d.safe).toHaveLength(13);
    expect(d.because.get(1)).toEqual([]);
  });
  it('joins pair reasoning on a small end game', () => {
    // The corner 1 pins the only urchin to cells 0 and 1, so the untouched far column has to be sand.
    const v = view(['*....', '.....'], ['.....', 'oo...']);
    const d = deduce(v);
    expect(d.safe).toEqual([2, 3, 4, 7, 8, 9]);
    expect(d.urchins).toEqual([]);
    expect([[5], [6]]).toContainEqual(d.because.get(4));
  });
  it('stays silent when the position is a true coin flip', () => {
    // Both covered cells touch the same two open 1s, and one urchin is left.
    const v = view(['*.', '..'], ['..', 'oo']);
    const d = deduce(v);
    expect(d.safe).toEqual([]);
    expect(d.urchins).toEqual([]);
  });
});

describe('solvesFrom', () => {
  it('uses the urchin count to settle a walled-in cell', () => {
    // Three urchins fence off the corner; all three are provable, so the corner has to be sand.
    const { spec, layout } = drawn(['....', '....', '..**', '..*.']);
    expect(solvesFrom(spec, layout, 0)).toBe(true);
  });
  it('is false for a forced guess', () => {
    // The fence hides four cells holding three urchins: nothing says which one is sand.
    const { spec, layout } = drawn(['.....', '.....', '..***', '..*.*', '..***']);
    expect(solvesFrom(spec, layout, 0)).toBe(false);
  });
  it('is false when the start is an urchin or outside the pool', () => {
    const { spec, layout } = drawn(['...*.', '.....', '.....']);
    expect(solvesFrom(spec, layout, 3)).toBe(false);
    expect(solvesFrom(spec, layout, -1)).toBe(false);
  });
});

describe('hintCell', () => {
  it('is always safe, close by, and available in every position of a fair pool', () => {
    for (let i = 0; i < 40; i++) {
      const spec = i % 2 ? SPECS.m : SPECS.l;
      const r = rng(i).fork('hint');
      const seed = r.int(0, 0xffffffff);
      const first = r.int(0, spec.cols * spec.rows - 1);
      const { gen } = generatePool(spec, seed, first);
      const { layout, counts } = boardFor(spec, seed, first, gen);
      let state = dip(newPool(spec, layout, counts), [first], 1).state;
      let near = first;
      while (poolStatus(state, 99) === 'open') {
        const v: View = { spec, counts, open: state.open, shown: state.ouch, total: spec.urchins };
        const hint = hintCell(v, near);
        expect(hint).not.toBeNull();
        expect(layout[hint!.cell]).toBe(0);
        for (const c of hint!.because) expect(state.open[c]).toBe(1);
        const nearest = Math.min(...deduce(v).safe.map((c) => chebyshev(spec, c, near)));
        expect(chebyshev(spec, hint!.cell, near)).toBe(nearest);
        // Wander off now and then, waking an urchin: the hint has to stay honest.
        const covered = [...state.open.keys()].filter((c) => !state.open[c] && !state.ouch[c]);
        near = r.chance(0.2) ? covered[r.int(0, covered.length - 1)]! : hint!.cell;
        state = dip(state, [near], 1).state;
      }
    }
  }, 60_000);
  it('has nothing to say when nothing is certain', () => {
    expect(hintCell(view(['*.', '..'], ['..', 'oo']), 2)).toBeNull();
  });
});
