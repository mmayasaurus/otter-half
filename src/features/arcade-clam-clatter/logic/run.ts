// A wall in play: packing it into a document, applying one launch, scoring (spec 4.6, 4.7) and the life of a solo run.
import { packCells, tryUnpackCells } from '@/kits/arcade-board-kit';
import type { ComfortLevel, RunContext, RunResult } from '@/kits/arcade-kit';
import {
  CELLS, COLS, KIND, LAUNCHES, LAUNCH_X_START, MAX_STEPS, PEARLS_CALM_EXTRA, PEARLS_MAX, PEARLS_START, RULES_VERSION, START_ROWS,
} from './constants';
import { advanceWall, startWall } from './rows';
import { runLaunch, type WallCells } from './sim';
import type { BeforeLaunch, CoreState, Ramp, RunDoc, Variant } from './types';

// ---------------------------------------------------------------- packing

export const packWall = (wall: WallCells): { kinds: string; hits: string } =>
  ({ kinds: packCells(wall.kinds, 3), hits: packCells(wall.hits, 8) });

/** Null when the strings are damaged. */
export function unpackWall(packed: { kinds: string; hits: string }): WallCells | null {
  const kinds = tryUnpackCells(packed.kinds, 3, CELLS);
  const hits = tryUnpackCells(packed.hits, 8, CELLS);
  return kinds && hits ? { kinds, hits } : null;
}

/** For states this app made itself or has already checked. */
export function wallOf(packed: { kinds: string; hits: string }): WallCells {
  const wall = unpackWall(packed);
  if (!wall) throw new Error('clam-clatter: the wall cannot be read');
  return wall;
}

const STATUSES: readonly unknown[] = ['playing', 'ashore', 'complete'];

/** Is this really a wall? Documents come from another phone, maybe from another version. */
export function isCoreState(value: unknown): value is CoreState {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<CoreState>;
  const numbers = [c.seed, c.rowNo, c.rows, c.launches, c.launchX, c.pearls, c.score, c.opened, c.bubbles, c.bestClatter];
  return numbers.every((n) => typeof n === 'number' && Number.isFinite(n))
    && (c.ramp === 'standard' || c.ramp === 'choppy') && STATUSES.includes(c.status)
    && typeof c.kinds === 'string' && typeof c.hits === 'string' && unpackWall({ kinds: c.kinds, hits: c.hits }) !== null;
}

// ---------------------------------------------------------------- one launch

export function newCore(seed: number, ramp: Ramp, comfort: ComfortLevel): CoreState {
  return {
    seed, ramp, ...packWall(startWall(seed, ramp)), rowNo: START_ROWS, rows: 0, launches: 0, launchX: LAUNCH_X_START,
    pearls: PEARLS_START + (comfort === 'calm' ? PEARLS_CALM_EXTRA : 0),
    score: 0, opened: 0, bubbles: 0, bestClatter: 0, status: 'playing',
  };
}

export const beforeOf = (core: CoreState): BeforeLaunch =>
  ({ kinds: core.kinds, hits: core.hits, launchX: core.launchX, pearls: core.pearls });

/** Points for the nth clam (from 0) of a launch, opened in this cell. */
export const openPoints = (cell: number, nth: number): number =>
  10 * (8 - Math.floor(cell / COLS)) + 10 * Math.min(nth, 8);

export const SWEEP_POINTS = 150;
export const ALL_FIFTEEN_POINTS = 200;

export interface LaunchOutcome {
  steps: number;
  hits: number;
  /** Cells in opening order. */
  opened: number[];
  bubbles: number;
  /** What this launch is worth in Fifteen Launches. */
  points: number;
  /** No clam left on the field. */
  sweep: boolean;
  /** The tide brought the last pearls home. */
  capped: boolean;
  /** The cup was already full, so some bubbles added nothing. */
  cupFull: boolean;
}

/** One launch, start to finish. `limit` is the number of launches in the run, or null for an open end. */
export function applyLaunch(core: CoreState, aim: number, limit: number | null): { next: CoreState; outcome: LaunchOutcome } {
  if (core.status !== 'playing') throw new Error('clam-clatter: this wall is not in play');
  const sim = runLaunch(wallOf(core), core.launchX, aim, core.pearls);
  const sweep = !sim.kinds.includes(KIND.clam);
  const launches = core.launches + 1;
  const complete = limit !== null && launches >= limit;
  let points = sim.hitCount + (sweep ? SWEEP_POINTS : 0) + (complete ? ALL_FIFTEEN_POINTS : 0);
  sim.opened.forEach((cell, nth) => { points += openPoints(cell, nth); });
  const outcome: LaunchOutcome = {
    steps: sim.steps, hits: sim.hitCount, opened: sim.opened, bubbles: sim.bubbles, points, sweep,
    capped: sim.steps >= MAX_STEPS && sim.landed < core.pearls, cupFull: core.pearls + sim.bubbles > PEARLS_MAX,
  };
  const landed: CoreState = {
    ...core, launches, launchX: sim.nextX ?? core.launchX, score: limit === null ? 0 : core.score + points,
    opened: core.opened + sim.opened.length, bubbles: core.bubbles + sim.bubbles, bestClatter: Math.max(core.bestClatter, sim.opened.length),
  };
  if (complete) return { next: { ...landed, ...packWall(sim), status: 'complete' }, outcome };
  const rowNo = core.rowNo + 1;
  const moved = advanceWall(sim, core.seed, rowNo, core.ramp);
  return {
    next: {
      ...landed, ...packWall(moved), rowNo, pearls: Math.min(PEARLS_MAX, core.pearls + sim.bubbles),
      rows: core.rows + (moved.ashore ? 0 : 1), status: moved.ashore ? 'ashore' : 'playing',
    },
    outcome,
  };
}

// ---------------------------------------------------------------- solo runs

export const limitOf = (variant: Variant): number | null => (variant === 'launch15' ? LAUNCHES : null);

/** Fifteen Launches is the same wall for everyone; only Endless toughens on choppy (spec 4.10). */
export const rampFor = (variant: Variant, comfort: ComfortLevel): Ramp =>
  (variant === 'endless' && comfort === 'choppy' ? 'choppy' : 'standard');

/** One saved run per free variant, one per daily, one per challenge. */
export function slotFor(variant: Variant, context: RunContext): string {
  if (context.kind === 'daily') return `daily-${context.raftDay}`;
  if (context.kind === 'challenge') return `c-${context.challengeId}`;
  return variant;
}

export function newRun(opts: {
  variant: Variant; context: RunContext; comfort: ComfortLevel; seed: number; runId: string; at: number;
}): RunDoc {
  const { variant, context, comfort, seed, runId, at } = opts;
  return {
    v: 1, rulesVersion: RULES_VERSION, variant, context, comfort, runId,
    core: newCore(seed, rampFor(variant, comfort), comfort), activeMs: 0, startedAt: at,
  };
}

export function isRunDoc(value: unknown): value is RunDoc {
  const run = value as Partial<RunDoc> | null | undefined;
  return !!run && typeof run === 'object' && typeof run.runId === 'string' && isCoreState(run.core);
}

/** 'count' is a run that ended but was cut off before its score went in. */
export function savedState(run: RunDoc | undefined): 'none' | 'resume' | 'count' | 'outdated' {
  if (!run || run.submitted) return 'none';
  if (run.rulesVersion !== RULES_VERSION) return 'outdated';
  return run.core.status === 'playing' ? 'resume' : 'count';
}

/** One launch counts for a minute at most, however long the phone lay on the table. */
export const LAUNCH_MS_MAX = 60_000;

export function launchSolo(run: RunDoc, aim: number): { run: RunDoc; outcome: LaunchOutcome } {
  const { next, outcome } = applyLaunch(run.core, aim, limitOf(run.variant));
  return { run: { ...run, core: next }, outcome };
}

export const addActive = (run: RunDoc, ms: number): RunDoc =>
  ({ ...run, activeMs: run.activeMs + Math.round(Math.max(0, Math.min(LAUNCH_MS_MAX, ms))) });

/** What the kit is told: points for Fifteen Launches, rows held for Endless. */
export function resultOf(run: RunDoc): RunResult {
  const { core } = run;
  return {
    gameId: 'arcade-clam-clatter', variantId: run.variant, seed: core.seed, rulesVersion: run.rulesVersion,
    score: run.variant === 'launch15' ? core.score : core.rows, durationMs: run.activeMs, comfort: run.comfort, context: run.context, runId: run.runId,
    detail: { opened: core.opened, clatter: core.bestClatter, bubbles: core.bubbles, pearls: core.pearls, launches: core.launches },
  };
}

/** Whether two copies of a saved run differ in anything the player would see. */
export const isOtherState = (a: RunDoc, b: RunDoc): boolean =>
  a.runId !== b.runId || a.core.launches !== b.core.launches || a.core.kinds !== b.core.kinds || a.core.hits !== b.core.hits;

/** Clams with their toes in the water: they come ashore unless this launch opens them. */
export const toesIn = (core: CoreState): number =>
  wallOf(core).kinds.subarray(7 * COLS, 8 * COLS).filter((k) => k === KIND.clam).length;

export const clamCount = (core: CoreState): number => wallOf(core).kinds.filter((k) => k === KIND.clam).length;

const DAY_MS = 86_400_000;

/** Which of my stored runs nobody will come back to (spec 5.2). */
export function isStaleRun(slot: string, run: Pick<RunDoc, 'submitted'> | null | undefined, updatedAt: number, now: number, yesterday: string): boolean {
  if (run?.submitted) return true;
  if (slot.startsWith('daily-')) return slot.slice('daily-'.length) < yesterday;
  return slot.startsWith('c-') && now - updatedAt > 14 * DAY_MS;
}
