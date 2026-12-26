// A series: the tally of a local best of five, and the merged view of the two half documents (spec 4.3 and 5).
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { SplashId } from './types';

export type RoundOutcome = 'a' | 'b' | 'tie';
export interface SeriesTally { a: number; b: number; played: number; over: boolean; winner?: RoundOutcome }

export const NEEDED = 3;
export const PLAYED_MAX = 5;

export const roundWinner = (a: number, b: number): RoundOutcome => (a > b ? 'a' : b > a ? 'b' : 'tie');

export function tally(rounds: readonly RoundOutcome[]): SeriesTally {
  const a = rounds.filter((r) => r === 'a').length;
  const b = rounds.filter((r) => r === 'b').length;
  const over = a >= NEEDED || b >= NEEDED || rounds.length >= PLAYED_MAX;
  return { a, b, played: rounds.length, over, ...(over ? { winner: roundWinner(a, b) } : {}) };
}

export interface HalfRound { splash: SplashId; points: number; raw: number; line: string; again?: number }
export interface SeriesHalfDoc {
  v: 1; rulesVersion: number; sid: string; startedAt: number; updatedAt: number;
  order: SplashId[]; comfort: ComfortLevel;
  /** Key: round index. Mine only. */
  rounds: Record<string, HalfRound>;
  closed?: 'finished';
}

export const PICK_UP_MS = 12 * 3_600_000;
export type SeriesStatus = 'finished' | 'open' | 'unfinished';
export interface SeriesRoundView { index: number; splash: SplashId; mine?: HalfRound; theirs?: HalfRound; outcome?: RoundOutcome }
/** `a` is me, `b` is my partner. */
export interface SeriesView {
  sid: string; startedAt: number; updatedAt: number; order: SplashId[];
  a: number; b: number; rounds: SeriesRoundView[]; status: SeriesStatus;
}

export function seriesView(mine: SeriesHalfDoc | undefined, theirs: SeriesHalfDoc | undefined, nowMs: number, newest: boolean): SeriesView | undefined {
  const one = mine ?? theirs;
  if (!one) return undefined;
  const keys = [...new Set([...Object.keys(mine?.rounds ?? {}), ...Object.keys(theirs?.rounds ?? {})])].map(Number).filter(Number.isInteger).sort((x, y) => x - y);
  const rounds = keys.map((index): SeriesRoundView => {
    const m = mine?.rounds[index];
    const t = theirs?.rounds[index];
    return { index, splash: (m ?? t)!.splash, mine: m, theirs: t, outcome: m && t ? roundWinner(m.points, t.points) : undefined };
  });
  const updatedAt = Math.max(mine?.updatedAt ?? 0, theirs?.updatedAt ?? 0);
  const finished = mine?.closed === 'finished' || theirs?.closed === 'finished';
  return {
    sid: one.sid, order: one.order, startedAt: Math.min(mine?.startedAt ?? Infinity, theirs?.startedAt ?? Infinity), updatedAt,
    a: rounds.filter((r) => r.outcome === 'a').length, b: rounds.filter((r) => r.outcome === 'b').length, rounds,
    status: finished ? 'finished' : newest && nowMs - updatedAt < PICK_UP_MS ? 'open' : 'unfinished',
  };
}

/** Pairs the halves by series, newest first. */
export function mergeSeries(mine: readonly SeriesHalfDoc[], theirs: readonly SeriesHalfDoc[], nowMs: number): SeriesView[] {
  const bySid = new Map<string, { mine?: SeriesHalfDoc; theirs?: SeriesHalfDoc }>();
  for (const half of mine) bySid.set(half.sid, { ...bySid.get(half.sid), mine: half });
  for (const half of theirs) bySid.set(half.sid, { ...bySid.get(half.sid), theirs: half });
  const start = (p: { mine?: SeriesHalfDoc; theirs?: SeriesHalfDoc }): number => Math.min(p.mine?.startedAt ?? Infinity, p.theirs?.startedAt ?? Infinity);
  return [...bySid.values()].sort((x, y) => start(y) - start(x))
    .flatMap((p, i) => seriesView(p.mine, p.theirs, nowMs, i === 0) ?? []);
}

/** Halves to delete on a visit: my own beyond the newest `keep`, a few at a time. */
export function oldHalves(mine: readonly SeriesHalfDoc[], keep = 20, atMost = 10): SeriesHalfDoc[] {
  return [...mine].sort((x, y) => y.startedAt - x.startedAt).slice(keep).slice(-atMost);
}
