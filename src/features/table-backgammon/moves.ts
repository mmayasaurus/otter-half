// How checkers move (spec 4.1, 4.4 to 4.6). Pure, and the only place that knows it: the rules, the taps on the board,
// the why-lines and the Tide all ask `legalSteps`. Every seat counts in its own numbering: 24 is the farthest point,
// 1 the last one before home, 25 the bar and 0 off the board. My point p is my partner's 25 − p.
import { otherSeat, type Seat } from '@/kits/table-core-kit';

/** Checkers by own index, length 26: [0] off, [1..24] points, [25] bar. */
export type Pts = number[];
export type Both = readonly [Pts, Pts];
export interface Step { from: number; die: number }
export interface Landed extends Step { to: number; hit: boolean }

export const BAR = 25;
export const OFF = 0;
export const HOME = 6;

// ---- reading a side ------------------------------------------------------------------------------------------

/** Steps still to go; a checker on the bar counts 25. */
export const pips = (side: readonly number[]): number => side.reduce((sum, n, i) => sum + n * i, 0);
/** Index of the checker farthest from home; 0 when all are off. */
export function rearmost(side: readonly number[]): number {
  let i = BAR;
  while (i > 0 && !side[i]) i -= 1;
  return i;
}
export const allHome = (side: readonly number[]): boolean => rearmost(side) <= HOME;
/** Can anybody still bump anybody? */
export const inContact = (pts: Both): boolean => rearmost(pts[0]) + rearmost(pts[1]) > BAR;
/** Does the other side hold my point p with two or more? */
export const isHeld = (theirs: readonly number[], p: number): boolean => p >= 1 && theirs[25 - p]! >= 2;

/** 1 single, 2 gammon, 3 backgammon, from what the loser has left. */
export function winSize(loser: readonly number[]): 1 | 2 | 3 {
  if (loser[OFF]! > 0) return 1;
  return rearmost(loser) >= 19 ? 3 : 2;
}

// ---- one step ------------------------------------------------------------------------------------------------

/** Where one die takes a checker from `from`, or null when it may not go. Says nothing about the rest of the roll. */
export function landing(mine: readonly number[], theirs: readonly number[], from: number, die: number): number | null {
  if (from < 1 || !mine[from] || (mine[BAR]! > 0 && from !== BAR)) return null;
  const to = from - die;
  if (to >= 1) return isHeld(theirs, to) ? null : to;
  const back = rearmost(mine);
  return back <= HOME && (to === 0 || back === from) ? OFF : null;
}

/** The position after a step that `landing` allows. The input is left alone. */
export function moveOne(pts: Both, seat: Seat, from: number, to: number): { pts: [Pts, Pts]; hit: boolean } {
  const mine = [...pts[seat]];
  let theirs = pts[otherSeat(seat)];
  mine[from]! -= 1;
  mine[to]! += 1;
  const hit = to >= 1 && theirs[25 - to] === 1;
  if (hit) {
    theirs = [...theirs];
    theirs[25 - to] = 0;
    theirs[BAR]! += 1;
  }
  return { pts: seat === 0 ? [mine, theirs] : [theirs, mine], hit };
}

/** Plays steps one after another without asking whether they are allowed. */
export function playSteps(start: Both, seat: Seat, steps: readonly Step[]): { pts: Both; landed: Landed[] } {
  let pts = start;
  const landed = steps.map(({ from, die }): Landed => {
    const to = Math.max(OFF, from - die);
    const next = moveOne(pts, seat, from, to);
    pts = next.pts;
    return { from, die, to, hit: next.hit };
  });
  return { pts, landed };
}

// ---- using as much of the roll as possible ----------------------------------------------------------------------

/** The dice a roll gives, in the order they are tried: four of a double, else the higher first. */
export const spread = (dice: readonly [number, number]): number[] => {
  const [a, b] = dice;
  return a === b ? [a, a, a, a] : [Math.max(a, b), Math.min(a, b)];
};
export function without(rest: readonly number[], die: number): number[] {
  const left = [...rest];
  const i = left.indexOf(die);
  if (i >= 0) left.splice(i, 1);
  return left;
}

/**
 * Remembers `maxUse` during one question. A turn only ever bumps lone checkers, so the points the other side holds stay
 * the same throughout and my own checkers plus the dice left are the whole key.
 */
type Memo = Map<string, number>;

function maxUse(mine: Pts, theirs: Pts, rest: readonly number[], memo: Memo): number {
  if (rest.length === 0) return 0;
  const key = `${rest.join('')}|${mine.join()}`;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = 0;
  search: for (let i = 0; i < rest.length; i++) {
    const die = rest[i]!;
    if (die === rest[i - 1]) continue;
    const left = without(rest, die);
    for (let from = rearmost(mine); from >= 1; from--) {
      const to = landing(mine, theirs, from, die);
      if (to === null) continue;
      const after = [...mine];
      after[from]! -= 1;
      after[to]! += 1;
      best = Math.max(best, 1 + maxUse(after, theirs, left, memo));
      if (best === rest.length) break search;
    }
  }
  memo.set(key, best);
  return best;
}

/** The most dice of `rest` that can still be played, in whatever order. */
export const mostDice = (pts: Both, seat: Seat, rest: readonly number[]): number => maxUse(pts[seat], pts[otherSeat(seat)], rest, new Map());

/**
 * Every single step that may be played now: the ones after which as many dice as possible can still be used, and only
 * the higher die when either could be played but not both. `rest`: the dice not used yet, higher first.
 * Empty when the turn is complete. Higher die first, then the checker farther back.
 */
export function legalSteps(pts: Both, seat: Seat, rest: readonly number[], memo: Memo = new Map()): Landed[] {
  const mine = pts[seat];
  const theirs = pts[otherSeat(seat)];
  const most = maxUse(mine, theirs, rest, memo);
  if (most === 0) return [];
  const steps: Landed[] = [];
  for (let i = 0; i < rest.length; i++) {
    const die = rest[i]!;
    if (die === rest[i - 1]) continue;
    // two different dice are only left at the start of a turn; the higher one comes first
    if (most === 1 && rest.length > 1 && steps.length) break;
    const left = without(rest, die);
    for (let from = rearmost(mine); from >= 1; from--) {
      const to = landing(mine, theirs, from, die);
      if (to === null) continue;
      const next = moveOne(pts, seat, from, to);
      if (1 + maxUse(next.pts[seat], theirs, left, memo) === most) steps.push({ from, die, to, hit: next.hit });
    }
  }
  return steps;
}

export const positionKey = (pts: Both): string => `${pts[0].join()}/${pts[1].join()}`;

/** One play per final position (spec 4.6), in the order they are found. Stops once `limit` are known. */
export function canonicalPlays(pts: Both, seat: Seat, dice: readonly [number, number], limit = Infinity): Step[][] {
  const found = new Map<string, Step[]>();
  const memo: Memo = new Map();
  const double = dice[0] === dice[1];
  const walk = (at: Both, rest: readonly number[], path: Step[]): void => {
    const steps = legalSteps(at, seat, rest, memo);
    if (steps.length === 0) {
      const key = positionKey(at);
      if (path.length && !found.has(key)) found.set(key, path);
      return;
    }
    for (const { from, die, to } of steps) {
      if (found.size >= limit) return;
      // with four equal dice the order never matters: always the checker farther back first
      if (double && path.length && from > path[path.length - 1]!.from) continue;
      walk(moveOne(at, seat, from, to).pts, without(rest, die), [...path, { from, die }]);
    }
  };
  walk(pts, spread(dice), []);
  return [...found.values()];
}

/** Is there any play at all? */
export const hasPlay = (pts: Both, seat: Seat, dice: readonly [number, number]): boolean => legalSteps(pts, seat, spread(dice)).length > 0;
