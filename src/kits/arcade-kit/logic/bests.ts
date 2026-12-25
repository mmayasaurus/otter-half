// A best set by a sealed run must not tell the partner what is in the shell (spec 4.2 step 4). The document carries
// `hold`, the scope of the pair it belongs to, and `prev`, the best the partner may see until that pair opens.
import type { BestEntry, ComfortLevel, MemberId } from '../types';
import { asComfort } from './comfort';
import type { PairView } from './sealed';
import { shiftDay } from './seeds';

export interface PriorBest { score: number; at: number; comfort: ComfortLevel; }
export interface BestDoc extends PriorBest {
  seed: number; rulesVersion: number; runs: number;
  hold?: string;
  prev?: PriorBest;
}

export type HoldTarget = { kind: 'challenge'; id: string } | { kind: 'daily'; raftDay: string };

export function holdTarget(scope: string): HoldTarget | undefined {
  const id = scope.slice(2);
  if (!id) return undefined;
  return scope.startsWith('c.') ? { kind: 'challenge', id } : scope.startsWith('d.') ? { kind: 'daily', raftDay: id } : undefined;
}

/**
 * Is the pair still sealed on this phone? `theirsIn` is the owner's side. Without their document it counts as open once
 * the challenge is closed or the day has ended. Two days on nobody can dip or write a void for that day any more, so a
 * phone that was away for longer sees the best again instead of waiting forever.
 */
export function stillSealed(
  target: HoldTarget | undefined, pair: Pick<PairView<unknown>, 'open' | 'theirsIn'>, f: { challengeOpen: boolean; today: string },
): boolean {
  if (!target || pair.open) return false;
  if (target.kind === 'challenge') return pair.theirsIn || f.challengeOpen;
  if (target.raftDay < shiftDay(f.today, -2)) return false;
  return pair.theirsIn || target.raftDay >= f.today;
}

/** What to show for a member: their best, or the one before it while the run behind the new one is sealed. */
export function shownBest(doc: Partial<BestDoc> | null | undefined, memberId: MemberId, sealed: boolean): BestEntry | undefined {
  const best = sealed ? doc?.prev : doc;
  if (typeof best?.score !== 'number') return undefined;
  return { memberId, score: best.score, at: best.at ?? 0, comfort: asComfort(best.comfort) };
}
