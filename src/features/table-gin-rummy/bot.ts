// The Tide at Gin Rummy (spec 4.11). It reads the masked view of its own seat and nothing else. One point is 20 units.
import { ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, Scored } from '@/kits/table-bot-kit';
import { otherSeat, type BotLevel, type Seat } from '@/kits/table-core-kit';
import { cardId, isStandard, rankOf, suitOf, topOf, type CardId, type Suit } from '@/kits/table-cards-kit';
import { TIDE_SAYS } from './content';
import { game, leaves, without, type GinMove, type GinState } from './rules';
import { best } from './showdown';

const POINT = 20;
const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

interface Habits {
  dangerWeight: number;
  /** Remembers what the other side took from the pile. */
  usesPicks: boolean;
  /** The highest total worth knocking with. */
  knockAt(stock: number): number;
}

export const HABITS: Record<BotLevel, Habits> = {
  ripple: { dangerWeight: 0, usesPicks: false, knockAt: () => 10 },
  swell: { dangerWeight: 3, usesPicks: false, knockAt: () => 10 },
  surge: { dangerWeight: 8, usesPicks: true, knockAt: (stock) => (stock >= 18 ? 10 : stock >= 10 ? 7 : 5) },
};

const DANGER_CAP = 12;
const PICKED_WEIGHT = 4;

/** The pairs that would make a meld with `card`: three possible sets and up to three runs of three. */
export function partners(card: CardId): [CardId, CardId][] {
  const [rank, suit] = [rankOf(card), suitOf(card)];
  const others = SUITS.filter((s) => s !== suit).map((s) => cardId(s, rank));
  const out: [CardId, CardId][] = [[others[0]!, others[1]!], [others[0]!, others[2]!], [others[1]!, others[2]!]];
  for (const from of [rank - 2, rank - 1, rank]) {
    if (from < 1 || from + 2 > 13) continue;
    const run = [from, from + 1, from + 2].filter((r) => r !== rank).map((r) => cardId(suit, r));
    out.push([run[0]!, run[1]!]);
  }
  return out;
}

/** A cheap guess at how useful `card` is to the other hand, 0 to 12. */
export function danger(view: GinState, seat: Seat, card: CardId, usesPicks: boolean): number {
  const placed = new Set([...view.hands[seat], ...view.discard].filter(isStandard));
  const picked = view.picked[otherSeat(seat)];
  const weight = (c: CardId): number => (placed.has(c) ? 0 : usesPicks && picked.includes(c) ? PICKED_WEIGHT : 1);
  return Math.min(DANGER_CAP, partners(card).reduce((sum, [a, b]) => sum + weight(a) * weight(b), 0));
}

/** What the face-up card is worth: a pull when it goes into a meld, a firm no when it does not. */
function takeScore(hand: readonly CardId[], up: CardId): number {
  const held = [...hand, up];
  const options = hand.map((c) => best(without(held, c)));
  const total = Math.min(...options.map((o) => o.total));
  const fits = options.some((o) => o.total === total && o.melds.some((m) => m.includes(up)));
  return fits ? 60 + POINT * (best(hand).total - total) : -160;
}

export function weigh(view: GinState, legal: readonly GinMove[], seat: Seat, habits: Habits): Scored<GinMove>[] {
  const hand = view.hands[seat];
  return legal.map((move) => {
    if (move.t === 'pass' || move.t === 'draw') return { move, score: 0 };
    if (move.t === 'take') return { move, score: takeScore(hand, topOf(view.discard)!) };
    const total = leaves(hand, move.card);
    if (move.t === 'knock') {
      return { move, score: (total === 0 ? 2000 : total <= habits.knockAt(view.stock.length) ? 600 : -600) - POINT * total };
    }
    const risk = habits.dangerWeight ? habits.dangerWeight * danger(view, seat, move.card, habits.usesPicks) : 0;
    return { move, score: -POINT * total - risk };
  });
}

const policy = (level: BotLevel) =>
  ruleBased<GinState, GinMove>((view, legal, seat) => weigh(view, legal, seat, HABITS[level]), { describe: TIDE_SAYS.habits });

export const botSpec: BotSpec<GinState, GinMove> = {
  game,
  strategy: { ripple: policy('ripple'), swell: policy('swell'), surge: policy('surge') },
  levels: tuneLevels({
    ripple: { blunderRate: 0.25, blunderSpan: 200, evalNoise: 60 },
    swell: { blunderRate: 0.12, blunderSpan: 200, evalNoise: 40 },
    surge: { blunderRate: 0.02, blunderSpan: 60, evalNoise: 6 },
  }),
  disclosures: { ripple: [TIDE_SAYS.ripple], swell: [TIDE_SAYS.swell], surge: [TIDE_SAYS.surge] },
};
