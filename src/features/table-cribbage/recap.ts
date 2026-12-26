// What a finished match has to say for itself: score lines, luck and feats. Pure.
import { otherSeat, type BreakdownLine, type Feat, type LuckReport, type Seat, type TurnRecord } from '@/kits/table-core-kit';
import { ENDINGS, FEATS, LINES, LUCK, fill, possessive } from './content';
import type { CribEvent, CribMove, CribState } from './rules';
import { showScore } from './score';

type Turns = readonly Pick<TurnRecord<CribMove, CribEvent>, 'by' | 'events'>[];
type Shown = Extract<CribEvent, { t: 'show' }>;

export function scoreLines(s: CribState): BreakdownLine[] {
  const row = (label: string, of: (seat: Seat) => number): BreakdownLine => ({ label, values: [of(0), of(1)] });
  return [
    row(LINES.peg, (k) => s.tally[k].peg),
    row(LINES.hand, (k) => s.tally[k].hand),
    row(LINES.crib, (k) => s.tally[k].crib),
    ...(s.head[0] || s.head[1] ? [row(LINES.head, (k) => s.head[k])] : []),
  ];
}

const showsOf = (turns: Turns): Shown[] => turns.flatMap((t) => t.events.filter((e): e is Shown => e.t === 'show'));
const mean = (all: number[]): number => (all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0);

export function luck(turns: Turns, final: CribState, names: [string, string]): LuckReport | null {
  const shows = showsOf(turns);
  const deals = turns.filter((t) => t.events.some((e) => e.t === 'show')).length;
  if (deals < 3) return null;
  const of = (seat: Seat, kind: 'hand' | 'crib'): number[] => shows.filter((e) => e.seat === seat && e.kind === kind).map((e) => e.pts);
  const both = (make: (seat: Seat) => string): [string, string] => [make(0), make(1)];
  const average = (kind: 'hand' | 'crib') => both((k) => (of(k, kind).length ? mean(of(k, kind)).toFixed(1) : '–'));
  const jacks = (seat: Seat): number => turns.flatMap((t) => t.events).filter((e) => e.t === 'score' && e.why === 'heels' && e.seat === seat).length;

  const gap = mean(of(0, 'hand')) - mean(of(1, 'hand'));
  const lucky: Seat = gap >= 0 ? 0 : 1;
  const size = Math.abs(gap);
  const headline =
    size < 1 ? LUCK.even
    : final.over && final.over.winner !== lucky ? fill(LUCK.less, { N: names[otherSeat(lucky)] })
    : size >= 2 ? fill(LUCK.fond, { N: names[lucky] })
    : fill(LUCK.leaned, { N: possessive(names[lucky]) });
  return {
    headline,
    lines: [
      { label: LUCK.hand, values: average('hand'), expected: LUCK.handUsual },
      { label: LUCK.best, values: both((k) => String(Math.max(0, ...of(k, 'hand')))) },
      { label: LUCK.crib, values: average('crib'), expected: LUCK.cribUsual },
      { label: LUCK.jacks, values: both((k) => String(jacks(k))), expected: LUCK.jacksUsual },
    ],
  };
}

export function feats(final: CribState, turns: Turns): Feat[] {
  const out: Feat[] = [];
  const add = (id: string, line: string, feed: boolean, seat?: Seat): void => void out.push({ id, line, feed, ...(seat === undefined ? {} : { seat }) });
  const events = turns.flatMap((t) => t.events);
  const shows = showsOf(turns);
  const best = shows.reduce<Shown | null>((top, e) => (!top || e.pts > top.pts ? e : top), null);
  const winner = final.over?.winner;
  const margin = winner === undefined ? 0 : final.rules.target - final.scores[otherSeat(winner)];

  if (best?.pts === 29) add('perfect-29', FEATS.perfect, true, best.seat);
  else if (best && best.pts >= 20) add('big-hand', fill(FEATS.big, { n: best.pts }), true, best.seat);

  const four = events.find((e) => e.t === 'score' && e.why === 'pair' && e.full === 12);
  if (four) add('four-alike', FEATS.four, true, four.seat);
  if (winner !== undefined && margin >= 1 && margin <= 3) add('photo-finish', fill(FEATS.close, { n: margin }), true, winner);

  if (final.rules.countIt) {
    // the Tide always counts right: no medal for that
    const counts = turns.filter((t) => t.by !== 'tide').flatMap((t) => t.events).filter((e) => e.t === 'counted');
    const sharp = ([0, 1] as const).filter((k) => {
      const mine = counts.filter((e) => e.seat === k);
      return mine.length >= 3 && mine.every((e) => e.found === e.of);
    });
    if (sharp.length === 2) add('sharp-eyes', FEATS.sharpBoth, true);
    else if (sharp.length) add('sharp-eyes', FEATS.sharp, true, sharp[0]);
  }

  const reason = final.over?.reason;
  if (reason === 'heels') add('jack-home', FEATS.jack, true, winner);
  if (reason === 'play' || reason === 'go' || reason === 'last') add('peg-out', FEATS.pegged, false, winner);
  const nought = shows.find((e) => e.kind === 'hand' && e.pts === 0);
  if (nought) add('nineteen', FEATS.nineteen, false, nought.seat);
  return out;
}

/** How it was won, in one line, for the finished table. */
export function endingLine(s: CribState, names: [string, string]): string {
  if (!s.over) return '';
  const { winner, reason } = s.over;
  const show = s.show;
  if (reason === 'hand' && show && show.dealNo === s.dealNo && winner !== show.dealer) {
    const loser = otherSeat(winner);
    // would the hand that never got counted have been enough?
    const uncounted = s.rules.target - s.scores[loser];
    if (uncounted <= handWorth(s, loser)) return fill(ENDINGS.first!, { N: names[winner] });
  }
  return ENDINGS[reason]!;
}

const handWorth = (s: CribState, seat: Seat): number => (s.kept[seat].length === 4 ? showScore(s.kept[seat], s.cut, false).pts : 0);
