// Three patient opponents, and the two rack judgements they share with the recap.
import { tileValue } from './rules';
import { searchMoves } from './search';
import type { BotLevel, Move, Rng, ScoredMove, TileLexicon, TileState } from './types';

/** Letters worth holding on to, best first. */
const KEEP_ORDER = 'eratinold';
const KEEP_COUNT = 4;
const EASY_LETTERS = 'aeilnorstd';
const VOWELS = 'aeiou';
/** Levels 2 and 3 would rather swap than play for less than this with a rack worse than that. */
const POOR_PLAY = 5;
const POOR_RACK = 30;
/** Level 2 looks no further down the ranking than this. */
const TOP_PLAYS = 10;

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
const tilesPlaced = (play: ScoredMove): number => (play.move.kind === 'place' ? play.move.tiles.length : 0);

/** The tiles to throw back, in rack order. Never empty unless the rack is. */
export function pickSwap(rack: readonly string[]): string[] {
  const keep = new Set<number>();
  rack.forEach((ch, i) => {
    if (ch === '?' || ch === 's') keep.add(i);
  });
  for (const ch of KEEP_ORDER) {
    if (keep.size >= KEEP_COUNT) break;
    const at = rack.indexOf(ch);
    if (at >= 0) keep.add(at);
  }
  const thrown = rack.filter((_, i) => !keep.has(i));
  if (thrown.length > 0 || rack.length === 0) return thrown;
  const heaviest = rack.reduce((a, b) => (tileValue(b, b === '?') > tileValue(a, a === '?') ? b : a));
  return [heaviest];
}

/** How kind a rack is, 0 to 100: vowel balance, easy letters, blanks, against repeats and awkward letters. */
export function rackQuality(rack: readonly string[]): number {
  const letters = rack.filter((ch) => ch !== '?');
  const distinct = new Set(letters);
  let quality = 40 + 15 * (rack.length - letters.length);

  if (letters.length > 0) {
    const vowels = letters.filter((ch) => VOWELS.includes(ch)).length;
    const off = Math.abs(vowels - Math.round(0.43 * letters.length));
    quality += off === 0 ? 10 : off === 1 ? 0 : off === 2 ? -12 : -24;
  }
  for (const ch of distinct) if (EASY_LETTERS.includes(ch)) quality += 4;
  if (distinct.has('s')) quality += 5;
  quality -= 6 * (letters.length - distinct.size);
  for (const ch of letters) {
    if (ch === 'q') quality -= distinct.has('u') ? 4 : 12;
    else if (ch === 'v') quality -= 4;
    else if (ch === 'w') quality -= 2;
  }
  return Math.max(0, Math.min(100, quality));
}

/** `plays` is ranked best first and never empty; for level 2 it holds the top ten only. */
function choose(plays: readonly ScoredMove[], level: BotLevel, rng: Rng): ScoredMove {
  const best = plays[0]!;
  if (level === 1) {
    const gentle = plays.length === 1 ? plays : plays.slice(Math.ceil(plays.length / 2));
    for (const least of [3, 2]) {
      const roomy = gentle.filter((play) => tilesPlaced(play) >= least);
      if (roomy.length > 0) return pick(roomy, rng);
    }
    return pick(gentle, rng);
  }
  if (level === 2) {
    return pick(plays.filter((play) => play.score * 10 >= best.score * 6), rng);
  }
  if (rng() < 0.7) return best;
  const close = plays.slice(1).filter((play) => play.score * 10 >= best.score * 9);
  return close.length > 0 ? pick(close, rng) : best;
}

/** A move for `state.turn` that always passes `validateMove`: a play, or a swap, or a pass when there is neither. */
export function botMove(state: TileState, lex: TileLexicon, level: BotLevel, rng: Rng): Move {
  const rack = state.racks[state.turn];
  const { moves: plays } = searchMoves(
    state,
    lex,
    level === 3 ? { tier: 'all' } : level === 2 ? { tier: 'common', limit: TOP_PLAYS } : { tier: 'common' },
  );
  const canSwap = rack.length > 0 && state.bagCount >= state.rules.swapMinBag;
  const best = plays[0];

  const wouldRatherSwap = best && level > 1 && best.score < POOR_PLAY && rackQuality(rack) < POOR_RACK;
  if (canSwap && (!best || wouldRatherSwap)) return { kind: 'swap', letters: pickSwap(rack) };
  return best ? choose(plays, level, rng).move : { kind: 'pass' };
}
