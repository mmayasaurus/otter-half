// Which learner line fits a position. It never says that a particular threat is on the board: a partner's plan is theirs.
import { COACH } from './content';
import { phaseOf, type GomokuState } from './rules';

export function coachLine(s: GomokuState): string | null {
  if (s.over) return null;
  const phase = phaseOf(s);
  const stones = s.log.length;
  if (phase === 'opening') return [COACH.first, COACH.second, COACH.third][stones]!;
  if (phase === 'choice') return COACH.choice;
  if (stones < 4 || stones > 14) return null;
  return stones < 6 ? COACH.close : stones < 10 ? COACH.three : COACH.twice;
}
