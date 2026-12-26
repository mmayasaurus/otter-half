import { describe, expect, it } from 'vitest';
import { CELLS, KIND, PEARLS_MAX } from './constants';
import {
  ALL_FIFTEEN_POINTS, SWEEP_POINTS, addActive, applyLaunch, isCoreState, isRunDoc, isStaleRun, launchSolo, newCore, newRun, openPoints, packWall, rampFor,
  savedState, slotFor, unpackWall, wallOf,
} from './run';
import type { CoreState } from './types';
import type { WallCells } from './sim';

const GLYPH: Record<number, string> = { [KIND.bubble]: 'o', [KIND.left]: '<', [KIND.right]: '>' };
const row = (wall: WallCells, r: number): string =>
  Array.from(wall.kinds.slice(r * 7, r * 7 + 7), (k, c) => (k === KIND.clam ? String(wall.hits[r * 7 + c]) : GLYPH[k] ?? '.')).join(' ');
const withWall = (core: CoreState, cells: Record<number, [number, number]>): CoreState => {
  const wall = { kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) };
  for (const [i, [kind, hits]] of Object.entries(cells)) { wall.kinds[Number(i)] = kind; wall.hits[Number(i)] = hits; }
  return { ...core, ...packWall(wall) };
};

describe('the golden game (seed 1, standard, 6 pearls)', () => {
  const GAME: Array<[aim: number, from: number, hits: number, opened: number[], bubbles: number, nextX: number, steps: number, points: number, pearls: number]> = [
    [300, 168, 12, [19, 5, 17, 10], 2, 129, 133, 342, 8],
    [-420, 129, 0, [], 1, 98, 148, 0, 9],
    [0, 98, 9, [22, 16, 15], 0, 248, 93, 209, 9],
    [150, 248, 9, [34], 1, 299, 100, 49, 10],
    [-700, 299, 35, [42, 20, 24, 12], 2, 39, 229, 295, 12],
    [612, 39, 39, [24, 29, 42, 17, 22, 13, 21], 1, 181, 277, 589, 13],
  ];
  it('plays out launch by launch', () => {
    let core = newCore(1, 'standard', 'rolling');
    for (const [aim, from, hits, opened, bubbles, nextX, steps, points, pearls] of GAME) {
      expect(core.launchX).toBe(from);
      const { next, outcome } = applyLaunch(core, aim, 15);
      expect(outcome).toMatchObject({ hits, opened, bubbles, steps, points });
      expect([next.launchX, next.pearls]).toEqual([nextX, pearls]);
      core = next;
    }
    const wall = wallOf(core);
    expect([0, 1, 2, 3].map((r) => row(wall, r))).toEqual(['9 . o 11 11 . .', '8 o 8 . 13 . .', '7 5 < . . . .', '. 1 . . . . .']);
    expect(wall.kinds.slice(28).every((k) => k === 0)).toBe(true);
    expect(core).toMatchObject({ rowNo: 9, rows: 6, launches: 6, score: 342 + 209 + 49 + 295 + 589, opened: 19, bubbles: 7, bestClatter: 7, status: 'playing' });
  });
});

describe('when a run ends', () => {
  /** Straight up at the empty first column until the wall arrives. */
  it('a row that arrives in play lasts 8 launches, starting rows 1 and 2 last 6 and 7', () => {
    const lasts = (cell: number): number => {
      let core = withWall(newCore(3, 'standard', 'rolling'), { [cell]: [KIND.clam, 250] });
      core = { ...core, launchX: 12, pearls: 1 };
      let n = 0;
      while (core.status === 'playing') {
        // Keep only the clam under test: new rows are swept away again.
        core = { ...applyLaunch(core, 0, null).next, launchX: 12, pearls: 1 };
        n++;
        if (core.status === 'playing') {
          const wall = wallOf(core);
          const at = cell + 7 * n;
          core = withWall(core, { [at]: [KIND.clam, wall.hits[at]!] });
        }
      }
      return n;
    };
    expect(lasts(3)).toBe(8); // field row 0
    expect(lasts(10)).toBe(7);
    expect(lasts(17)).toBe(6);
  });
  it('rows held do not count the launch that lets the wall ashore', () => {
    const core = withWall(newCore(3, 'standard', 'rolling'), { 52: [KIND.clam, 200] });
    const { next } = applyLaunch({ ...core, rows: 11, launchX: 12 }, 0, null);
    expect(next).toMatchObject({ status: 'ashore', rows: 11, launches: 1 });
    expect(() => applyLaunch(next, 0, null)).toThrow();
  });
  it('the 15th launch completes without another step of the wall', () => {
    const core = { ...withWall(newCore(3, 'standard', 'rolling'), { 52: [KIND.clam, 200] }), launches: 14, rowNo: 17, launchX: 12, rows: 14 };
    const { next, outcome } = applyLaunch(core, 0, 15);
    expect(next).toMatchObject({ status: 'complete', launches: 15, rowNo: 17, rows: 14 });
    expect(wallOf(next).kinds[52]).toBe(KIND.clam);
    expect(outcome.points).toBe(ALL_FIFTEEN_POINTS);
  });
  it('an empty field is not an end, and is worth a clean sweep', () => {
    const core = { ...withWall(newCore(3, 'standard', 'rolling'), { 45: [KIND.clam, 1] }) };
    const { next, outcome } = applyLaunch(core, 0, 15);
    expect(outcome).toMatchObject({ opened: [45], sweep: true, points: 1 + 20 + SWEEP_POINTS });
    expect(next.status).toBe('playing');
  });
});

describe('scoring and pickups', () => {
  it('far clams and long clatters pay more, up to a cap', () => {
    expect([openPoints(0, 0), openPoints(52, 0), openPoints(3, 4), openPoints(3, 8), openPoints(3, 20)]).toEqual([80, 10, 120, 160, 160]);
  });
  it('keeps no points outside Fifteen Launches', () => {
    expect(applyLaunch(newCore(1, 'standard', 'rolling'), 300, null).next.score).toBe(0);
  });
  it('bubbles count from the next launch and stop at a full cup', () => {
    const core = { ...withWall(newCore(3, 'standard', 'rolling'), { 45: [KIND.bubble, 0] }), pearls: PEARLS_MAX };
    const { next, outcome } = applyLaunch(core, 0, null);
    expect([next.pearls, outcome.bubbles, outcome.cupFull]).toEqual([PEARLS_MAX, 1, true]);
  });
  it('calm starts with nine pearls and the same rows', () => {
    const calm = newCore(1, 'standard', 'calm');
    expect([calm.pearls, calm.kinds]).toEqual([9, newCore(1, 'standard', 'choppy').kinds]);
  });
});

describe('packing', () => {
  it('goes there and back in 32 and 84 characters', () => {
    const { next } = applyLaunch(newCore(77, 'choppy', 'calm'), 412, null);
    expect([next.kinds.length, next.hits.length]).toEqual([32, 84]);
    const back = JSON.parse(JSON.stringify(next)) as CoreState;
    expect(back).toEqual(next);
    expect(packWall(unpackWall(back)!)).toEqual({ kinds: next.kinds, hits: next.hits });
  });
  it('refuses damaged walls', () => {
    const core = newCore(1, 'standard', 'rolling');
    expect(isCoreState(core)).toBe(true);
    expect(isCoreState({ ...core, kinds: 'nope' })).toBe(false);
    expect(isCoreState({ ...core, rows: 'many' })).toBe(false);
    expect(isCoreState(null)).toBe(false);
  });
});

describe('solo runs', () => {
  const run = newRun({ variant: 'launch15', context: { kind: 'free' }, comfort: 'choppy', seed: 5, runId: 'r1', at: 1 });
  it('only Endless toughens on choppy', () => {
    expect([rampFor('launch15', 'choppy'), rampFor('endless', 'choppy'), rampFor('endless', 'calm')]).toEqual(['standard', 'choppy', 'standard']);
  });
  it('knows what to do with a saved run', () => {
    expect(isRunDoc(run)).toBe(true);
    expect(savedState(undefined)).toBe('none');
    expect(savedState(run)).toBe('resume');
    expect(savedState({ ...run, rulesVersion: 0 })).toBe('outdated');
    expect(savedState({ ...run, core: { ...run.core, status: 'complete' } })).toBe('count');
    expect(savedState({ ...run, core: { ...run.core, status: 'complete' }, submitted: true })).toBe('none');
  });
  it('ends after exactly 15 launches or ashore', () => {
    let cur = run;
    while (cur.core.status === 'playing') cur = addActive(launchSolo(cur, 340).run, 90_000);
    expect(cur.core.launches).toBeLessThanOrEqual(15);
    expect(cur.core.status === 'complete').toBe(cur.core.launches === 15);
    expect(cur.activeMs).toBe(cur.core.launches * 60_000);
  });
  it('gives every daily and challenge its own slot, and tidies old ones', () => {
    expect(slotFor('launch15', { kind: 'daily', raftDay: '2026-12-26' })).toBe('daily-2026-12-26');
    expect(slotFor('launch15', { kind: 'challenge', challengeId: 'abc' })).toBe('c-abc');
    expect(slotFor('endless', { kind: 'free' })).toBe('endless');
    const now = 100 * 86_400_000;
    const stale = (slot: string, ageDays: number, submitted?: true) => isStaleRun(slot, { submitted }, now - ageDays * 86_400_000, now, '2026-12-25');
    expect([stale('daily-2026-12-24', 1), stale('daily-2026-12-25', 1), stale('c-x', 13), stale('c-x', 15), stale('endless', 99), stale('endless', 0, true)])
      .toEqual([true, false, false, true, false, true]);
  });
});
