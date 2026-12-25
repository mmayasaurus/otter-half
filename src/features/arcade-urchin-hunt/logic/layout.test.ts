import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { cellsOf, nbrs, packBits, rowCol, unpackBits } from './grid';
import { boardFor, floodCells, generatePool, generatePoolSliced, huntGen, layoutFor, countsFor, quickPool, quickStartCell, urchinTotal } from './layout';
import { deduce, solvesFrom, type View } from './solver';
import { dip, newPool, poolStatus } from './pool';
import { OUCH_LIMIT, SPECS, cellCount, type BoardSpec } from './spec';

const POOLS = { s: SPECS.s, m: SPECS.m, l: SPECS.l, q: SPECS.q } as const;

/** Corners first, then edges, then anywhere. */
function firstCell(spec: BoardSpec, i: number): number {
  const n = cellCount(spec);
  const corners = [0, spec.cols - 1, n - spec.cols, n - 1];
  if (i < 4) return corners[i]!;
  const r = rng(9_000 + i).fork('first');
  if (i < 40) return r.int(0, 1) ? r.int(0, spec.cols - 1) : r.int(0, spec.rows - 1) * spec.cols;
  return r.int(0, n - 1);
}

describe('layoutFor', () => {
  // Rules version 1: these strings may only change together with RULES_VERSION.
  const golden: Record<keyof typeof SPECS, string> = {
    s: 'QDkAgAAIAAAaAQ', m: 'CDAAAAADAJgkAEgJSAUE', l: 'AAQQAAAAAgpAUCJl1xIEQIBkgCAA', q: 'CgIAAIEIBIICgAkEEA', hunt: 'U0hACBAoHQUMABAaLIgI',
  };
  it.each(Object.keys(SPECS) as (keyof typeof SPECS)[])('pins the layout of %s', (id) => {
    const spec = SPECS[id];
    const layout = layoutFor(spec, 20_260_704, id === 'hunt' ? null : 27, 1);
    expect(packBits(layout)).toBe(golden[id]);
    expect(layoutFor(spec, 20_260_704, id === 'hunt' ? null : 27, 1)).toEqual(layout);
    expect(cellsOf(unpackBits(golden[id], cellCount(spec)))).toEqual(cellsOf(layout));
  });

  it('places the right number of urchins and thins out after 200 tries', () => {
    expect(urchinTotal(layoutFor(SPECS.l, 5, 40, 0))).toBe(30);
    expect(urchinTotal(layoutFor(SPECS.l, 5, 40, 199))).toBe(30);
    expect(urchinTotal(layoutFor(SPECS.l, 5, 40, 200))).toBe(29);
    expect(urchinTotal(layoutFor(SPECS.l, 5, 40, 799))).toBe(27);
    expect(urchinTotal(layoutFor(SPECS.hunt, 5, null, 3))).toBe(29);
  });

  it('differs between seeds, first cells and generations', () => {
    const base = packBits(layoutFor(SPECS.m, 11, 33, 0));
    expect(packBits(layoutFor(SPECS.m, 12, 33, 0))).not.toBe(base);
    expect(packBits(layoutFor(SPECS.m, 11, 34, 0))).not.toBe(base);
    expect(packBits(layoutFor(SPECS.m, 11, 33, 1))).not.toBe(base);
  });

  it('hands the same cached board to every caller', () => {
    expect(boardFor(SPECS.s, 3, 9, 0)).toBe(boardFor(SPECS.s, 3, 9, 0));
    expect(boardFor(SPECS.s, 3, 9, 0).layout).toEqual(layoutFor(SPECS.s, 3, 9, 0));
  });
});

describe('floodCells', () => {
  it('opens exactly the zero region and its rim', () => {
    for (let i = 0; i < 60; i++) {
      const layout = layoutFor(SPECS.m, 700 + i, 55, 0);
      const counts = countsFor(SPECS.m, layout);
      const got = floodCells(SPECS.m, counts, new Uint8Array(120), 55);
      // Reference: grow by repeated sweeps instead of a queue.
      const want = new Uint8Array(120);
      want[55] = 1;
      for (let grew = true; grew; ) {
        grew = false;
        for (let c = 0; c < 120; c++) {
          if (!want[c] || counts[c]) continue;
          for (const nb of nbrs(SPECS.m)[c]!) {
            if (!want[nb]) {
              want[nb] = 1;
              grew = true;
            }
          }
        }
      }
      expect(got.slice().sort((a, b) => a - b)).toEqual(cellsOf(want));
      expect(new Set(got).size).toBe(got.length);
      expect(got[0]).toBe(55);
      expect(got.some((c) => layout[c])).toBe(false);
    }
  });
});

describe('generated pools are fair', () => {
  it.each(Object.keys(POOLS) as (keyof typeof POOLS)[])('200 seeds of %s: safe start, no guess, solvable without an ouch', (id) => {
    const spec = POOLS[id];
    for (let i = 0; i < 200; i++) {
      const seed = rng(i).fork(`seed-${id}`).int(0, 0xffffffff);
      const first = firstCell(spec, i);
      const { gen } = generatePool(spec, seed, first);
      expect(gen).toBeLessThan(200);
      const { layout, counts } = boardFor(spec, seed, first, gen);
      expect(urchinTotal(layout)).toBe(spec.urchins);
      expect(layout[first]).toBe(0);
      expect(counts[first]).toBe(0);
      for (const nb of nbrs(spec)[first]!) expect(layout[nb]).toBe(0);
      expect(solvesFrom(spec, layout, first)).toBe(true);

      // Play it with nothing but certainties.
      let step = dip(newPool(spec, layout, counts), [first], 1);
      expect(step.opened.length).toBeGreaterThanOrEqual(4);
      while (poolStatus(step.state, OUCH_LIMIT) === 'open') {
        const view: View = { spec, counts, open: step.state.open, shown: step.state.ouch, total: spec.urchins };
        const { safe } = deduce(view);
        expect(safe.length).toBeGreaterThan(0);
        step = dip(step.state, [safe[i % safe.length]!], 1);
        expect(step.ouched).toEqual([]);
      }
      expect(poolStatus(step.state, OUCH_LIMIT)).toBe('cleared');
    }
  }, 60_000);

  it('finds the same generation in slices, pausing on the way', async () => {
    let t = 0;
    let pauses = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const io = { clock: () => (t += 5), pause: async () => void pauses++ };
      expect(await generatePoolSliced(SPECS.l, seed, 0, io)).toEqual(generatePool(SPECS.l, seed, 0));
    }
    expect(pauses).toBeGreaterThan(0);
  });
});

describe('Quick Dip board', () => {
  it('starts inside the pool and is the same on every phone', () => {
    for (let seed = 0; seed < 300; seed++) {
      const { row, col } = rowCol(SPECS.q, quickStartCell(seed));
      expect(row).toBeGreaterThanOrEqual(2);
      expect(row).toBeLessThanOrEqual(7);
      expect(col).toBeGreaterThanOrEqual(2);
      expect(col).toBeLessThanOrEqual(7);
    }
    const a = quickPool(4_000_000_001);
    expect(quickPool(4_000_000_001)).toEqual(a);
    expect(solvesFrom(SPECS.q, layoutFor(SPECS.q, 4_000_000_001, a.first, a.gen), a.first)).toBe(true);
  });
});

describe('hunt boards', () => {
  it('always have an opening of at least 8 cells', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const gen = huntGen(SPECS.hunt, seed * 7919);
      const { layout, counts } = boardFor(SPECS.hunt, seed * 7919, null, gen);
      let biggest = 0;
      for (let c = 0; c < layout.length; c++) {
        if (!layout[c] && counts[c] === 0) biggest = Math.max(biggest, floodCells(SPECS.hunt, counts, new Uint8Array(120), c).length);
      }
      expect(biggest).toBeGreaterThanOrEqual(8);
    }
  });
});
