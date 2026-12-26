// How the Tide thinks about a hand of Crazy Eights. It sees what its seat sees: its own cards and what lies on the table.
import { ruleBased, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { otherSeat, type BotLevel, type Seat } from '@/kits/table-core-kit';
import { suitOf, type Suit } from '@/kits/table-cards-kit';
import { game, isEight, points, type CrazyMove, type CrazyState } from './rules';

interface Weights {
  /** Shedding expensive cards. */
  hi: number;
  /** An eight's base worth, and the extra when the other hand is nearly empty. */
  eight: number;
  late: number;
  /** Staying in a suit it holds. */
  keep: number;
  /** Suits of which many cards are still out there. */
  unseen: number;
  /** A suit the partner last had to draw on. */
  dry: number;
}

export const WEIGHTS: Record<BotLevel, Weights> = {
  ripple: { hi: 0, eight: 180, late: 0, keep: 8, unseen: 0, dry: 0 },
  swell: { hi: 2, eight: 60, late: 240, keep: 20, unseen: 0, dry: 0 },
  surge: { hi: 2, eight: 60, late: 240, keep: 25, unseen: 6, dry: 60 },
};

const inSuit = (cards: readonly number[], suit: Suit): number => cards.filter((c) => !isEight(c) && suitOf(c) === suit).length;
/** Cards of a suit without its eight. */
const SUIT_SIZE = 12;

export function scoreMove(view: CrazyState, m: CrazyMove, seat: Seat, w: Weights): number {
  if (m.t === 'pass') return -100;
  if (m.t !== 'play') return 0;
  const hand = view.hands[seat];
  if (hand.length === 1) return 100_000;
  const partner = otherSeat(seat);
  const theirs = view.hands[partner].length;
  const rest = hand.filter((c) => c !== m.card);
  const suit = m.suit ?? suitOf(m.card);
  const base = isEight(m.card) ? w.eight + (theirs <= 2 ? w.late : 0) : 300 + w.hi * points(m.card) * (theirs <= 3 ? 3 : 1);
  const unseen = SUIT_SIZE - inSuit(hand, suit) - inSuit(view.pile, suit);
  return base + w.keep * inSuit(rest, suit) - w.unseen * unseen + (view.wants[partner] === suit ? w.dry : 0);
}

export const botSpec: BotSpec<CrazyState, CrazyMove> = {
  game,
  strategy: ruleBased<CrazyState, CrazyMove>(
    (view, legal, seat, level) => legal.map((move) => ({ move, score: scoreMove(view, move, seat, WEIGHTS[level]) })),
    { describe: 'Weighs which card and which suit suit its hand best.' },
  ),
  levels: tuneLevels({
    ripple: { blunderRate: 0.25, evalNoise: 60 },
    swell: { blunderRate: 0.1, evalNoise: 25, blunderSpan: 250 },
    surge: { blunderRate: 0.02, evalNoise: 6, blunderSpan: 80 },
  }),
  disclosures: {
    ripple: ['Spends its eights freely.'],
    swell: ['Saves its eights.'],
    surge: ['Counts suits and remembers what you drew on.'],
    all: ['Never sees your cards or the stock.'],
  },
};

