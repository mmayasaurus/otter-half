// Cribbage counters: pure combinations. What each one scores is the game's business.
import { pipValue, rankOf } from './model';
import type { CardId } from './types';

function subsets(cards: CardId[], keep: (subset: CardId[]) => boolean): CardId[][] {
  if (cards.length > 8) throw new RangeError(`counting works on up to 8 cards, got ${cards.length}`);
  const out: CardId[][] = [];
  for (let mask = 1; mask < 1 << cards.length; mask++) {
    const pick = cards.filter((_, i) => (mask >> i) & 1);
    if (pick.length >= 2 && keep(pick)) out.push(pick);
  }
  return out;
}

/** Every subset of two or more cards whose pip values add up to 15, ordered by subset bitmask. */
export function fifteens(cards: CardId[]): CardId[][] {
  return subsets(cards, (s) => s.reduce((sum, c) => sum + pipValue(c), 0) === 15);
}

/** Every two cards of equal rank: three of a kind gives 3 pairs, four gives 6. */
export function pairsIn(cards: CardId[]): CardId[][] {
  return subsets(cards, (s) => s.length === 2 && rankOf(s[0]!) === rankOf(s[1]!));
}

/** Every run of the longest length that occurs (3 or more). Suits ignored, ace low; each run ascending. */
export function runsIn(cards: CardId[]): CardId[][] {
  const runs = subsets(cards, (s) => {
    const ranks = s.map(rankOf).sort((a, b) => a - b);
    return ranks.length >= 3 && ranks.every((r, i) => i === 0 || r === ranks[i - 1]! + 1);
  });
  const longest = Math.max(0, ...runs.map((r) => r.length));
  return runs.filter((r) => r.length === longest).map((r) => [...r].sort((a, b) => rankOf(a) - rankOf(b)));
}
