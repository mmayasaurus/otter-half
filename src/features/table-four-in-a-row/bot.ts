// How the Tide judges a rack. The search, the slips and the thinking pause are the bot kit's.
import { alphaBeta, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { game, windowsOf, type FourMove, type FourState } from './rules';

/** Worth of a stretch holding k discs of one side and none of the other. 100 is one clear advantage. */
const WORTH = { 4: [0, 3, 18, 120, 0], 5: [0, 3, 12, 48, 270, 0] } as const;
const MIDDLE = 9;

/** The position from `seat`'s side: open stretches, and discs in the middle column. */
export function evaluate(s: FourState, seat: Seat): number {
  const { cells, need, rows, cols } = s;
  const worth: readonly number[] = WORTH[need];
  let score = 0; // for seat 0
  for (const w of windowsOf(s)) {
    let zero = 0;
    let one = 0;
    for (const c of w) {
      if (cells[c] === 1) zero++;
      else if (cells[c] === 2) one++;
    }
    if (one === 0) score += worth[zero]!;
    else if (zero === 0) score -= worth[one]!;
  }
  const middle = ((cols - 1) / 2) * rows;
  for (let r = 0; r < rows; r++) {
    const c = cells[middle + r];
    if (c) score += c === 1 ? MIDDLE : -MIDDLE;
  }
  return seat === 0 ? score : 0 - score;
}

/** Middle first, and drops before pops: good moves early make the search deeper. */
export function order(s: FourState, moves: readonly FourMove[]): FourMove[] {
  const middle = (s.cols - 1) / 2;
  const rank = (m: FourMove): number => (m.t === 'pop' ? 100 : 0) + Math.abs(m.col - middle) * 2 + (m.col > middle ? 0.5 : 0);
  return [...moves].sort((a, b) => rank(a) - rank(b));
}

export const botSpec: BotSpec<FourState, FourMove> = {
  game,
  strategy: alphaBeta<FourState, FourMove>({ evaluate, order }),
  levels: tuneLevels({
    ripple: { depth: 2, timeBoxMs: 150, blunderRate: 0.25, evalNoise: 36, thinkMs: [450, 900] },
    swell: { depth: 5, timeBoxMs: 400, blunderRate: 0.06, evalNoise: 12, thinkMs: [450, 900] },
    surge: { depth: 8, timeBoxMs: 1200, blunderRate: 0, evalNoise: 0, thinkMs: [500, 900] },
  }),
};
