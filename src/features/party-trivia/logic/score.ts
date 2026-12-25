// Points and pair results. Seats, never names: both phones must compute byte-identical summaries.
import { BASE, FINAL_MULT, SPEED_MAX, DUEL_ROUNDS } from '../config';
import type {
  DailySummary, DecidedBy, DuelRoom, DuelSummary, LiveAnswer, MemberId, Row, Seat, SeatOrDraw, StepItem, TriviaAnswer,
} from './types';

/** Seat 0 is the member whose id sorts first. */
export function seatsOf(a: MemberId, b: MemberId): [MemberId, MemberId] {
  return a < b ? [a, b] : [b, a];
}

type Answer = TriviaAnswer | undefined;

/** An answer counts only for the question it was given to (spec 4.3, integrity rule). */
function valid(step: StepItem, answer: Answer): answer is TriviaAnswer {
  return !!answer && answer.id === step.id && !answer.pass;
}
const pickOf = (step: StepItem, answer: Answer): number | null => (valid(step, answer) ? answer.pick ?? null : null);
const guessOf = (step: StepItem, answer: Answer): number | null => (valid(step, answer) ? answer.n ?? null : null);

export function scoreDaily(
  seats: [MemberId, MemberId], steps: readonly StepItem[], x: readonly Answer[], y: readonly Answer[],
): DailySummary {
  const out: DailySummary = {
    v: 1, kind: 'daily', seats, known: 0, both: 0, onlyX: 0, onlyY: 0, neither: 0, twins: 0, each: [0, 0], rows: [],
  };
  steps.forEach((step, i) => {
    const px = pickOf(step, x[i]);
    const py = pickOf(step, y[i]);
    const xOk = px === step.a;
    const yOk = py === step.a;
    if (xOk) out.each[0] += 1;
    if (yOk) out.each[1] += 1;
    if (xOk && yOk) out.both += 1;
    else if (xOk) out.onlyX += 1;
    else if (yOk) out.onlyY += 1;
    else out.neither += 1;
    if (xOk || yOk) out.known += 1;
    if (px !== null && px === py) out.twins += 1;
    out.rows.push({ id: step.id, x: px, y: py });
  });
  return out;
}

export interface Guess { n: number | null; ms?: number }

/** Nearer wins; with times, equal distances go to the quicker guess. A missing guess is beaten by any guess. */
export function tieBreak(value: number, x: Guess, y: Guess): { winner: SeatOrDraw; decidedBy: DecidedBy } {
  const dx = x.n === null ? Infinity : Math.abs(x.n - value);
  const dy = y.n === null ? Infinity : Math.abs(y.n - value);
  if (dx !== dy) return { winner: dx < dy ? 0 : 1, decidedBy: 'tiebreak' };
  if (dx !== Infinity && x.ms !== undefined && y.ms !== undefined && x.ms !== y.ms) {
    return { winner: x.ms < y.ms ? 0 : 1, decidedBy: 'tiebreak' };
  }
  return { winner: 'draw', decidedBy: 'level' };
}

function tbRow(step: StepItem, x: number | null, y: number | null): DuelSummary['tb'] {
  return { value: step.num!.value, ...(step.num!.unit ? { unit: step.num!.unit } : {}), x, y };
}

/** Rounds 1-7, then the tide-breaker as the last step. */
export function scoreDuelLeg(
  seats: [MemberId, MemberId], steps: readonly StepItem[], x: readonly Answer[], y: readonly Answer[],
): DuelSummary {
  const scores: [number, number] = [0, 0];
  const rows: Row[] = [];
  steps.slice(0, DUEL_ROUNDS).forEach((step, i) => {
    const px = pickOf(step, x[i]);
    const py = pickOf(step, y[i]);
    if (!valid(step, x[i]) || !valid(step, y[i])) {
      rows.push({ id: step.id, x: px, y: py, pts: [0, 0], void: true });
      return;
    }
    const worth = BASE * (i === DUEL_ROUNDS - 1 ? FINAL_MULT : 1);
    const pts: [number, number] = [px === step.a ? worth : 0, py === step.a ? worth : 0];
    scores[0] += pts[0];
    scores[1] += pts[1];
    rows.push({ id: step.id, x: px, y: py, pts });
  });
  const last = steps[DUEL_ROUNDS];
  const nx = last ? guessOf(last, x[DUEL_ROUNDS]) : null;
  const ny = last ? guessOf(last, y[DUEL_ROUNDS]) : null;
  const decided: { winner: SeatOrDraw; decidedBy: DecidedBy } = scores[0] !== scores[1]
    ? { winner: scores[0] > scores[1] ? 0 : 1, decidedBy: 'points' }
    : last?.num ? tieBreak(last.num.value, { n: nx }, { n: ny }) : { winner: 'draw', decidedBy: 'level' };
  return {
    v: 1, kind: 'duel', live: false, seats, scores, ...decided, ...(last?.num ? { tb: tbRow(last, nx, ny) } : {}), rows,
  };
}

/** Points for one live answer; `windowMs` 0 means no clock and no speed bonus. */
export function livePoints(correct: boolean, ms: number, windowMs: number, roundNo: number): number {
  if (!correct) return 0;
  const used = windowMs ? Math.min(1, Math.max(0, ms / windowMs)) : 1;
  const speed = windowMs ? Math.round(SPEED_MAX * (1 - used)) : 0;
  return (BASE + speed) * (roundNo === DUEL_ROUNDS ? FINAL_MULT : 1);
}

export function livePick(answer: LiveAnswer | null): number | null {
  return answer && !answer.pass ? answer.pick ?? null : null;
}

/** The result card of a finished live Duel, or null while it is still going. */
export function summaryOfRoom(room: DuelRoom): DuelSummary | null {
  if (room.phase !== 'done' || room.winner === undefined || !room.decidedBy) return null;
  return {
    v: 1, kind: 'duel', live: true, seats: room.seats, scores: room.scores, winner: room.winner, decidedBy: room.decidedBy,
    ...(room.tb ? { tb: tbRow(room.tb.item, room.tb.n[0], room.tb.n[1]) } : {}),
    rows: room.log.map((row) => ({ id: row.item.id, x: row.picks[0], y: row.picks[1], pts: row.pts })),
  };
}

export type FollowUpPick =
  | { kind: 'knew'; seat: Seat; step: StepItem }
  | { kind: 'twin'; option: string; step: StepItem }
  | { kind: 'repeat' };

/** One question worth asking each other about (spec 4.4.5). */
export function pickFollowUp(steps: readonly StepItem[], rows: readonly Row[]): FollowUpPick {
  const hardest = (test: (row: Row, step: StepItem) => boolean): { row: Row; step: StepItem } | null => {
    let found: { row: Row; step: StepItem } | null = null;
    rows.forEach((row, i) => {
      const step = steps[i];
      if (!step || step.num || row.void || !test(row, step)) return;
      if (!found || step.d >= found.step.d) found = { row, step };
    });
    return found;
  };
  const one = hardest((row, step) => (row.x === step.a) !== (row.y === step.a));
  if (one) return { kind: 'knew', seat: one.row.x === one.step.a ? 0 : 1, step: one.step };
  const twin = hardest((row, step) => row.x !== null && row.x === row.y && row.x !== step.a);
  if (twin) return { kind: 'twin', option: twin.step.opts[twin.row.x!]!, step: twin.step };
  return { kind: 'repeat' };
}
