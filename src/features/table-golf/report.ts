// What a finished hole or match has to say: hole card lines, score lines, feats, the luck report, the coach (spec 6.2,
// 6.4, 7.4 and 7.5). Pure, so both phones say the same thing.
import { fork, nextInt, otherSeat } from '@/kits/table-core-kit';
import type { BreakdownLine, Feat, LuckReport, Seat, SeedCursor, TurnRecord } from '@/kits/table-core-kit';
import { cardName, isJoker, rankOf, sameRank } from '@/kits/table-cards-kit';
import type { CardId } from '@/kits/table-cards-kit';
import { COACH, FEATS, HOLE_LINES, LUCK, SCORE, stroke, type HoleCase } from './content';
import {
  CELLS, HEAD_START_ID, acrossFrom, cardStrokes, downCells, game, hasTurnedUp, isPaired, pairedColumns, pileTop, showing, stepView, totalsOf,
} from './rules';
import type { GolfEvent, GolfMove, GolfState, HoleRecord } from './rules';

const SEATS = [0, 1] as const;
const ALL_UP = CELLS.map(() => true);

// ---- the hole card's line ----------------------------------------------------------------------------------------------

/** Which case fits, and whom it is about. The first that fits wins. */
export function holeCase(h: HoleRecord): { id: HoleCase; about: Seat } {
  const [a, b] = h.strokes;
  const lower: Seat = b < a ? 1 : 0;
  const about = (fits: (seat: Seat) => boolean): Seat | null => (fits(lower) ? lower : fits(otherSeat(lower)) ? otherSeat(lower) : null);
  const spotless = about((s) => pairedColumns(h.grids[s], ALL_UP).length === 3);
  if (spotless !== null) return { id: 'spotless', about: spotless };
  const below = about((s) => h.strokes[s] < 0);
  if (below !== null) return { id: 'below', about: below };
  const zero = about((s) => h.strokes[s] === 0);
  if (zero !== null) return { id: 'zero', about: zero };
  if (a === b) return { id: 'level', about: lower };
  if (h.closer !== null && h.closer !== lower) return { id: 'answered', about: h.closer };
  if (Math.abs(a - b) === 1) return { id: 'one', about: lower };
  if (a > 20 && b > 20) return { id: 'rough', about: lower };
  return { id: h.closer === null ? 'sunset' : 'plain', about: lower };
}

export function holeLine(root: SeedCursor, hole: number, h: HoleRecord, names: [string, string]): string {
  const { id, about } = holeCase(h);
  const lines = HOLE_LINES[id];
  const [pick] = nextInt(fork(root, `line-${hole}`), lines.length);
  return lines[pick]!.replaceAll('{name}', names[about]).replaceAll('{other}', names[otherSeat(about)]);
}

// ---- the result card -----------------------------------------------------------------------------------------------------

export function scoreLines(s: GolfState): BreakdownLine[] {
  const lines: BreakdownLine[] = s.holes.map((h, i) => ({ label: SCORE.hole(i + 1, h.risk !== null), values: [stroke(h.strokes[0]), stroke(h.strokes[1])] }));
  if (s.bonus[0] !== 0 || s.bonus[1] !== 0) lines.push({ label: SCORE.headStart, values: [stroke(s.bonus[0]), stroke(s.bonus[1])] });
  return lines;
}

type Turns = readonly TurnRecord<GolfMove, GolfEvent>[];

/** For every hole somebody closed: what the other seat was showing before its last turn. Read from the turn records. */
function beforeLastTurns(turns: Turns, final: GolfState): Map<number, number> {
  const out = new Map<number, number>();
  const starter = final.holes[0]?.starter ?? 0;
  const headStart = SEATS.find((seat) => final.bonus[seat] !== 0);
  let s = game.viewFor!(
    game.setup(final.rules, final.root, { firstSeat: starter, ...(headStart === undefined ? {} : { headStart: { forSeat: headStart, optionId: HEAD_START_ID } }) }),
    'spectator',
  );
  for (const turn of turns) {
    for (const e of turn.events) {
      s = stepView(s, e);
      if (e.t === 'close') out.set(s.hole, showing(s.grids[otherSeat(e.seat)], s.up[otherSeat(e.seat)]));
    }
  }
  return out;
}

export function featsOf(final: GolfState, turns: Turns = []): Feat[] {
  const feats: Feat[] = [];
  /** One entry per seat, for the first hole in which it happened. */
  const perHole = (id: string, feed: boolean, line: (h: HoleRecord, seat: Seat, n: number) => string | null): void => {
    for (const seat of SEATS) {
      for (const [i, h] of final.holes.entries()) {
        const text = line(h, seat, i + 1);
        if (text === null) continue;
        feats.push({ id, line: text, seat, feed });
        break;
      }
    }
  };
  const spotless = (h: HoleRecord, seat: Seat): boolean => pairedColumns(h.grids[seat], ALL_UP).length === 3;
  perHole('spotless', true, (h, seat) => (spotless(h, seat) ? FEATS.spotless : null));
  // for a hole below zero the best one tells the story
  for (const seat of SEATS) {
    const best = Math.min(0, ...final.holes.map((h) => h.strokes[seat]));
    if (best < 0) feats.push({ id: 'below-sea-level', line: FEATS.below(best), seat, feed: true });
  }
  perHole('sea-level', true, (h, seat) => (h.strokes[seat] === 0 && !spotless(h, seat) ? FEATS.zero : null));

  const totals = totalsOf(final);
  if (final.holes.length >= 3) {
    for (const seat of SEATS) {
      if (totals[seat] <= 9 && final.bonus[seat] === 0) feats.push({ id: 'calm-match', line: FEATS.calm(totals[seat], final.holes.length), seat, feed: true });
    }
  }
  if (turns.length > 0) {
    const before = beforeLastTurns(turns, final);
    perHole('last-word', false, (h, seat, n) => {
      const was = before.get(n);
      if (h.closer === null || h.closer === seat || was === undefined) return null;
      return was > h.strokes[h.closer] && h.strokes[seat] < h.strokes[h.closer] ? FEATS.lastWord : null;
    });
  }
  const outcome = game.outcome(final);
  if (outcome?.kind === 'win' && outcome.margin === 1) feats.push({ id: 'one-stroke', line: FEATS.oneStroke, seat: outcome.winner, feed: false });
  return feats;
}

const LUCK_LEAST = 4;

/** Who the stock was kind to. Every drawn card ends up placed or thrown back, face up, so nothing private is in here. */
export function luckOf(turns: Turns, final: GolfState, names: [string, string]): LuckReport | null {
  const drawn: [CardId[], CardId[]] = [[], []];
  for (const { events } of turns) {
    for (const e of events) if (e.t === 'toss' || (e.t === 'swap' && e.from === 'stock')) drawn[e.seat].push(e.card);
  }
  if (drawn[0].length < LUCK_LEAST || drawn[1].length < LUCK_LEAST) return null;
  const average = drawn.map((cards) => cards.reduce((sum, c) => sum + cardStrokes(c), 0) / cards.length) as [number, number];
  const good = drawn.map((cards) => cards.filter((c) => cardStrokes(c) <= 0).length) as [number, number];
  const gap = Math.abs(average[0] - average[1]);
  const lucky: Seat = average[0] < average[1] ? 0 : 1;
  const outcome = game.outcome(final);
  const carried = outcome?.kind === 'win' && outcome.winner !== lucky;
  return {
    headline: gap < 1 ? LUCK.fair : carried ? LUCK.carried(names[otherSeat(lucky)]) : LUCK.kind(names[lucky]),
    lines: [
      { label: LUCK.drawn, values: [String(drawn[0].length), String(drawn[1].length)] },
      { label: LUCK.average, values: [oneDecimal(average[0]), oneDecimal(average[1])], expected: final.rules.jokers ? '5.2' : '5.5' },
      { label: LUCK.good(final.rules.jokers), values: [String(good[0]), String(good[1])] },
    ],
  };
}

const oneDecimal = (n: number): string => n.toFixed(1).replace('-', '−');

// ---- the coach ----------------------------------------------------------------------------------------------------------------

/** One quiet line for whoever hesitates. Looks at face-up cards and my own drawn card only. */
export function coachLine(s: GolfState, me: Seat): string | null {
  if (s.over) return null;
  if (!hasTurnedUp(s, me)) return COACH.turnUp;
  if (!hasTurnedUp(s, otherSeat(me)) || s.turn !== me) return null;
  const top = pileTop(s);
  if (s.held === null && top !== undefined && !isJoker(top)) {
    const wanted = CELLS.some((c) => s.up[me][c] && !isPaired(s.grids[me], s.up[me], c) && sameRank(s.grids[me][c]!, top) && !uselessPair(top, s, me, c));
    if (wanted) return COACH.match(cardName(top));
  }
  const them = otherSeat(me);
  const theirs = showing(s.grids[them], s.up[them]);
  if (s.closer === null && downCells(s, me).length === 1 && showing(s.grids[me], s.up[me]) < theirs) return COACH.close(theirs, downCells(s, them).length);
  if (s.turns < 2) return COACH.average;
  return COACH.rotation[s.turns % COACH.rotation.length]!;
}

/** Matching a two loses four strokes and matching a king wins none: neither is advice worth giving over a better card. */
function uselessPair(top: CardId, s: GolfState, me: Seat, cell: number): boolean {
  const across = acrossFrom(cell);
  const gives = s.up[me][across] ? cardStrokes(s.grids[me][across]!) : 5;
  return rankOf(top) === 2 || cardStrokes(s.grids[me][cell]!) + gives <= 0;
}
