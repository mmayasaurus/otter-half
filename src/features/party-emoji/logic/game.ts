// One glyph as a Match kit game: the guesser is seat 0 and the only mover, the maker sits at seat 1 (spec 4.5). Pure.
import { IllegalMove, defineGame } from '@/core/match/game';
import type { NoticeContext, NoticeText } from '@/core/match/game';
import { GUESS_MAX, ID, STALE_DAYS, TITLE, TRIES } from '../config';
import { board, hit, squash } from './guess';
import type { GlyphConfig, GlyphMove, GlyphState, GuessMade, Tier } from './types';
import { secretOf } from './veil';

export const GUESSER = 0;
export const MAKER = 1;

export const pointsFor = (value: Tier, misses: number): number => Math.max(1, value - misses);
export const triesLeft = (s: Pick<GlyphState, 'guesses'>): number => TRIES - s.guesses.length;
export const triesText = (n: number): string => (n === 1 ? '1 try left' : `${n} tries left`);
export const worthNow = (s: Pick<GlyphState, 'value' | 'guesses'>): number => pointsFor(s.value, s.guesses.length);

export const tidyGuess = (t: string): string => Array.from(t.trim().replace(/\s+/gu, ' ')).slice(0, GUESS_MAX).join('').trim();

/** Why a guess cannot be played; it costs no try. */
export function guessProblem(s: Pick<GlyphState, 'guesses'>, typed: string): string | null {
  const said = squash(tidyGuess(typed));
  if (!said) return 'Type a guess first.';
  return s.guesses.some((g) => squash(g.t) === said) ? 'You tried that one already.' : null;
}

export function gameMove(s: GlyphState, m: GlyphMove, seat: 0 | 1, ctx: { now: number }): GlyphState {
  if (s.outcome) throw new IllegalMove('This glyph is finished.');
  if (seat !== GUESSER) throw new IllegalMove('Only the guesser moves.');
  if (m.k === 'stumped') return { ...s, outcome: 'stumped', points: 0 };
  if (m.k === 'drop') return { ...s, outcome: 'dropped', points: 0 };
  if (m.k !== 'guess') throw new IllegalMove('That move is not part of this game.');
  const problem = guessProblem(s, m.t);
  if (problem) throw new IllegalMove(problem);
  const secret = secretOf(s);
  if (!secret) throw new IllegalMove('This glyph has faded.');
  const t = tidyGuess(m.t);
  const misses = s.guesses.length;
  const guesses: GuessMade[] = [...s.guesses, { t, at: ctx.now }];
  if (hit(t, secret.a, secret.alts) || board(secret.a, guesses.map((g) => g.t)).full) {
    return { ...s, guesses, outcome: 'solved', points: pointsFor(s.value, misses) };
  }
  if (guesses.length >= TRIES) return { ...s, guesses, outcome: 'missed', points: 0 };
  const next = secret.spares[misses];
  return { ...s, guesses, spares: next ? [...s.spares, next] : s.spares };
}

/** Enough moves for random games in tests; the game itself never lists moves. */
function someMoves(s: GlyphState, seat: 0 | 1): GlyphMove[] {
  if (s.outcome || seat !== GUESSER) return [];
  const secret = secretOf(s);
  return [
    { k: 'stumped' }, { k: 'drop' }, { k: 'guess', t: `not this ${s.guesses.length}` },
    ...(secret ? [{ k: 'guess', t: secret.a } as const] : []),
  ];
}

/**
 * The inbox item of a glyph. It never tells how a glyph went, and a dropped one goes without a word: an item would make
 * somebody wonder why. In a trade both see the end on the spot.
 */
export function noticeOf(ctx: Pick<NoticeContext<GlyphState, GlyphConfig>, 'event' | 'from' | 'state' | 'status' | 'standard'>): NoticeText | null {
  if (ctx.event !== 'over') return { title: `${ctx.from.name} sent you a glyph`, body: 'Three guesses. No rush.' };
  if (ctx.status === 'abandoned') return ctx.standard;
  if (ctx.state.outcome === 'dropped' || ctx.state.set) return null;
  return { title: 'Your glyph came back', body: `See what ${ctx.from.name} made of it.` };
}

export const glyphGame = defineGame<GlyphState, GlyphMove, GlyphConfig>({
  id: ID,
  name: TITLE,
  icon: '🗿',
  coop: true,
  historyLimit: 4,
  staleDays: STALE_DAYS,
  minMoves: 0,
  // finishPlay (store/shelf.ts) is the only thing that pays, posts and counts.
  rewards: false,
  feed: false,
  stats: false,
  // housekeeping deletes settled glyphs; the kit must not remove one before it is settled
  keepFinished: Infinity,
  setup: ({ config }) => ({ ...config, guesses: [], spares: [], outcome: null, points: 0 }),
  turn: (s) => (s.outcome ? null : GUESSER),
  move: gameMove,
  result: (s) => (s.outcome === null ? null
    : s.outcome === 'solved' ? { winner: 'both', reason: 'solved' } : { winner: 'nobody', reason: s.outcome }),
  summary: (s) => triesText(triesLeft(s)),
  notice: noticeOf,
  moves: someMoves,
});
