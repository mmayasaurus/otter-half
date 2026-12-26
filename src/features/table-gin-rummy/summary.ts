// What is told about finished hands: the itemised score, the result card's lines, feats and the luck report. Pure.
import type { BreakdownLine, Feat, LuckReport, Seat } from '@/kits/table-core-kit';
import { otherSeat } from '@/kits/table-core-kit';
import { cardShort } from '@/kits/table-cards-kit';
import { FEATS, PANEL, SUMMARY } from './content';
import type { GinState, Showdown } from './rules';
import { totalOf } from './showdown';

export interface Row {
  key: keyof typeof PANEL.rows;
  label: string;
  /** By seat. */
  values: [string, string];
}

const NONE = PANEL.none;
const at = (seat: Seat, value: string): [string, string] => (seat === 0 ? [value, NONE] : [NONE, value]);
const both = (values: readonly [number, number]): [string, string] => [String(values[0]), String(values[1])];

/** Every step from two hands on the table to the points. Rows that do not apply are left out. */
export function itemise(show: Showdown): Row[] {
  const row = (key: Row['key'], values: [string, string]): Row => ({ key, label: PANEL.rows[key], values });
  const rows = [row('unmatched', both([totalOf(show.loose[0]), totalOf(show.loose[1])]))];
  if (show.laid.length) {
    const cards = show.laid.map((l) => l.card);
    rows.push(row('laid', at(otherSeat(show.by), `${cards.map(cardShort).join(' ')} (−${totalOf(cards)})`)), row('left', both(show.left)));
  }
  rows.push(row('diff', at(show.to, String(show.diff))));
  if (show.how !== 'knock') rows.push(row(show.how, at(show.to, String(show.bonus))));
  rows.push(row('points', at(show.to, String(show.points))));
  return rows;
}

const ROWS_SHOWN = 8;

/** What each side began with: a Head Start, or nothing. */
function startOf(s: GinState): [number, number] {
  const won = (seat: Seat): number => s.lines.reduce((sum, l) => sum + (l.to === seat ? l.points : 0), 0);
  return [s.score[0] - won(0), s.score[1] - won(1)];
}

export function scoreLinesOf(s: GinState): BreakdownLine[] {
  if (s.rules.target === 1 && s.last) return itemise(s.last).map(({ label, values }) => ({ label, values }));
  const hands = s.lines.filter((l) => l.to !== null);
  const merged = hands.length > ROWS_SHOWN ? hands.slice(0, hands.length - ROWS_SHOWN + 1) : [];
  const out: BreakdownLine[] = [];
  const start = startOf(s);
  if (start[0] || start[1]) out.push({ label: SUMMARY.headStart, values: [start[0] || NONE, start[1] || NONE] });
  if (merged.length) {
    const sum = (seat: Seat): number => merged.reduce((n, l) => n + (l.to === seat ? l.points : 0), 0);
    out.push({ label: SUMMARY.merged(merged[0]!.no, merged.at(-1)!.no), values: [sum(0) || NONE, sum(1) || NONE] });
  }
  for (const l of hands.slice(merged.length)) {
    if (l.how !== 'void' && l.to !== null) out.push({ label: `${SUMMARY.hand(l.no)} · ${SUMMARY.how[l.how]}`, values: l.to === 0 ? [l.points, NONE] : [NONE, l.points] });
  }
  return out;
}

const COMEBACK = 40;
const PHOTO_FINISH = 5;

export function featsOf(s: GinState): Feat[] {
  const out: Feat[] = [];
  const winner = s.end?.winner ?? null;
  const gins = (seat: Seat): GinState['lines'] => s.lines.filter((l) => l.how === 'gin' && l.to === seat);
  const twice = ([0, 1] as const).find((seat) => gins(seat).length >= 2);
  if (twice !== undefined) out.push({ id: 'double-gin', line: FEATS.doubleGin, seat: twice, feed: true });
  else if (winner !== null && gins(winner)[0]) out.push({ id: 'gin', line: FEATS.gin(gins(winner)[0]!.no), seat: winner, feed: true });

  const undercut = s.lines.find((l) => l.how === 'undercut');
  if (undercut) out.push({ id: 'undercut', line: FEATS.undercut(undercut.no), seat: undercut.to ?? 0, feed: false });

  if (winner !== null && s.rules.target > 1) {
    const other = otherSeat(winner);
    const run = startOf(s);
    let behind = run[other] - run[winner];
    for (const l of s.lines) {
      if (l.to !== null) run[l.to] += l.points;
      behind = Math.max(behind, run[other] - run[winner]);
    }
    if (behind >= COMEBACK) out.push({ id: 'comeback', line: FEATS.comeback(behind), seat: winner, feed: true });
    const margin = s.score[winner] - s.score[other];
    if (margin <= PHOTO_FINISH) out.push({ id: 'photo-finish', line: FEATS.photoFinish(margin), seat: winner, feed: false });
  }
  const whisker = s.lines.find((l) => l.to !== null && l.points === 1);
  if (whisker) out.push({ id: 'whisker', line: FEATS.whisker, seat: whisker.to ?? 0, feed: false });
  return out;
}

const EVEN_GAP = 6;

/** Null while a match has no scored hand, and while the other tally is still private. */
export function luckOf(s: GinState, names: readonly [string, string]): LuckReport | null {
  if (!s.last || s.tally.some((t) => t.deals <= 0)) return null;
  const average = s.tally.map((t) => Math.round(t.open / t.deals)) as [number, number];
  const gap = average[0] - average[1];
  const helped = (seat: Seat): string => SUMMARY.ofDraws(s.tally[seat].helped, s.tally[seat].draws);
  return {
    headline: Math.abs(gap) < EVEN_GAP ? SUMMARY.even : SUMMARY.kinder(names[gap < 0 ? 0 : 1]),
    lines: [
      { label: SUMMARY.dealt, values: [String(average[0]), String(average[1])], expected: SUMMARY.dealtUsual },
      { label: SUMMARY.helped, values: [helped(0), helped(1)] },
    ],
  };
}
