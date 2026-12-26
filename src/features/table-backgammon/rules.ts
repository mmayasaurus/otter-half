// Backgammon as a TableGame (spec 4). Pure functions, no React and no board or dice kit: this file also runs in the Tide's
// worker. How checkers move lives in moves.ts; the sentences live in content.ts.
import { IllegalMoveError, nextInts, otherSeat } from '@/kits/table-core-kit';
import type { Feat, Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { FEATS, WHY, describe } from './content';
import {
  BAR, HOME, OFF, allHome, canonicalPlays, hasPlay, isHeld, landing, legalSteps, mostDice, moveOne, pips, playSteps, rearmost, spread, winSize, without,
  type Both, type Landed, type Pts, type Step,
} from './moves';

export type { Landed, Pts, Step } from './moves';

export type BgRules = { start: 'classic' | 'hyper' };

export interface BgState {
  total: 15 | 3;
  /** By seat, each in its own numbering. */
  pts: [Pts, Pts];
  cur: SeedCursor;
  phase: 'roll' | 'move' | 'over';
  /** Seat to act; the winner once it is over. */
  turn: Seat;
  /** The current roll in rolled order; null in 'roll' and 'over'. */
  dice: [number, number] | null;
  /** [seat 0's die, seat 1's die]: ties first, the last entry decides who starts. */
  opening: [number, number][];
  /** Completed turns, blocked ones included. */
  turnNo: number;
  /** The last completed turn; no steps when it was blocked. */
  last: { seat: Seat; dice: [number, number]; steps: Landed[] } | null;
  tally: {
    hits: [number, number];
    blocked: [number, number];
    /** Most pips each seat has been behind at the end of any turn. */
    trail: [number, number];
    /** Ever held six points in a row. */
    prime: [boolean, boolean];
  };
  over: { winner: Seat; value: 1 | 2 | 3 } | null;
}

export type BgMove = { t: 'roll' } | { t: 'play'; steps: Step[] };

export type BgEvent = TableEvent & (
  | { t: 'roll'; seat: Seat; dice: [number, number] }
  | { t: 'blocked'; seat: Seat; onBar: boolean }
  | { t: 'step'; seat: Seat; from: number; to: number; die: number; hit: boolean }
  | { t: 'end'; seat: Seat; value: 1 | 2 | 3 }
);

export const ROLL: BgMove = { t: 'roll' };
export const REASONS = { 1: 'single', 2: 'gammon', 3: 'backgammon' } as const;

const STARTS: Record<BgRules['start'], readonly (readonly [point: number, checkers: number])[]> = {
  classic: [[24, 2], [13, 5], [8, 3], [6, 5]],
  hyper: [[24, 1], [23, 1], [22, 1]],
};

function startSide(start: BgRules['start']): Pts {
  const side: Pts = new Array<number>(26).fill(0);
  for (const [point, checkers] of STARTS[start]) side[point] = checkers;
  return side;
}

/** Two dice from the match's seed. The same stream as the dice kit's `rollDice`, whose entry would bring React along. */
function roll(cur: SeedCursor): [[number, number], SeedCursor] {
  const [[a, b], next] = nextInts(cur, 2, 6) as [[number, number], SeedCursor];
  return [[a + 1, b + 1], next];
}

export function newState(rules: BgRules, seed: SeedCursor): BgState {
  const start = rules.start === 'hyper' ? 'hyper' : 'classic';
  const opening: [number, number][] = [];
  let cur = seed;
  let dice: [number, number];
  do {
    [dice, cur] = roll(cur);
    opening.push(dice);
  } while (dice[0] === dice[1]);
  return {
    total: start === 'hyper' ? 3 : 15, pts: [startSide(start), startSide(start)], cur, phase: 'move', turn: dice[0] > dice[1] ? 0 : 1, dice: [...dice], opening,
    turnNo: 0, last: null, tally: { hits: [0, 0], blocked: [0, 0], trail: [0, 0], prime: [false, false] }, over: null,
  };
}

// ---- moves ------------------------------------------------------------------------------------------------------------

/** The newest answers: the shell, the View and `forced` all ask about the same position. */
const known = new WeakMap<BgState, BgMove[]>();
const NONE: BgMove[] = [];
const JUST_ROLL: BgMove[] = [ROLL];

export function legalMoves(s: BgState, seat: Seat): BgMove[] {
  if (s.over || s.turn !== seat) return NONE;
  if (s.phase === 'roll') return JUST_ROLL;
  let moves = known.get(s);
  if (!moves) {
    moves = canonicalPlays(s.pts, seat, s.dice!).map((steps) => ({ t: 'play', steps }));
    known.set(s, moves);
  }
  return moves;
}

function forced(s: BgState, seat: Seat): BgMove | null {
  if (s.over || s.turn !== seat || s.phase !== 'move') return null;
  const moves = known.get(s);
  if (moves) return moves.length === 1 ? moves[0]! : null;
  const plays = canonicalPlays(s.pts, seat, s.dice!, 2);
  return plays.length === 1 ? { t: 'play', steps: plays[0]! } : null;
}

const setSeat = <T>(pair: readonly [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, pair[1]] : [pair[0], value]);

export function longestWall(side: readonly number[]): number {
  let best = 0;
  let run = 0;
  for (let p = 1; p <= 24; p++) best = Math.max(best, (run = side[p]! >= 2 ? run + 1 : 0));
  return best;
}

/**
 * The position after a turn of these steps, without asking whether they are allowed. `apply` asks first; the Tide only
 * tries plays that `legalMoves` has just listed, hundreds at a time.
 */
export function settle(s: BgState, seat: Seat, steps: readonly Step[]): { state: BgState; landed: Landed[] } {
  const { pts, landed } = playSteps(s.pts, seat, steps);
  const after = pts as [Pts, Pts];
  const { tally } = s;
  const behind = pips(after[0]) - pips(after[1]);
  const won = after[seat][OFF] === s.total;
  const other = otherSeat(seat);
  return {
    landed,
    state: {
      ...s, pts: after, dice: null, turnNo: s.turnNo + 1, last: { seat, dice: s.dice!, steps: landed },
      phase: won ? 'over' : 'roll', turn: won ? seat : other,
      tally: {
        ...tally,
        hits: setSeat(tally.hits, seat, tally.hits[seat] + landed.filter((l) => l.hit).length),
        trail: [Math.max(tally.trail[0], behind), Math.max(tally.trail[1], -behind)],
        prime: setSeat(tally.prime, seat, tally.prime[seat] || longestWall(after[seat]) >= 6),
      },
      over: won ? { winner: seat, value: winSize(after[other]) } : null,
    },
  };
}

function applyRoll(s: BgState, seat: Seat): { state: BgState; events: BgEvent[] } {
  const [dice, cur] = roll(s.cur);
  const rolled: BgEvent = { t: 'roll', seat, dice: [...dice] };
  if (hasPlay(s.pts, seat, dice)) return { state: { ...s, cur, dice, phase: 'move' }, events: [rolled] };
  return {
    state: {
      ...s, cur, dice: null, phase: 'roll', turn: otherSeat(seat), turnNo: s.turnNo + 1, last: { seat, dice, steps: [] },
      tally: { ...s.tally, blocked: setSeat(s.tally.blocked, seat, s.tally.blocked[seat] + 1) },
    },
    events: [rolled, { t: 'blocked', seat, onBar: s.pts[seat][BAR]! > 0 }],
  };
}

function apply(s: BgState, m: BgMove, seat: Seat): { state: BgState; events: BgEvent[] } {
  const problem = explainIllegal(s, m, seat);
  if (problem !== null) throw new IllegalMoveError(problem);
  if (m.t === 'roll') return applyRoll(s, seat);
  const { state, landed } = settle(s, seat, m.steps);
  const events: BgEvent[] = landed.map(({ from, to, die, hit }) => ({ t: 'step', seat, from, to, die, hit }));
  if (state.over) events.push({ t: 'end', seat, value: state.over.value });
  return { state, events };
}

// ---- why not (spec 4.8) ------------------------------------------------------------------------------------------------

export interface WhyNot { line: string; pulse: number[] }

const ANYONE = 'The other side';
const points = (side: readonly number[], test: (p: number) => boolean): number[] => side.flatMap((n, p) => (p > OFF && n > 0 && test(p) ? [p] : []));

/** The dice left after some local steps. */
export const restAfter = (dice: readonly [number, number], steps: readonly Step[]): number[] => steps.reduce<number[]>((rest, { die }) => without(rest, die), spread(dice));

/**
 * Why the checker on `from` (or, for 0, a tap on the shelf) does nothing after `steps`, and which of my points explain it. Looks at every die that is left, or
 * only at `die` when the player picked that one. The first row of the table that fits wins.
 */
export function whyNot(s: BgState, seat: Seat, steps: readonly Step[], from: number, die?: number, other = ANYONE): WhyNot {
  if (s.over) return { line: WHY.over, pulse: [] };
  if (s.turn !== seat) return { line: WHY.notYet, pulse: [] };
  if (!s.dice) return { line: WHY.rollFirst, pulse: [] };
  const double = s.dice[0] === s.dice[1];
  const pts = playSteps(s.pts, seat, steps).pts;
  const mine = pts[seat];
  const theirs = pts[otherSeat(seat)];
  const rest = restAfter(s.dice, steps);
  const tried = die === undefined ? [...new Set(rest)] : [die];
  const legal = legalSteps(pts, seat, rest);
  const playable = [...new Set(legal.map((l) => l.from))];

  if (mine[BAR]! > 0 && from !== BAR) return { line: WHY.barFirst, pulse: [BAR] };
  if (rest.length === 0) return { line: WHY.spent(double), pulse: [] };
  if (from === OFF && !allHome(mine)) return { line: WHY.notHome, pulse: points(mine, (p) => p > HOME) };
  if (from !== OFF && !mine[from]) return { line: WHY.notYours, pulse: [] };
  if (from === OFF) return { line: WHY.cannot, pulse: playable };
  if (tried.every((d) => isHeld(theirs, from - d))) {
    const held = tried.map((d) => from - d);
    return { line: WHY.held(other, held), pulse: held };
  }
  const possible = tried.filter((d) => landing(mine, theirs, from, d) !== null);
  const leaving = tried.filter((d) => from - d < 1 && !possible.includes(d));
  if (leaving.length && !allHome(mine)) return { line: WHY.notHome, pulse: points(mine, (p) => p > HOME) };
  if (leaving.length && rearmost(mine) > from) return { line: WHY.fromBehind(leaving[0]!), pulse: points(mine, (p) => p > from) };
  const [tries] = possible;
  // only with two different dice: a step with one of four equal dice never costs another one
  if (tries !== undefined && !legal.some((l) => l.from === from && l.die === tries)) {
    const [left] = without(rest, tries);
    return { line: mostDice(pts, seat, rest) === 1 ? WHY.onlyHigher(rest[0]!) : WHY.strands(left ?? tries), pulse: playable };
  }
  return { line: WHY.cannot, pulse: playable };
}

const isStep = (x: unknown): x is Step =>
  typeof x === 'object' && x !== null && Number.isInteger((x as Step).from) && Number.isInteger((x as Step).die);

/** The first thing wrong with a move, or null when it is fine. */
function explainIllegal(s: BgState, attempt: unknown, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.notYet;
  const m = attempt as Partial<{ t: string; steps: unknown[] }> | null;
  if (m?.t === 'roll') return s.phase === 'roll' ? null : WHY.rolled;
  if (s.phase === 'roll' || !s.dice) return WHY.rollFirst;
  if (m?.t !== 'play' || !Array.isArray(m.steps) || !m.steps.every(isStep)) return WHY.cannot;
  const memo = new Map<string, number>();
  let pts: Both = s.pts;
  let rest = spread(s.dice);
  for (const [i, step] of m.steps.entries()) {
    const legal = legalSteps(pts, seat, rest, memo);
    const found = legal.find((l) => l.from === step.from && l.die === step.die);
    if (!found) return rest.length && !rest.includes(step.die) ? WHY.cannot : whyNot(s, seat, m.steps.slice(0, i), step.from, step.die).line;
    pts = moveOne(pts, seat, found.from, found.to).pts;
    rest = without(rest, step.die);
  }
  if (legalSteps(pts, seat, rest, memo).length === 0) return null;
  return s.dice[0] === s.dice[1] ? WHY.strandsDouble : WHY.strands(rest[0]!);
}

// ---- move codes (spec 4.7) ----------------------------------------------------------------------------------------------

export const encode = (m: BgMove): string => (m.t === 'roll' ? 'r' : m.steps.map(({ from, die }) => `${String.fromCharCode(96 + from)}${die}`).join(''));

export function decode(text: string): BgMove {
  if (text === 'r') return ROLL;
  if (!/^(?:[a-y][1-6]){1,4}$/.test(text)) throw new IllegalMoveError(WHY.cannot);
  return { t: 'play', steps: Array.from(text.matchAll(/(.)(.)/g), ([, from, die]) => ({ from: from!.charCodeAt(0) - 96, die: Number(die) })) };
}

// ---- the end -------------------------------------------------------------------------------------------------------------

function outcome(s: BgState): Outcome | null {
  return s.over && { kind: 'win', winner: s.over.winner, reason: REASONS[s.over.value], value: s.over.value };
}

/** Rare enough to be worth a mention: 50 pips behind with fifteen checkers, 30 with three. */
const comebackFrom = (s: BgState): number => (s.total === 3 ? 30 : 50);

export function featsOf(s: BgState): Feat[] {
  if (!s.over) return [];
  const { winner, value } = s.over;
  const { trail, prime, hits } = s.tally;
  const feats: Feat[] = [];
  const add = (id: string, line: string, feed: boolean): void => void feats.push({ id, line, seat: winner, feed });
  if (value === 3) add('backgammon', FEATS.backgammon, true);
  if (value === 2 && s.total === 15) add('gammon', FEATS.gammon, true); // with three checkers most wins are gammons
  if (trail[winner] >= comebackFrom(s)) add('comeback', FEATS.comeback(trail[winner]), true);
  if (prime[winner]) add('full-wall', FEATS.wall, false);
  if (hits[otherSeat(winner)] === 0) add('unbumped', FEATS.unbumped, false);
  return feats;
}

export const game: TableGame<BgState, BgMove, BgEvent, BgRules> = {
  id: 'table-backgammon',
  version: 1,
  setup: (rules, seed) => newState(rules, seed), // whoever core would let start, the opening dice decide
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome,
  scores: (s) => [s.pts[0][OFF]!, s.pts[1][OFF]!],
  reveals: (_s, m) => m.t === 'roll',
  forced,
  explainIllegal,
  describe,
  encode,
  decode,
};
