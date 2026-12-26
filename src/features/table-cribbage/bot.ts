// The Tide at Cribbage (spec 4.10). It reads the masked view of its own seat and nothing else. One point is 20 units.
import { ruleBased, tuneLevels, type BotSpec, type Scored } from '@/kits/table-bot-kit';
import { otherSeat, type BotLevel, type Seat } from '@/kits/table-core-kit';
import { pipValue, rankOf, type CardId } from '@/kits/table-cards-kit';
import { TIDE_GAPS } from './content';
import { currentCards, currentCount, game, type CribMove, type CribState } from './rules';
import { LIMIT, keepValues, pegPoints, pegTotal, plainPoints, toss } from './score';

const POINT = 20;

/** What each of the 15 ways to discard is worth, in points, in the order of `legalMoves`. */
export function discardValues(six: readonly CardId[], mine: boolean, level: BotLevel): number[] {
  return keepValues(six).map((k) => {
    if (level === 'ripple') return plainPoints(k.keep);
    if (level === 'swell') return k.avg;
    return k.avg + (mine ? 1 : -1) * toss(...k.toss);
  });
}

/** What the other side pegs on average with one unseen card, once `run` is on the table. */
function reply(view: CribState, seat: Seat, run: readonly CardId[]): number {
  const seen = new Set([...view.kept[seat], ...view.laid[seat], ...view.pile.map((x) => x.c), view.cut]);
  const count = run.reduce((sum, c) => sum + pipValue(c), 0);
  let sum = 0;
  let n = 0;
  for (let c = 0; c < 52; c++) {
    if (seen.has(c)) continue;
    n++;
    if (count + pipValue(c) <= LIMIT) sum += pegTotal(pegPoints([...run, c]));
  }
  return sum / n;
}

/** What laying `card` is worth now, in points. */
export function layValue(view: CribState, seat: Seat, card: CardId, level: BotLevel): number {
  const other = otherSeat(seat);
  const run = [...currentCards(view), card];
  const p = pegPoints(run);
  let value = pegTotal(p) + 0.02 * pipValue(card);
  const held = view.hand[other].length;
  if (level === 'ripple' || held === 0 || view.goBy === other) return value;
  if (p.count === 5 || p.count === 21) value -= 1;
  if (currentCount(view) === 0) {
    if (rankOf(card) === 5) value -= 1;
    else if (rankOf(card) <= 4) value += 0.5;
  }
  // at 31 the count starts again: nothing to add to
  if (level === 'surge' && p.count < LIMIT) value -= reply(view, seat, run) * Math.min(2, 0.7 * held);
  return value;
}

export function policy(view: CribState, legal: CribMove[], seat: Seat, level: BotLevel): Scored<CribMove>[] {
  const first = legal[0]!;
  if (first.t === 'count') {
    const found = view.show!.max[seat];
    return [{ move: { t: 'count', found }, score: 0 }]; // it never pretends to miss anything
  }
  if (first.t === 'crib') {
    const values = discardValues(view.hand[seat], view.dealer === seat, level);
    return legal.map((move, i) => ({ move, score: POINT * values[i]! }));
  }
  return legal.map((move) => ({ move, score: move.t === 'play' ? POINT * layValue(view, seat, move.card, level) : 0 }));
}

export const botSpec: BotSpec<CribState, CribMove> = {
  game,
  strategy: ruleBased<CribState, CribMove>(policy, { describe: 'Weighs what its cards are worth on average, and what each card would hand you.' }),
  levels: tuneLevels({}),
  disclosures: { ripple: [TIDE_GAPS.ripple], swell: [TIDE_GAPS.swell] },
};
