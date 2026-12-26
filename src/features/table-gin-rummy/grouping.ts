// How my hand is arranged on this phone. Never leaves the device: an arrangement gives melds away. Pure.
import { cardName, cardShort, meldKind, pipValue, rankOf, removeCards, suitOf, type CardId } from '@/kits/table-cards-kit';
import type { Seat } from '@/kits/table-core-kit';
import { SPOKEN, UI } from './content';
import { knockOptions, shedable, without, type GinState, type Knock } from './rules';
import { best, totalOf } from './showdown';

/** My own groups, or null to let the table arrange them. */
export type Manual = CardId[][] | null;

export interface Arranged {
  melds: CardId[][];
  loose: CardId[];
  total: number;
}

/** What is left of my groups with these cards: a group that lost a card stays only while it is still a meld. */
export function reconcile(groups: CardId[][], hand: readonly CardId[]): CardId[][] {
  return groups.map((g) => g.filter((c) => hand.includes(c))).filter((g) => meldKind(g) !== null);
}

export function arrange(hand: readonly CardId[], manual: Manual): Arranged {
  if (!manual) {
    const { melds, deadwood, total } = best(hand);
    return { melds, loose: deadwood, total };
  }
  const melds = reconcile(manual, hand);
  const loose = removeCards([...hand], melds.flat());
  return { melds, loose, total: totalOf(loose) };
}

/** `lifted` becomes a meld of its own; groups it borrowed from fall apart if they are too small now. Null: not a meld. */
export function makeMeld(groups: CardId[][], lifted: CardId[]): CardId[][] | null {
  if (meldKind(lifted) === null) return null;
  const rest = groups.map((g) => g.filter((c) => !lifted.includes(c))).filter((g) => meldKind(g) !== null);
  return [...rest, meldKind(lifted) === 'run' ? [...lifted].sort((a, b) => a - b) : [...lifted]];
}

/** Dissolves the group every lifted card sits in. Null: they are not all in one. */
export function splitMeld(groups: CardId[][], lifted: CardId[]): CardId[][] | null {
  const from = groups.find((g) => lifted.length > 0 && lifted.every((c) => g.includes(c)));
  return from ? groups.filter((g) => g !== from) : null;
}

/** Unmatched once `card` is gone, with the cards arranged as they are on screen. */
export const totalWithout = (hand: readonly CardId[], manual: Manual, card: CardId): number => arrange(without(hand, card), manual).total;

export interface Strip {
  total: number;
  text: string;
  canKnock: boolean;
  /** The better total Tidy would give, when my own groups are not the best ones. */
  tidy: number | null;
}

/** The number under the piles, and its words (spec 3.3). `lifted` is the card about to go. */
export function stripOf(s: GinState, me: Seat, manual: Manual, lifted: CardId | null): Strip {
  const hand = s.hands[me];
  const shedding = s.phase === 'shed' && s.turn === me && hand.length > 10;
  const measure = (m: Manual): number => {
    if (!shedding) return arrange(hand, m).total;
    return lifted !== null && hand.includes(lifted) ? totalWithout(hand, m, lifted) : Math.min(...shedable(s, me).map((c) => totalWithout(hand, m, c)));
  };
  const total = measure(manual);
  const automatic = manual ? measure(null) : total;
  const canKnock = shedding && total <= s.limit;
  const text =
    total === 0 ? UI.allMatched
    : `${UI.unmatched} ${total}${!shedding ? '' : lifted === null ? UI.atBest : UI.without(cardShort(lifted))}`;
  return { total, text: canKnock && total > 0 ? text + UI.canKnock : text, canKnock, tidy: automatic < total ? automatic : null };
}

export interface KnockPlan {
  move: Knock;
  total: number;
  /** How the hand is grouped when it goes down. */
  arranged: Arranged;
}

/**
 * The knock the button would propose: the lowest total, or the one that lets `card` go. My own groups go down as I made
 * them; when they cannot get low enough but the cards could, the best grouping is used instead.
 */
export function knockPlan(s: GinState, me: Seat, manual: Manual, card?: CardId): KnockPlan | null {
  const hand = s.hands[me];
  if (manual && s.phase === 'shed' && s.turn === me) {
    const mine = shedable(s, me)
      .filter((c) => card === undefined || c === card)
      .map((c) => ({ c, arranged: arrange(without(hand, c), manual) }))
      .filter((o) => o.arranged.total <= s.limit)
      .sort((a, b) => a.arranged.total - b.arranged.total || pipValue(b.c) - pipValue(a.c) || a.c - b.c)[0];
    if (mine) return { move: { t: 'knock', card: mine.c, melds: mine.arranged.melds }, total: mine.arranged.total, arranged: mine.arranged };
  }
  const move = knockOptions(s, me).find((k) => card === undefined || k.card === card);
  if (!move) return null;
  const arranged = arrange(without(hand, move.card), null);
  return { move, total: arranged.total, arranged };
}

const words = (cards: readonly CardId[]): string => cards.map(cardName).join(', ');

/** "Two melds: seven, eight, nine of diamonds; ... Unmatched: king of clubs. Total 10." for a screen reader. */
export function spokenHand({ melds, loose, total }: Arranged): string {
  const name = (c: CardId): string => cardName(c).split(' of ')[0]!;
  const spoken = melds.map((m) =>
    meldKind(m) === 'set' ? `${m.length === 4 ? 'four' : 'three'} ${plural(name(m[0]!))}` : `${[...m].sort((a, b) => rankOf(a) - rankOf(b)).map(name).join(', ')} of ${suitOf(m[0]!)}`);
  return [
    `${SPOKEN.melds(melds.length)}${melds.length ? `: ${spoken.join('; ')}.` : ''}`,
    loose.length ? `${SPOKEN.unmatched}: ${words(loose)}.` : SPOKEN.nothing,
    SPOKEN.total(total),
  ].join(' ');
}
const plural = (rank: string): string => (rank === 'six' ? 'sixes' : `${rank}s`);
