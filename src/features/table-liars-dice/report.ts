// What the result card says about the talking (spec 4.10 and 4.11). Everything comes from the final tallies.
import type { BreakdownLine, Feat, LuckReport, Seat } from '@/kits/table-core-kit';
import { FEATS, REPORT } from './content';
import type { LiarState, Tally } from './rules';

type Final = Pick<LiarState, 'left' | 'start' | 'brink' | 'tally' | 'wilds' | 'over'>;
const SEATS: readonly Seat[] = [0, 1];
const past = (t: Tally): number => t.tall - t.caught;

function headline([a, b]: [Tally, Tally], names: [string, string]): string {
  if (a.tall === 0 && b.tall === 0) return REPORT.noTall;
  const slipped = past(a) === past(b) ? null : past(a) > past(b) ? 0 : 1;
  if (slipped !== null && past([a, b][slipped]!) >= 3) return REPORT.gotPast(names[slipped], past([a, b][slipped]!));
  const sharp = SEATS.filter((seat) => [a, b][seat]!.lifts >= 3 && [a, b][seat]!.good === [a, b][seat]!.lifts);
  if (sharp.length === 1) return REPORT.alwaysRight(names[sharp[0]!], [a, b][sharp[0]!]!.lifts);
  if (a.tall === b.tall) return REPORT.sameTall;
  return REPORT.taller(names[a.tall > b.tall ? 0 : 1]);
}

/** Tall tales, in the four lines the result card has room for. A tall bid may be an honest mistake, so nothing here calls it a lie. */
export function tallTales(final: Final, names: [string, string]): LuckReport | null {
  const { tally } = final;
  if (tally[0].bids === 0 || tally[1].bids === 0) return null;
  const line = (label: string, value: (t: Tally) => string | number): LuckReport['lines'][number] =>
    ({ label, values: [String(value(tally[0])), String(value(tally[1]))] });
  return {
    headline: headline(tally, names),
    lines: [
      line(REPORT.tall, (t) => REPORT.of(t.tall, t.bids)), line(REPORT.past, past), line(REPORT.bare, (t) => t.bare),
      ...(final.wilds ? [{ ...line(REPORT.wild, (t) => REPORT.of(t.wild, t.rolled)), expected: REPORT.wildUsual }] : []),
    ],
  };
}

export const scoreLines = (s: Final): BreakdownLine[] => [
  { label: REPORT.left, values: [s.left[0], s.left[1]] },
  { label: REPORT.goodLifts, values: [REPORT.of(s.tally[0].good, s.tally[0].lifts), REPORT.of(s.tally[1].good, s.tally[1].lifts)] },
];

/** At most one per seat, the rarest first. */
export function featsOf(final: Final): Feat[] {
  if (!final.over) return [];
  const { winner } = final.over;
  const classic = Math.max(...final.start) === 5;
  const feat = (id: keyof typeof FEATS, seat: Seat, feed: boolean): Feat => ({ id, line: FEATS[id], seat, feed });
  return SEATS.flatMap((seat): Feat[] => {
    const t = final.tally[seat];
    const won = seat === winner;
    if (won && final.brink[seat] >= 3) return [feat('last-die', seat, true)];
    if (t.spots >= 1) return [feat('spot-on', seat, true)];
    if (won && t.lost === 0) return [feat('full-cup', seat, classic)];
    if (won && t.tall === 0 && t.bids >= 5) return [feat('honest', seat, false)];
    return [];
  });
}
