// Tap Race — pure rules. Ten seconds, tap as fast as you can; most taps wins.
// The same three functions run on the host (authoritative), on the guest (prediction) and alone (solo).
import type { LiveInitContext, LiveReduceContext } from '@/core/live';

export const RACE_MS = 10_000;
/** Faster than any thumb: taps closer together than this (per player) are ignored as accidental doubles. */
export const MIN_TAP_GAP_MS = 25;

export interface RaceState {
  /** Tap count per member id. */
  taps: Record<string, number>;
  /** Play-clock time of each member's last counted tap (for the double-tap guard). */
  last: Record<string, number>;
}

export type RaceInput = { tap: 1 };

export interface RaceResult {
  /** Member id of the winner; null for a tie. Solo: the player. */
  winner: string | null;
  taps: Record<string, number>;
}

export function initRace({ players }: Pick<LiveInitContext, 'players'>): RaceState {
  return {
    taps: Object.fromEntries(players.map((id) => [id, 0])),
    last: Object.fromEntries(players.map((id) => [id, -MIN_TAP_GAP_MS])),
  };
}

export function reduceRace(state: RaceState, _input: RaceInput, ctx: Pick<LiveReduceContext, 'from' | 'at'>): RaceState {
  if (!(ctx.from in state.taps)) return state; // not in this race
  if (ctx.at >= RACE_MS) return state; // too late
  // `at`, not `elapsed`: two honest taps can reach the host in the same instant.
  if (ctx.at - state.last[ctx.from] < MIN_TAP_GAP_MS) return state;
  return {
    taps: { ...state.taps, [ctx.from]: state.taps[ctx.from] + 1 },
    last: { ...state.last, [ctx.from]: ctx.at },
  };
}

export function raceResult(state: RaceState, ctx: { elapsed: number }): RaceResult | null {
  if (ctx.elapsed < RACE_MS) return null;
  const ranked = Object.entries(state.taps).sort((a, b) => b[1] - a[1]);
  const tie = ranked.length > 1 && ranked[0][1] === ranked[1][1];
  return { winner: tie ? null : ranked[0][0], taps: state.taps };
}

/** Taps per second, one decimal, for the result screen. */
export function tapsPerSecond(taps: number): string {
  return (taps / (RACE_MS / 1000)).toFixed(1);
}

/** 0–1 position of a racer on the track: relative to whoever leads, so the lead otter is always in front. */
export function trackPosition(taps: number, state: RaceState): number {
  const lead = Math.max(20, ...Object.values(state.taps));
  return Math.min(1, taps / lead);
}
