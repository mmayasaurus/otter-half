// What a knock is worth (spec 4.4): melds, lay-offs, undercuts and gin. Pure; it runs in the bot's worker too.
import { bestMelds, bestMeldsAfterLayoffs, pipValue, removeCards, type CardId } from '@/kits/table-cards-kit';

export interface Grouped {
  melds: CardId[][];
  deadwood: CardId[];
  total: number;
}

export const totalOf = (cards: readonly CardId[]): number => cards.reduce((sum, c) => sum + pipValue(c), 0);

const REMEMBERED = 200;
const memory = new Map<string, Grouped>();

/** The grouping with the fewest unmatched points. The session, the View and the Tide all ask about the same few hands. */
export function best(hand: readonly CardId[]): Grouped {
  const key = [...hand].sort((a, b) => a - b).join();
  const known = memory.get(key);
  if (known) return known;
  const { melds, deadwood, total } = bestMelds([...hand], pipValue);
  const found = { melds, deadwood, total };
  if (memory.size >= REMEMBERED) memory.delete(memory.keys().next().value!);
  memory.set(key, found);
  return found;
}

export interface Bonuses {
  ginBonus: number;
  undercut: number;
}

export type How = 'knock' | 'undercut' | 'gin';

/** The same hand seen from the knocker (K) and the other player (D). */
export interface Resolved {
  how: How;
  meldsK: CardId[][];
  looseK: CardId[];
  leftK: number;
  meldsD: CardId[][];
  /** Unmatched before any lay-offs. */
  looseD: CardId[];
  /** Cards of D that join `meldsK[meld]`, in the order they can be laid. */
  laid: { card: CardId; meld: number }[];
  leftD: number;
  diff: number;
  bonus: number;
  points: number;
}

/** `handK` is the knocker's ten cards, the knocking discard already gone. */
export function resolveShowdown(handK: readonly CardId[], handD: readonly CardId[], meldsK: CardId[][], bonuses: Bonuses, mult: number): Resolved {
  const looseK = removeCards([...handK], meldsK.flat());
  const leftK = totalOf(looseK);
  const gin = leftK === 0;
  const own = best(handD);
  const answer = gin ? { ...own, laid: [] } : bestMeldsAfterLayoffs([...handD], meldsK, pipValue);
  const leftD = answer.total;
  const how: How = gin ? 'gin' : leftD > leftK ? 'knock' : 'undercut';
  const diff = Math.abs(leftD - leftK);
  const bonus = how === 'gin' ? bonuses.ginBonus : how === 'undercut' ? bonuses.undercut : 0;
  return {
    how, meldsK: meldsK.map((m) => [...m]), looseK, leftK,
    meldsD: answer.melds.map((m) => [...m]), looseD: [...answer.deadwood, ...answer.laid.map((l) => l.card)],
    laid: answer.laid.map(({ card, meld }) => ({ card, meld })), leftD, diff, bonus, points: (diff + bonus) * mult,
  };
}
