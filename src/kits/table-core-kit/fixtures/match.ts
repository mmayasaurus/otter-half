// Shorthand for tests that work on match documents without a session.
import { isPlanError, planCommit, planNewMatch } from '../machine';
import type { AnyTableGame, CommitContext, MatchPlan } from '../machine';
import type { NewMatchOptions, TableMatchDoc } from '../types';

export const SAM = 'm-sam';
export const ROBIN = 'm-robin';
export const ID = 'match-1';
export const T0 = 1_800_000_000_000;

export function newDoc(game: AnyTableGame, rules: unknown, o: Partial<NewMatchOptions<any>> = {}): TableMatchDoc {
  return planNewMatch(game, { mode: 'partner', rules, first: 0, ...o }, { matchId: ID, players: [SAM, ROBIN], me: SAM, now: T0 }).doc;
}

export function commit(doc: TableMatchDoc, game: AnyTableGame, who: string, move: unknown, ctx: Partial<CommitContext> = {}): MatchPlan {
  const plan = planCommit(doc, game, who, move, { matchId: ID, now: T0 + 1000, autoForced: () => true, strict: true, ...ctx });
  if (isPlanError(plan)) throw new Error(`${plan.error}: ${plan.message}`);
  return plan;
}

/** Plays a list of [member, move] pairs. */
export function playAll(doc: TableMatchDoc, game: AnyTableGame, moves: [string, unknown][]): TableMatchDoc {
  return moves.reduce((d, [who, move]) => commit(d, game, who, move).doc, doc);
}
