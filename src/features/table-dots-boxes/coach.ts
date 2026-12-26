// One line for somebody who hesitates (spec 6.3). Pure; the shell decides when to say it.
import type { Seat } from '@/kits/table-core-kit';
import { COACH } from './content';
import { hasFreePool, isSafe, openLines, scoopPlan } from './rules';
import type { DotsState } from './rules';

export function coachLine(s: DotsState, me: Seat): string {
  if (s.turn === me && s.run > 0) return scoopPlan(s).lines.length >= 2 ? COACH.scoop : COACH.again;
  if (!hasFreePool(s) && !openLines(s).some((l) => isSafe(s, l))) return COACH.late;
  return COACH.trap;
}
