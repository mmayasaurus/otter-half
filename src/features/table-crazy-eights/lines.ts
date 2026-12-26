// The one sentence under the pile, and the quiet hint for whoever hesitates. Both read the masked view only.
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { topOf } from '@/kits/table-cards-kit';
import { COACH, TABLE_LINE } from './content';
import { MAX_DRAWS, canDraw, fits, isEight, type CrazyState } from './rules';

/** What fits right now, in plain words: the twin of the suit badge. */
export function followLine(s: CrazyState, me: Seat, names: [string, string]): string {
  if (s.phase !== 'play') return '';
  if (s.turn !== me) return s.namedBy === me ? TABLE_LINE.youNamed(s.suit) : TABLE_LINE.waiting(names[otherSeat(me)], s.suit);
  const some = s.hands[me].some((c) => fits(s, c));
  const more = s.drawn < MAX_DRAWS && canDraw(s);
  if (!some) return more ? TABLE_LINE.draw : s.drawn >= MAX_DRAWS ? TABLE_LINE.passAfterDraws : TABLE_LINE.pass;
  if (!more) return s.drawn > 0 ? TABLE_LINE.playOrPass : TABLE_LINE.playOnly;
  if (s.namedBy === me) return TABLE_LINE.stillYours(s.suit);
  if (s.namedBy !== null) return TABLE_LINE.named(names[s.namedBy], s.suit);
  return TABLE_LINE.follow(s.suit, topOf(s.pile)!);
}

/** One learner line for this position, or null. */
export function coach(s: CrazyState, me: Seat): string | null {
  if (s.phase !== 'play') return null;
  const hand = s.hands[me];
  if (hand.some(isEight) && hand.some((c) => !isEight(c) && fits(s, c))) return COACH.keepEight;
  if (s.hands[otherSeat(me)].length <= 3) return COACH.costly;
  return s.pile.length % 2 === 0 ? COACH.raised : COACH.nameMost;
}
