// A best set by a sealed run must not tell the partner what is in the shell (spec 4.2 step 4). The document carries
// `hold`, the scope of the pair it belongs to, and `prev`, the best the partner may see until that pair opens.
// A free best may still be sent off in a blind duel, so it carries `before`, the best it replaced, and until the player
// has left the results screen `until`, the moment the partner sees it at the latest.
import type { BestEntry, ComfortLevel, MemberId } from '../types';
import type { ChallengeDoc } from './challenge';
import { asComfort } from './comfort';
import type { DayDoc } from './daily';
import type { PairView } from './sealed';
import { shiftDay } from './seeds';

export interface PriorBest { score: number; at: number; comfort: ComfortLevel; }
export interface BestDoc extends PriorBest {
  seed: number; rulesVersion: number; runs: number;
  hold?: string;
  prev?: PriorBest;
  before?: PriorBest;
  until?: number;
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

const UNOPENED_MS = 3 * 86_400_000;

/**
 * Both results are in, but I have not opened them yet: a best on show in a lobby would tell the reveal's ending. Only
 * for a while, so a reveal nobody ever opens (or one from before days remembered it) hides nothing for good.
 */
export function unopened(target: HoldTarget | undefined, bothIn: boolean, f: { seen: boolean; today: string; now: number; closedAt?: number }): boolean {
  if (!target || !bothIn || f.seen) return false;
  if (target.kind === 'daily') return target.raftDay >= shiftDay(f.today, -2);
  return f.now - (f.closedAt ?? f.now) < UNOPENED_MS;
}

/**
 * Must a best that carries `hold` stay out of `reader`'s sight, because its pair is sealed or they have not opened it?
 * `pair.theirsIn` is the owner's side. A closed duel without `closedAt` counts as closed long ago.
 */
export function heldBack(hold: string | undefined, f: {
  pair: PairView<unknown>; reader: MemberId | undefined; today: string; now: number;
  day?: Pick<DayDoc, 'seen'> | null; duel?: Pick<ChallengeDoc, 'status' | 'closedAt' | 'seen'> | null;
}): boolean {
  if (!hold) return false;
  const target = holdTarget(hold);
  const { pair, duel } = f;
  if (stillSealed(target, pair, { today: f.today, challengeOpen: duel?.status === 'open' })) return true;
  const daily = target?.kind === 'daily';
  const bothIn = pair.open && pair.mine !== undefined && pair.theirs !== undefined && (daily || !!duel);
  const seen = !!f.reader && !!(daily ? f.day?.seen : duel?.seen)?.[f.reader];
  return unopened(target, bothIn, { seen, today: f.today, now: f.now, closedAt: duel?.status === 'open' ? f.now : (duel?.closedAt ?? 0) });
}

/** The player is still on the results screen of this best and may yet send it as a blind duel. */
export const isFresh = (doc: Partial<BestDoc> | null | undefined, now: number): boolean => (doc?.until ?? 0) > now;

/**
 * What to show for a member: their best, or the one before it while the run behind the new one is sealed. `now` is
 * passed for the partner's best only: mine is never held back from me.
 */
export function shownBest(
  doc: Partial<BestDoc> | null | undefined, memberId: MemberId, sealed: boolean, now = Infinity,
): BestEntry | undefined {
  const best = sealed ? doc?.prev : isFresh(doc, now) ? doc?.before : doc;
  if (typeof best?.score !== 'number') return undefined;
  return { memberId, score: best.score, at: best.at ?? 0, comfort: asComfort(best.comfort) };
}
