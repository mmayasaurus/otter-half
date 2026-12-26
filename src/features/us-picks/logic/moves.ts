// Whose move it is, and what the hub shows first (spec 4.11). Home loads this at every start: import nothing but types.ts.
import { DRIFT_MS, type MemberId, type Pick, type PickDoc, type Stage } from '../types';

export type Move = 'mine' | 'theirs' | 'either' | 'none';

export function moveOf(p: PickDoc, me: MemberId): Move {
  if (p.status !== 'open') return 'none';
  switch (p.stage) {
    case 'swipe': case 'runoff': case 'rank': {
      const halves = p.halves?.[p.stage] ?? {};
      if (halves[me] === undefined) return 'mine';
      return Object.keys(halves).length >= 2 ? 'none' : 'theirs';
    }
    case 'list': case 'choose': return p.strike?.lister === me ? 'mine' : 'theirs';
    case 'strike': return p.strike?.striker === me ? 'mine' : 'theirs';
    case 'tide': case 'none': return 'either';
    case 'turn': return 'none';
  }
}

export const hasHalf = (p: PickDoc, stage: Stage, member: MemberId | undefined): boolean =>
  member !== undefined && p.halves?.[stage]?.[member] !== undefined;

export const isDrifted = (p: PickDoc, now: number): boolean => now - p.movedAt > DRIFT_MS;

const RANK: Record<Move, number> = { mine: 0, either: 1, none: 2, theirs: 3 };
export function hubPicks(picks: readonly Pick[], me: MemberId, now: number): { fresh: Pick[]; drifted: Pick[] } {
  const open = picks
    .filter((p) => p.status === 'open' && !p.deletedAt)
    .sort((a, b) => RANK[moveOf(a, me)] - RANK[moveOf(b, me)] || b.movedAt - a.movedAt || (a.id < b.id ? 1 : -1));
  return { fresh: open.filter((p) => !isDrifted(p, now)), drifted: open.filter((p) => isDrifted(p, now)) };
}

/** What Home may say about Fair Pick today: a move of mine, or a half of mine that is in. */
export function todayPick(picks: readonly Pick[], me: MemberId, now: number): { pick: Pick; state: 'open' | 'saved-for-partner' } | null {
  const { fresh } = hubPicks(picks, me, now);
  const mine = fresh.find((p) => moveOf(p, me) === 'mine');
  if (mine) return { pick: mine, state: 'open' };
  const kept = fresh.find((p) => moveOf(p, me) === 'theirs' && hasHalf(p, p.stage, me));
  return kept ? { pick: kept, state: 'saved-for-partner' } : null;
}
