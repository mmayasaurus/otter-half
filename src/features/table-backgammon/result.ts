// What the result card says about a finished game: the score lines and the luck report (spec 3.5 and 4.10).
import type { BreakdownLine, LuckReport, Seat, TurnRecord } from '@/kits/table-core-kit';
import { collectRolls, luckReport } from '@/kits/table-dice-kit';
import { RESULT } from './content';
import { OFF, pips } from './moves';
import type { BgEvent, BgMove, BgState } from './rules';

export function scoreLines(s: BgState): BreakdownLine[] {
  const by = <T>(value: (seat: Seat) => T): [T, T] => [value(0), value(1)];
  const lines: BreakdownLine[] = [
    { label: RESULT.home, values: by((seat) => s.pts[seat][OFF]!) },
    { label: RESULT.left, values: by((seat) => pips(s.pts[seat])) },
    { label: RESULT.hits, values: by((seat) => s.tally.hits[seat]) },
  ];
  const { over } = s;
  if (over) lines.push({ label: RESULT.size, values: by((seat) => (seat === over.winner ? RESULT.sizes[over.value] : '')) });
  return lines;
}

/** Pips a roll is worth here: a double is played four times. */
const worth = (dice: readonly number[]): number => (dice.length === 2 && dice[0] === dice[1] ? 4 * dice[0]! : dice.reduce((sum, d) => sum + d, 0));

export function luckOf(turns: TurnRecord<BgMove, BgEvent>[], _final: BgState, names: [string, string]): LuckReport {
  const report = luckReport(collectRolls(turns), { names, countDoubles: true, rate: (_roll, fresh) => worth(fresh), lines: ['mean', 'doubles', 'best'] });
  const blocked: [number, number] = [0, 0];
  for (const { events } of turns) for (const e of events) if (e.t === 'blocked') blocked[e.seat] += 1;
  return { ...report, lines: [...report.lines, { label: RESULT.blocked, values: [String(blocked[0]), String(blocked[1])] }] };
}
