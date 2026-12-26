// When each leftover card turns up at the end of a hand. Pure, so the show always fits the time the shell gives it.
import type { CardId } from '@/kits/table-cards-kit';
import { isEight } from './rules';

export const TURN_MS = 180;
/** A beat longer on every fifty. */
const EIGHT_MS = 140;
/** The whole count never takes longer than this. */
export const REVEAL_CAP_MS = 1250;

/** For every card the moment it is up, in milliseconds from the start. */
export function revealTimes(cards: readonly CardId[]): number[] {
  let at = 0;
  const times = cards.map((c) => (at += TURN_MS + (isEight(c) ? EIGHT_MS : 0)));
  const squeeze = at > REVEAL_CAP_MS ? REVEAL_CAP_MS / at : 1;
  return times.map((t) => Math.round(t * squeeze));
}
