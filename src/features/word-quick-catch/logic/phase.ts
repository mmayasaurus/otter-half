// Where a round stands for one partner, and what they can do next (spec 4.11). Pure.
import type { GameDoc, MemberId, RoundFacts, RoundKey, RoundNo, SheetDoc, Style } from '../types';
import { needsVerdict, scoreRound, standingChallenges } from './score';
import type { Pair, RoundScore, CatView } from './score';

export type RoundPhase =
  | 'locked' | 'running' | 'ready' | 'sealed' | 'opening' | 'reveal' | 'awaiting-verdicts' | 'appeal' | 'awaiting-appeal' | 'final';

export interface PhaseInput {
  round: RoundFacts;
  me: MemberId;
  partner: MemberId;
  style: Style;
  /** I started this round and its private run is still there. */
  running: boolean;
  /** Every earlier round of mine is played. */
  reachable: boolean;
}

export function roundPhase({ round, me, partner, style, running, reachable }: PhaseInput): RoundPhase {
  const mine = round.sides[me]!;
  const theirs = round.sides[partner]!;
  if (!mine.played) return !reachable ? 'locked' : running ? 'running' : 'ready';
  if (!theirs.played) return 'sealed';
  if (!mine.net || !theirs.net) return 'opening';
  if (!mine.judged) return 'reveal';
  if (!theirs.judged) return 'awaiting-verdicts';
  const score = scoreRound(round, style, [me, partner]);
  if (!mine.appeal && standingChallenges(score, me).length > 0) return 'appeal';
  if (!theirs.appeal && standingChallenges(score, partner).length > 0) return 'awaiting-appeal';
  return 'final';
}

export type WaitFor = 'play' | 'judge' | 'appeal' | 'opening' | 'wrap';
export type NextAction =
  | { kind: 'reveal' | 'running' | 'play'; n: RoundNo }
  | { kind: 'appeal'; n: RoundNo }
  | { kind: 'weigh' }
  | { kind: 'wait'; reason: WaitFor; n: RoundNo }
  | { kind: 'none' };

const WAITS: Partial<Record<RoundPhase, WaitFor>> = {
  sealed: 'play', opening: 'opening', 'awaiting-verdicts': 'judge', 'awaiting-appeal': 'appeal',
};

const NUMBERS: readonly RoundNo[] = [1, 2, 3];

export function nextAction(phases: readonly RoundPhase[], status: GameDoc['status'], weighed: boolean): NextAction {
  if (status === 'dropped') return { kind: 'none' };
  if (status === 'done') return { kind: weighed ? 'none' : 'weigh' };
  for (const [phase, kind] of [['reveal', 'reveal'], ['appeal', 'appeal'], ['running', 'running'], ['ready', 'play']] as const) {
    const i = phases.indexOf(phase);
    if (i >= 0) return { kind, n: NUMBERS[i]! };
  }
  const open = phases.findIndex((phase) => phase !== 'final');
  return open < 0
    ? { kind: 'wait', reason: 'wrap', n: 3 }
    : { kind: 'wait', reason: WAITS[phases[open]!] ?? 'opening', n: NUMBERS[open]! };
}

/** Lower comes first in the Lobby. */
export function urgency(action: NextAction): number {
  return ['reveal', 'appeal', 'running', 'play', 'weigh', 'wait', 'none'].indexOf(action.kind);
}

export type MarkControl = 'mark-same' | 'mark-split' | 'undo' | null;
/** The one thing `me` may still do about "the same or not" in a category of a round that is not final. */
export function markControl(view: CatView, me: MemberId): MarkControl {
  if (!view.relation || view.relation === 'exact') return null;
  if (!view.mark) return view.relation === 'stem' ? 'mark-split' : 'mark-same';
  return view.mark.undoneBy || view.mark.by === me ? null : 'undo';
}

/** The category the stepper opens at: the first one that wants a verdict and has none; past the last when all are given. */
export function firstUnjudged(score: RoundScore, round: RoundFacts, me: MemberId, partner: MemberId): number {
  const verdicts = round.sides[me]!.verdicts;
  const i = score.cats.findIndex((view) => needsVerdict(view, partner) && verdicts[view.cat] === undefined);
  return i < 0 ? score.cats.length : i;
}

export interface CastSummary {
  /** Over the rounds that are open on this phone. */
  totals: Record<MemberId, number>;
  matches: number;
  counted: number;
  /** Something counted may still change. */
  soFar: boolean;
}
export function castSummary(scores: readonly (RoundScore | null)[], [a, b]: Pair): CastSummary {
  const open = scores.filter((s) => s !== null);
  const sum = (id: MemberId) => open.reduce((n, s) => n + s.totals[id]!, 0);
  return {
    totals: { [a]: sum(a), [b]: sum(b) },
    matches: open.reduce((n, s) => n + s.matches, 0),
    counted: open.length,
    soFar: open.length > 0 && (open.length < scores.length || open.some((s) => s.provisional)),
  };
}

export type Glance = { kind: 'reveal'; n: RoundNo } | { kind: 'appeal' | 'play' | 'weigh' | 'wait' } | null;
/**
 * What the home card says about one cast, from the cast and the two sheets alone: it never opens a sealed net. Marks are not
 * looked at, so it may mention a "Really?" that a mark has just made moot.
 */
export function glance(game: Pick<GameDoc, 'status'>, mine: SheetDoc | undefined, theirs: SheetDoc | undefined): Glance {
  if (game.status === 'dropped') return null;
  if (game.status === 'done') return mine?.weighed === undefined ? { kind: 'weigh' } : null;
  const has = (record: Partial<Record<RoundKey, unknown>> | undefined, n: RoundNo) => record?.[`${n}`] !== undefined;
  const reveal = NUMBERS.find((n) => has(mine?.played, n) && has(theirs?.played, n) && !has(mine?.judged, n));
  if (reveal) return { kind: 'reveal', n: reveal };
  const appeal = NUMBERS.some((n) => has(mine?.judged, n) && has(theirs?.judged, n) && !has(mine?.appeals, n)
    && Object.values(theirs?.verdicts?.[`${n}`] ?? {}).includes('really'));
  if (appeal) return { kind: 'appeal' };
  return { kind: NUMBERS.some((n) => !has(mine?.played, n)) ? 'play' : 'wait' };
}
