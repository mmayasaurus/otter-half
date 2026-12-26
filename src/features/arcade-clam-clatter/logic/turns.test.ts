import { describe, expect, it } from 'vitest';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { KIND, CELLS } from './constants';
import { applyLaunch, packWall } from './run';
import {
  COVER_AFTER_MS, bringAshore, canCover, coreBefore, findOrder, isJointWall, isWallDoc, launchOnWall, launchRight, liveChalk, logId, logOf, mergeComfort, newWall, seatOf,
} from './turns';
import type { WallDoc } from './types';

const fresh = (): WallDoc => newWall({ wallNo: 1, seed: 1, seats: ['ann', 'bo'], comfort: 'rolling', at: 1000 });
const go = (wall: WallDoc, seat: 0 | 1, aim: number, at = 2000, coverActive = false) => launchOnWall(wall, seat, aim, { at, coverActive });
/** The same wall with nothing on it, so that a launch cannot end it. */
const cleared = (wall: WallDoc, rows: number): WallDoc =>
  ({ ...wall, core: { ...wall.core, rows, ...packWall({ kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) }) } });

describe('turns', () => {
  it('alternate, and the partner starts where the first pearl landed', () => {
    const first = go(fresh(), 0, 300).wall;
    expect(first).toMatchObject({ turn: 1, turnSince: 2000, moveNo: 1, by: { launches: [1, 0], opened: [4, 0] }, clatterBy: 0 });
    expect(first.core).toMatchObject({ launchX: 129, pearls: 8, rows: 1, score: 0 });
    expect(first.last).toMatchObject({ moveNo: 1, seat: 0, aim: 300, opened: 4, bubbles: 2, before: { launchX: 168, pearls: 6 } });
    const second = go(first, 1, -420).wall;
    expect(second).toMatchObject({ turn: 0, moveNo: 2, by: { launches: [1, 1], opened: [4, 0] }, clatterBy: 0 });
  });
  it('are refused to the other partner, on another version and after the end', () => {
    const wall = fresh();
    expect(() => go(wall, 1, 0)).toThrow();
    expect(launchRight({ ...wall, rulesVersion: 2 }, 0, 0, true)).toBeNull();
    expect(launchRight(bringAshore(wall, 9), 0, 0, true)).toBeNull();
  });
  it('the first to make the best clatter keeps it', () => {
    const wall = { ...go(fresh(), 0, 300).wall, clatterBy: 0 as const };
    const tie = go({ ...wall, core: { ...fresh().core, bestClatter: 4 } }, 1, 300).wall;
    expect(tie.core.bestClatter).toBe(4);
    expect(tie.clatterBy).toBe(0);
  });
  it('knows its seats', () => {
    expect([seatOf(fresh(), 'ann'), seatOf(fresh(), 'bo'), seatOf(fresh(), 'cy')]).toEqual([0, 1, null]);
    expect(isWallDoc(fresh())).toBe(true);
    expect(isWallDoc({ ...fresh(), core: {} })).toBe(false);
  });
});

describe('covering', () => {
  const theirs = go(fresh(), 0, 300, 5000).wall; // bo's turn since 5000
  it('needs both switches and a full day', () => {
    expect(canCover(theirs, 0, 5000 + COVER_AFTER_MS - 1, true)).toBe(false);
    expect(canCover(theirs, 0, 5000 + COVER_AFTER_MS, true)).toBe(true);
    expect(canCover(theirs, 0, 5000 + COVER_AFTER_MS, false)).toBe(false);
    expect(canCover(theirs, 1, 5000 + COVER_AFTER_MS, true)).toBe(false); // it is bo's own turn
  });
  it('leaves the turn with the partner and starts a new day', () => {
    const at = 5000 + COVER_AFTER_MS;
    const { wall } = go(theirs, 0, 0, at, true);
    expect(wall).toMatchObject({ turn: 1, turnSince: at, last: { seat: 0, cover: true } });
    expect(launchRight(wall, 0, at + COVER_AFTER_MS - 1, true)).toBeNull();
    expect(launchRight(wall, 0, at + COVER_AFTER_MS, true)).toBe('cover');
    expect(launchRight(wall, 1, at, true)).toBe('turn');
  });
});

it('comfort is the calmer of the two', () => {
  const levels: ComfortLevel[] = ['calm', 'rolling', 'choppy'];
  expect(levels.map((a) => levels.map((b) => mergeComfort(a, b)))).toEqual([
    ['calm', 'calm', 'calm'], ['calm', 'rolling', 'rolling'], ['calm', 'rolling', 'choppy'],
  ]);
  expect(newWall({ wallNo: 1, seed: 1, seats: ['a', 'b'], comfort: 'calm', at: 0 }).core).toMatchObject({ pearls: 9, ramp: 'standard' });
  expect(newWall({ wallNo: 1, seed: 1, seats: ['a', 'b'], comfort: 'choppy', at: 0 }).core).toMatchObject({ pearls: 6, ramp: 'choppy' });
});

it('a chalk line lives until the next launch', () => {
  const wall = fresh();
  expect(liveChalk({ wallNo: 1, moveNo: 0, aim: -120 }, wall)).toBe(-120);
  expect(liveChalk({ wallNo: 1, moveNo: 0, aim: -120 }, go(wall, 0, 0).wall)).toBeNull();
  expect(liveChalk({ wallNo: 2, moveNo: 0, aim: -120 }, wall)).toBeNull();
  expect(liveChalk({ wallNo: 1, moveNo: 0, aim: 9000 }, wall)).toBeNull();
  expect(liveChalk(undefined, wall)).toBeNull();
});

describe('finds and marks', () => {
  it('come at every tenth row; marks only at some', () => {
    const at = (rows: number) => { const { found, mark } = go(cleared(fresh(), rows - 1), 0, 0); return [found, mark]; };
    expect([at(9), at(10), at(20), at(70), at(80)]).toEqual([[false, null], [true, 10], [true, 20], [true, null], [true, 80]]);
  });
  it('do not come with the launch that ends the wall', () => {
    const wall = fresh();
    const kinds = new Uint8Array(CELLS);
    const hits = new Uint8Array(CELLS);
    kinds[52] = KIND.clam;
    hits[52] = 250;
    const end = go({ ...wall, core: { ...wall.core, ...packWall({ kinds, hits }), rows: 10, launchX: 12 } }, 0, 0);
    expect(end).toMatchObject({ ashore: true, found: false, mark: null });
    expect(end.wall.finishedAt).toBe(2000);
    expect(logOf(end.wall)).toEqual({ wallNo: 1, rows: 10, bestClatter: 0, launches: 1, endedAt: 2000 });
  });
  it('wash up in one order for both phones', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(findOrder(ids, 42)).toEqual(findOrder(ids, 42));
    expect([...findOrder(ids, 42)].sort()).toEqual(ids);
  });
});

it('a wall counts for both once each has launched five times', () => {
  expect(isJointWall({ by: { launches: [5, 5], opened: [0, 0] } })).toBe(true);
  expect(isJointWall({ by: { launches: [9, 4], opened: [0, 0] } })).toBe(false);
  expect([logId(7), logId(12345)]).toEqual(['w00007', 'w12345']);
});

it('the latest launch can be played again from what is stored', () => {
  const wall = go(go(fresh(), 0, 300).wall, 1, -420).wall;
  const before = coreBefore(wall)!;
  expect(before).toMatchObject({ rowNo: 4, rows: 1, launches: 1, launchX: 129, pearls: 8, status: 'playing' });
  const again = applyLaunch(before, wall.last!.aim, null).next;
  expect([again.kinds, again.hits, again.launchX, again.pearls, again.rows, again.rowNo]).toEqual([
    wall.core.kinds, wall.core.hits, wall.core.launchX, wall.core.pearls, wall.core.rows, wall.core.rowNo,
  ]);
  expect(coreBefore(fresh())).toBeNull();
});
