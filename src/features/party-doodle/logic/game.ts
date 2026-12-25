// One round as a Match kit game: the guesser is seat 0 and the only mover (spec 4.4). Pure.
import { IllegalMove, defineGame } from '@/core/match/game';
import type { MatchRng } from '@/core/match/rng';
import { closeEnough, normalizeGuess } from '@/kits/party-play-kit';
import { GUESS_MAX_LEN, ID, MAX_GUESSES, STALE_DAYS, TITLE } from '../config';
import { isWarm } from './match';
import type { Guess, RoundConfig, RoundMove, RoundState, Verdict } from './types';
import { unveil, unveilAlts } from './veil';
import { letterCount, letterPositions, maxHints } from './words';

export const GUESSER = 0;
export const DRAWER = 1;

export function initialState(config: RoundConfig): RoundState {
  return {
    v: 1, k: config.rid, a: config.a, alts: config.alts, tier: config.tier,
    maxHints: maxHints(letterCount(unveil(config.a, config.rid))),
    guesses: [], hints: [], outcome: null, points: 0,
  };
}

export const worthOf = (s: Pick<RoundState, 'tier' | 'hints'>): number => Math.max(0, s.tier - s.hints.length);
export const guessesLeft = (s: Pick<RoundState, 'guesses'>): number => MAX_GUESSES - s.guesses.length;

/** What is wrong with a guess before anything is sent; null when it may be played. */
export function guessProblem(s: Pick<RoundState, 'guesses'>, text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed || !normalizeGuess(trimmed)) return 'Type a guess first.';
  if (Array.from(trimmed).length > GUESS_MAX_LEN) return `Keep it to ${GUESS_MAX_LEN} characters.`;
  const mine = normalizeGuess(trimmed);
  if (s.guesses.some((g) => normalizeGuess(g.text) === mine)) return 'You already tried that one.';
  return null;
}

export function reduceRound(s: RoundState, move: RoundMove, seat: 0 | 1, ctx: { rng: MatchRng; now: number }): RoundState {
  if (s.outcome !== null) throw new IllegalMove('This round is over.');
  if (seat !== GUESSER) throw new IllegalMove('Only the guesser moves.');
  switch (move.t) {
    case 'guess': {
      const problem = guessProblem(s, move.text);
      if (problem) throw new IllegalMove(problem);
      const text = move.text.trim();
      const answer = unveil(s.a, s.k);
      const alts = unveilAlts(s.alts, s.k);
      const verdict: Verdict = closeEnough(text, answer, alts) ? 'hit' : isWarm(text, answer, alts) ? 'warm' : 'miss';
      const guesses: Guess[] = [...s.guesses, { text, verdict, at: ctx.now }];
      if (verdict === 'hit') return { ...s, guesses, outcome: 'solved', points: worthOf(s) };
      return { ...s, guesses, outcome: guesses.length >= MAX_GUESSES ? 'missed' : null };
    }
    case 'hint': {
      if (s.hints.length >= s.maxHints) throw new IllegalMove('No hints left.');
      const hidden = letterPositions(unveil(s.a, s.k)).filter((i) => !s.hints.includes(i));
      return { ...s, hints: [...s.hints, s.hints.length === 0 ? hidden[0]! : ctx.rng.pick(hidden)] };
    }
    case 'pass': return { ...s, outcome: 'passed' };
    case 'drop': return { ...s, outcome: 'dropped' };
    default: throw new IllegalMove('That move is not part of this game.');
  }
}

/** Enough moves to play random games in tests; the game itself never lists moves. */
export function legalMoves(s: RoundState, seat: 0 | 1): RoundMove[] {
  if (s.outcome !== null || seat !== GUESSER) return [];
  return [
    { t: 'pass' }, { t: 'drop' },
    ...(s.hints.length < s.maxHints ? [{ t: 'hint' } as const] : []),
    { t: 'guess', text: unveil(s.a, s.k) },
  ];
}

export const doodleGame = defineGame<RoundState, RoundMove, RoundConfig>({
  id: ID,
  name: TITLE,
  icon: '🖍️',
  coop: true,
  historyLimit: 8,
  staleDays: STALE_DAYS,
  minMoves: 0,
  // housekeeping deletes settled matches; the kit must not remove one before it is settled
  keepFinished: Infinity,
  // finishPlay (store/settle.ts) is the only thing that pays, counts and posts.
  rewards: false,
  feed: false,
  stats: false,
  setup: ({ config }) => initialState(config),
  turn: (s) => (s.outcome ? null : GUESSER),
  move: reduceRound,
  result: (s) => (s.outcome === null ? null
    : s.outcome === 'solved' ? { winner: 'both', reason: 'solved', scores: [s.points, s.points] }
      : { winner: 'nobody', reason: s.outcome }),
  summary: (s) => `${guessesLeft(s)} guesses left`,
  moves: legalMoves,
});
