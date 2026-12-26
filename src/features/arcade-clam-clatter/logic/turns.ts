// The Shared Wall (spec 4.8, 4.9): whose launch it is, covering, chalk lines, finds and high-tide marks.
import { rng } from '@/core/gamekit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { AIM_MAX, RULES_VERSION } from './constants';
import { applyLaunch, beforeOf, isCoreState, newCore, unpackWall, type LaunchOutcome } from './run';
import { otherSeat, type ChalkDoc, type CoreState, type Seat, type WallDoc, type WallLogDoc } from './types';

/** A partner's turn may be covered once it has been theirs for a full day. */
export const COVER_AFTER_MS = 86_400_000;
export const FIND_EVERY = 10;
export const MARKS: readonly number[] = [10, 20, 30, 40, 50, 60, 80, 100];
/** Launches each partner needs before a wall counts as something you did together. */
export const JOINT_LAUNCHES = 5;

export function isWallDoc(value: unknown): value is WallDoc {
  const w = value as Partial<WallDoc> | null | undefined;
  return !!w && typeof w === 'object' && isCoreState(w.core) && Array.isArray(w.seats) && w.seats.length === 2
    && (w.turn === 0 || w.turn === 1) && typeof w.wallNo === 'number' && typeof w.moveNo === 'number' && !!w.by;
}

/** The calmer of the two; choppy only when both chose it. */
export function mergeComfort(a: ComfortLevel, b: ComfortLevel): ComfortLevel {
  if (a === 'calm' || b === 'calm') return 'calm';
  return a === 'choppy' && b === 'choppy' ? 'choppy' : 'rolling';
}

export function newWall(opts: { wallNo: number; seed: number; seats: [string, string]; comfort: ComfortLevel; at: number }): WallDoc {
  const { wallNo, seed, seats, comfort, at } = opts;
  return {
    v: 1, rulesVersion: RULES_VERSION, wallNo, comfort, seats, turn: 0, turnSince: at,
    core: newCore(seed, comfort === 'choppy' ? 'choppy' : 'standard', comfort),
    by: { launches: [0, 0], opened: [0, 0] }, clatterBy: null, moveNo: 0, last: null, startedAt: at,
  };
}

export function seatOf(wall: Pick<WallDoc, 'seats'>, memberId: string): Seat | null {
  const seat = wall.seats.indexOf(memberId);
  return seat === 0 || seat === 1 ? seat : null;
}

export function canCover(wall: WallDoc, seat: Seat, now: number, coverActive: boolean): boolean {
  return wall.core.status === 'playing' && wall.rulesVersion === RULES_VERSION && wall.turn !== seat
    && coverActive && now - wall.turnSince >= COVER_AFTER_MS;
}

/** 'turn' and 'cover' may launch; null may not. */
export function launchRight(wall: WallDoc, seat: Seat, now: number, coverActive: boolean): 'turn' | 'cover' | null {
  if (wall.core.status !== 'playing' || wall.rulesVersion !== RULES_VERSION) return null;
  if (wall.turn === seat) return 'turn';
  return canCover(wall, seat, now, coverActive) ? 'cover' : null;
}

export interface WallLaunch {
  wall: WallDoc;
  outcome: LaunchOutcome;
  /** This launch brought the wall to another ten rows: something washes up. */
  found: boolean;
  /** The high-tide mark this launch reached, if any. */
  mark: number | null;
  ashore: boolean;
}

const bump = (pair: [number, number], seat: Seat, by: number): [number, number] =>
  (seat === 0 ? [pair[0] + by, pair[1]] : [pair[0], pair[1] + by]);

export function launchOnWall(wall: WallDoc, seat: Seat, aim: number, opts: { at: number; coverActive: boolean }): WallLaunch {
  const right = launchRight(wall, seat, opts.at, opts.coverActive);
  if (!right) throw new Error('clam-clatter: not your launch');
  const { next, outcome } = applyLaunch(wall.core, aim, null);
  const moveNo = wall.moveNo + 1;
  const opened = outcome.opened.length;
  const ashore = next.status === 'ashore';
  const held = !ashore && next.rows > 0;
  return {
    wall: {
      ...wall, core: next, moveNo, turn: right === 'cover' ? wall.turn : otherSeat(seat), turnSince: opts.at,
      by: { launches: bump(wall.by.launches, seat, 1), opened: bump(wall.by.opened, seat, opened) },
      clatterBy: opened > wall.core.bestClatter ? seat : wall.clatterBy,
      last: {
        moveNo, seat, ...(right === 'cover' ? { cover: true as const } : {}), aim, before: beforeOf(wall.core),
        hits: outcome.hits, opened, bubbles: outcome.bubbles, at: opts.at,
      },
      ...(ashore ? { finishedAt: opts.at } : {}),
    },
    outcome, ashore, found: held && next.rows % FIND_EVERY === 0, mark: held && MARKS.includes(next.rows) ? next.rows : null,
  };
}

/** The wall as it stood before its latest launch, ready to be played again. */
export function coreBefore(wall: WallDoc): CoreState | null {
  const { last, core } = wall;
  if (!last || last.moveNo !== wall.moveNo || !unpackWall(last.before)) return null;
  const ashore = core.status === 'ashore';
  return { ...core, ...last.before, rowNo: core.rowNo - 1, rows: ashore ? core.rows : core.rows - 1, launches: core.launches - 1, status: 'playing' };
}

export const bringAshore = (wall: WallDoc, at: number): WallDoc =>
  ({ ...wall, core: { ...wall.core, status: 'ashore' }, finishedAt: at });

export const logOf = (wall: WallDoc): WallLogDoc => ({
  wallNo: wall.wallNo, rows: wall.core.rows, bestClatter: wall.core.bestClatter, launches: wall.core.launches, endedAt: wall.finishedAt ?? wall.turnSince,
});
export const logId = (wallNo: number): string => `w${String(wallNo).padStart(5, '0')}`;

/** Did both of you really hold this one? */
export const isJointWall = (wall: Pick<WallDoc, 'by'>): boolean => wall.by.launches.every((n) => n >= JOINT_LAUNCHES);

/** A chalk line belongs to one moment of one wall. Any launch wipes it. */
export function liveChalk(chalk: ChalkDoc | null | undefined, wall: WallDoc): number | null {
  if (!chalk || wall.core.status !== 'playing' || chalk.wallNo !== wall.wallNo || chalk.moveNo !== wall.moveNo) return null;
  return Number.isInteger(chalk.aim) && chalk.aim >= -AIM_MAX && chalk.aim <= AIM_MAX ? chalk.aim : null;
}

/** The order in which finds wash up for this couple: the same on both phones. */
export const findOrder = <T>(finds: readonly T[], seed: number): T[] => rng(seed).shuffle([...finds]);
