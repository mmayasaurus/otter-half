// Which learner line fits a position. Pure; the shell decides when to show it.
import type { Seat } from '@/kits/table-core-kit';
import { COACH } from './content';
import { currentCount, type CribState } from './rules';

export function coach(view: CribState, me: Seat): string | null {
  if (view.over) return null;
  if (view.phase === 'toss') return view.owes[me] || view.laid[me].length ? null : view.dealer === me ? COACH.myCrib : COACH.theirCrib;
  // a fresh count and no low card is a riddle without an answer: say nothing
  return view.turn === me && currentCount(view) === 0 && view.hand[me].length > 1 ? COACH.lead : null;
}
