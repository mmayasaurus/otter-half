// How the Tide plays: it weighs what is in the basket against one more roll. Loaded by the worker too, so no React.
import { WIN, ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { BUST_CHANCE, bankFloor, diceAfter, game, validPicks } from './rules';
import type { TenMove, TenState } from './rules';

/** Average extra points a turn still brings after a roll of n dice that did not bust, rounded from an exact solve. */
const HOPE = [0, 600, 200, 160, 190, 260, 480] as const;
/** Points → the scale the kit's slips and wobble are made for. */
const SCALE = 0.2;

const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** How much of the hope each level believes in. Surge reads the two banked scores, the same way in both directions. */
export function nerveOf(s: TenState, seat: Seat, level: BotLevel): number {
  if (level === 'ripple') return 0.5;
  if (level === 'swell') return 1;
  return clamp(1 + (0.8 * (s.scores[otherSeat(seat)] - s.scores[seat])) / s.rules.target, 0.6, 1.5);
}

export const worthOfBank = (basket: number): number => SCALE * basket;
export const worthOfRoll = (basket: number, dice: number, nerve: number): number =>
  SCALE * (1 - BUST_CHANCE[dice]!) * (basket + HOPE[dice]! * nerve);

export function weigh(s: TenState, legal: TenMove[], seat: Seat, level: BotLevel): { move: TenMove; score: number }[] {
  if (s.phase === 'roll') return [{ move: legal[0]!, score: 0 }];
  const floor = bankFloor(s, seat);
  const lastTurn = s.final === otherSeat(seat);
  const nerve = nerveOf(s, seat, level);
  const seen = new Set<string>();
  return validPicks(s).flatMap(({ keep, points }) => {
    // two equal dice are one choice; the first of them has the lowest slots
    const faces = keep.map((i) => s.dice[i]!).sort().join('');
    if (seen.has(faces)) return [];
    seen.add(faces);
    const basket = s.pot + points;
    const roll = { move: { t: 'roll', keep } as TenMove, score: worthOfRoll(basket, diceAfter(s, keep), nerve) };
    if (basket < floor) return [roll];
    return [roll, { move: { t: 'bank', keep } as TenMove, score: lastTurn && basket > floor ? WIN : worthOfBank(basket) }];
  });
}

export const botSpec: BotSpec<TenState, TenMove> = {
  game,
  strategy: ruleBased((view, legal, seat, level) => weigh(view, legal, seat, level), {
    describe: 'Weighs the basket against the odds of one more roll.',
  }),
  levels: tuneLevels({}),
  disclosures: { ripple: ['Banks early and rarely chases.'], surge: ['Takes more risk when behind and less when ahead.'] },
};
