// The arithmetic of Catch-up (spec 4.8): which commits to replay and how long each one stays. Pure.
import type { Comfort } from '@/kits/table-core-kit';

export type Speed = Comfort['speed'];

const PLAY_COMMITS = 8;
const PLAY_EVENTS = 24;
/** Reading time per step when nothing moves. */
const STILL_MS = 700;

export const speedFactor = (speed: Speed): number => (speed === 'off' ? 1 : speed);

/**
 * The commits a run is made of: the trailing records not decided by me, from the run's first commit on. A move the table
 * played for me (`auto`) counts as part of theirs: it travels in the same write, and I have not seen it either. When core
 * had to cut the run (or gives no `from`) they are taken until their events add up, or as the whole block.
 */
export function unseenRecords<T extends { n?: number; by: string; events: unknown[]; auto?: boolean }>(
  all: T[], me: string, run: { from?: number; events: unknown[]; truncated: boolean },
): T[] {
  const mine = (r: T): boolean => r.by === me && r.auto !== true;
  const first = run.truncated ? undefined : run.from;
  if (first !== undefined) {
    return all.slice(all.findLastIndex(mine) + 1).filter((r) => (r.n ?? 0) >= first);
  }
  let from = all.length;
  let events = 0;
  while (from > 0 && !mine(all[from - 1]!) && (run.truncated || events < run.events.length)) {
    from -= 1;
    events += all[from]!.events.length;
  }
  return all.slice(from);
}

/**
 * Keeps the last 8 commits or the last 24 events, whichever is fewer commits; the newest one always plays.
 * A commit whose every event is hidden from me makes no step: counting it would tell me something was done.
 */
export function planCatchUp<T extends { events: unknown[] }>(all: T[]): { play: T[]; earlier: number } {
  const turns = all.filter((t) => t.events.length > 0);
  let from = turns.length;
  let events = 0;
  while (from > 0 && turns.length - from < PLAY_COMMITS) {
    events += turns[from - 1]!.events.length;
    if (events > PLAY_EVENTS && from < turns.length) break;
    from -= 1;
  }
  return { play: turns.slice(from), earlier: from };
}

/** Shortest time one step stays up in a Catch-up of `totalSteps`. */
export function dwellMs(totalSteps: number, speed: Speed, reducedMotion: boolean): number {
  if (speed === 'off' || reducedMotion) return STILL_MS;
  const base = totalSteps <= 4 ? 600 : totalSteps <= 6 ? 520 : 450;
  return Math.round(base / speed);
}

/** After this long the shell moves on, whether or not the View called `onPlayed`. */
export function watchdogMs(events: number, speed: Speed): number {
  return Math.min(6000, Math.round((1500 + 350 * events) / speedFactor(speed)));
}
