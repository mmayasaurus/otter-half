// The rules of reversi, pure and complete. No React and no board kit: the bot's worker runs this file too.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { BreakdownLine, Feat, Outcome, Seat, SetupContext, TableEvent, TableGame } from '@/kits/table-core-kit';
import { describeEvent, FEAT_LINES, SCORE_LABELS, WHY } from './content';

// ---- shapes ------------------------------------------------------------------------------------------------

export type Size = 8 | 6;
/** 0 open, otherwise seat + 1. */
export type Spot = 0 | 1 | 2;

export interface RvRules { size?: Size; opening?: 'fixed' | 'open'; emptiesToWinner?: boolean }
export interface RvMove { cell: number }
export type EndReason = 'full' | 'stuck' | 'wipe-out';

export type RvEvent = TableEvent & (
  /** Each line runs outward from the new pebble. */
  | { t: 'place'; seat: Seat; cell: number; lines: number[][] }
  /** One of the first four of an open centre. */
  | { t: 'set'; seat: Seat; cell: number }
  /** `seat` could not move; `next` plays again. */
  | { t: 'pass'; seat: Seat; next: Seat }
  | { t: 'end'; reason: EndReason; counts: [number, number]; winner: Seat | null });

export interface RvState {
  size: Size;
  cells: Spot[];
  dark: Seat;
  /** Meaningless once `over` is set. */
  turn: Seat;
  phase: 'centre' | 'play';
  /** Commits so far. */
  ply: number;
  /** Pebbles placed, by seat. */
  made: [number, number];
  last: { cell: number; seat: Seat; turned: number[] } | null;
  /** Who was skipped by the newest commit. */
  passed: Seat | null;
  passes: [number, number];
  /** Most pebbles turned in one move. */
  best: [number, number];
  /** Counts when the board first holds 50 pebbles (28 on the small board). */
  late: [number, number] | null;
  /** The last seat that was strictly ahead. */
  lead: Seat | null;
  /** Times `lead` went from one seat to the other. */
  swings: number;
  given: { seat: Seat; corners: number } | null;
  emptiesToWinner: boolean;
  over: null | { winner: Seat | null; reason: EndReason; counts: [number, number]; empties: number };
}

// ---- the board ---------------------------------------------------------------------------------------------

/** Up, up-right, right, down-right, down, down-left, left, up-left. The order of lines depends on it. */
const STEPS: readonly (readonly [number, number])[] = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];

function raysOf(size: number): number[][][] {
  return Array.from({ length: size * size }, (_, cell) =>
    STEPS.map(([dr, dc]) => {
      const ray: number[] = [];
      for (let r = Math.floor(cell / size) + dr, c = (cell % size) + dc; r >= 0 && r < size && c >= 0 && c < size; r += dr, c += dc) ray.push(r * size + c);
      return ray;
    }));
}
/** For every cell, the cells in each direction from it, nearest first. Built once: the bot asks thousands of times. */
const RAYS: Readonly<Record<Size, number[][][]>> = { 8: raysOf(8), 6: raysOf(6) };

/** How many pebbles would turn along one ray. */
function trapped(cells: readonly Spot[], ray: readonly number[], mine: Spot): number {
  let n = 0;
  while (n < ray.length) {
    const spot = cells[ray[n]!];
    if (spot === 0) return 0;
    if (spot === mine) return n;
    n += 1;
  }
  return 0;
}

const ownSpot = (seat: Seat): Spot => (seat === 0 ? 1 : 2);

/** The trapped lines of a pebble set on `cell`, each running outward from it. */
export function linesFor(cells: readonly Spot[], size: Size, cell: number, seat: Seat): number[][] {
  const lines: number[][] = [];
  if (cells[cell] !== 0) return lines;
  for (const ray of RAYS[size][cell]!) {
    const n = trapped(cells, ray, ownSpot(seat));
    if (n > 0) lines.push(ray.slice(0, n));
  }
  return lines;
}

/** Does a pebble of `seat` on `cell` trap anything? Stops at the first line. */
export function canPlace(cells: readonly Spot[], size: Size, cell: number, seat: Seat): boolean {
  if (cells[cell] !== 0) return false;
  const mine = ownSpot(seat);
  for (const ray of RAYS[size][cell]!) if (trapped(cells, ray, mine) > 0) return true;
  return false;
}

function canMove(cells: readonly Spot[], size: Size, seat: Seat): boolean {
  for (let cell = 0; cell < cells.length; cell++) if (canPlace(cells, size, cell, seat)) return true;
  return false;
}

export function counts(cells: readonly Spot[]): [number, number] {
  let a = 0;
  let b = 0;
  for (const spot of cells) {
    if (spot === 1) a += 1;
    else if (spot === 2) b += 1;
  }
  return [a, b];
}

/** a1, h8, h1, a8: the order in which a head start hands them out. */
export const cornersOf = (size: number): number[] => [size * (size - 1), size - 1, size * size - 1, 0];

/** The four middle spots, ascending. */
export function middleOf(size: number): number[] {
  const h = size / 2;
  return [(h - 1) * size + h - 1, (h - 1) * size + h, h * size + h - 1, h * size + h];
}

/** 'd3': for people. Stored moves use the number, because a name means nothing without the size of the board. */
export const cellName = (size: number, cell: number): string => `${'abcdefgh'[cell % size]}${size - Math.floor(cell / size)}`;

// ---- setup -------------------------------------------------------------------------------------------------

function givenCorners(ctx: SetupContext): RvState['given'] {
  const n = /^corners-([1-4])$/.exec(ctx.headStart?.optionId ?? '');
  return ctx.headStart && n ? { seat: ctx.headStart.forSeat, corners: Number(n[1]) } : null;
}

function setup(rules: RvRules, ctx: SetupContext): RvState {
  const size = rules.size ?? 8;
  const dark = ctx.firstSeat;
  const cells: Spot[] = Array.from({ length: size * size }, () => 0);
  const open = rules.opening === 'open';
  if (!open) {
    middleOf(size).forEach((cell, i) => {
      cells[cell] = ownSpot(i === 0 || i === 3 ? dark : otherSeat(dark));
    });
  }
  const given = givenCorners(ctx);
  if (given) for (const cell of cornersOf(size).slice(0, given.corners)) cells[cell] = ownSpot(given.seat);
  return {
    size, cells, dark, turn: dark, phase: open ? 'centre' : 'play', ply: 0, made: [0, 0], last: null, passed: null, passes: [0, 0], best: [0, 0],
    late: null, lead: given ? given.seat : null, swings: 0, given, emptiesToWinner: rules.emptiesToWinner ?? false, over: null,
  };
}

// ---- a move ------------------------------------------------------------------------------------------------

const isCell = (s: RvState, cell: unknown): cell is number => typeof cell === 'number' && Number.isInteger(cell) && cell >= 0 && cell < s.cells.length;

/** Why this spot will not do, in a friendly sentence; null when it will. */
function refusal(s: RvState, cell: unknown, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.notYourTurn;
  if (!isCell(s, cell)) return WHY.offBoard;
  if (s.cells[cell] !== 0) return WHY.occupied;
  if (s.phase === 'centre') return middleOf(s.size).includes(cell) ? null : WHY.notMiddle;
  if (canPlace(s.cells, s.size, cell, seat)) return null;
  const theirs = ownSpot(otherSeat(seat));
  return RAYS[s.size][cell]!.some((ray) => ray.length > 0 && s.cells[ray[0]!] === theirs) ? WHY.nothingTrapped : WHY.nothingNear;
}

const bump = (pair: readonly [number, number], seat: Seat, to: number): [number, number] => (seat === 0 ? [to, pair[1]] : [pair[0], to]);
/** The number of pebbles at which `late` is noted. */
const lateAt = (size: Size): number => (size === 8 ? 50 : 28);

function applyMove(s: RvState, m: RvMove, seat: Seat): { state: RvState; events: RvEvent[] } {
  const cell: unknown = (m as RvMove | null | undefined)?.cell;
  const no = refusal(s, cell, seat);
  if (no !== null) throw new IllegalMoveError(no);
  const at = cell as number;
  const next = otherSeat(seat);
  const cells = s.cells.slice();
  const made = bump(s.made, seat, s.made[seat] + 1);

  if (s.phase === 'centre') {
    cells[at] = ownSpot(seat);
    const placed = made[0] + made[1];
    return {
      state: { ...s, cells, turn: next, ply: s.ply + 1, made, phase: placed < 4 ? 'centre' : 'play', last: { cell: at, seat, turned: [] }, passed: null },
      events: [{ t: 'set', seat, cell: at }],
    };
  }

  const lines = linesFor(s.cells, s.size, at, seat);
  const turned = lines.flat();
  cells[at] = ownSpot(seat);
  for (const c of turned) cells[c] = ownSpot(seat);
  const now = counts(cells);
  const ahead: Seat | null = now[0] === now[1] ? null : now[0] > now[1] ? 0 : 1;
  const state: RvState = {
    ...s, cells, ply: s.ply + 1, made, last: { cell: at, seat, turned }, passed: null,
    best: turned.length > s.best[seat] ? bump(s.best, seat, turned.length) : s.best,
    late: s.late === null && now[0] + now[1] === lateAt(s.size) ? now : s.late,
    lead: ahead ?? s.lead,
    swings: s.swings + (ahead !== null && s.lead !== null && ahead !== s.lead ? 1 : 0),
  };
  const events: RvEvent[] = [{ t: 'place', seat, cell: at, lines }];

  if (canMove(cells, s.size, next)) state.turn = next;
  else if (canMove(cells, s.size, seat)) {
    state.turn = seat;
    state.passed = next;
    state.passes = bump(s.passes, next, s.passes[next] + 1);
    events.push({ t: 'pass', seat: next, next: seat });
  } else {
    const empties = cells.length - now[0] - now[1];
    const reason: EndReason = now[0] === 0 || now[1] === 0 ? 'wipe-out' : empties === 0 ? 'full' : 'stuck';
    state.over = { winner: ahead, reason, counts: now, empties };
    events.push({ t: 'end', reason, counts: now, winner: ahead });
  }
  return { state, events };
}

function legalMoves(s: RvState, seat: Seat): RvMove[] {
  if (s.over || s.turn !== seat) return [];
  if (s.phase === 'centre') return middleOf(s.size).filter((cell) => s.cells[cell] === 0).map((cell) => ({ cell }));
  const out: RvMove[] = [];
  for (let cell = 0; cell < s.cells.length; cell++) if (canPlace(s.cells, s.size, cell, seat)) out.push({ cell });
  return out;
}

/** Live counts; open spots go to the winner of a finished game when the couple plays it that way. */
function scores(s: RvState): [number, number] {
  const now = counts(s.cells);
  const winner = s.over?.winner ?? null;
  return s.over && winner !== null && s.emptiesToWinner ? bump(now, winner, now[winner] + s.over.empties) : now;
}

function outcome(s: RvState): Outcome | null {
  if (!s.over) return null;
  const { winner, reason } = s.over;
  if (winner === null) return { kind: 'draw', reason: 'level' };
  const total = scores(s);
  return { kind: 'win', winner, reason: reason === 'wipe-out' ? 'wipe-out' : 'most pebbles', margin: total[winner] - total[otherSeat(winner)] };
}

export const game: TableGame<RvState, RvMove, RvEvent, RvRules> = {
  id: 'table-reversi',
  version: 1,
  setup: (rules, _seed, ctx) => setup(rules, ctx),
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply: applyMove,
  outcome,
  scores,
  forced(s, seat) {
    const legal = legalMoves(s, seat);
    return legal.length === 1 ? legal[0]! : null;
  },
  explainIllegal: (s, attempt, seat) => refusal(s, (attempt as Partial<RvMove> | null | undefined)?.cell, seat),
  describe: (e, names) => describeEvent(e, names),
  encode: (m) => String(m.cell),
  decode(text) {
    if (!/^\d{1,2}$/.test(text)) throw new Error(`table-reversi: "${text}" is not a move`);
    return { cell: Number(text) };
  },
};

// ---- the moments of a finished game ------------------------------------------------------------------------

/** Best first; the shell shows three. A game that was called has none. */
export function featsOf(final: RvState): Feat[] {
  const { over, last, size } = final;
  if (!over) return [];
  const feats: Feat[] = [];
  const { winner } = over;
  const small = size === 6;
  if (winner !== null) {
    const loser = otherSeat(winner);
    if (over.reason === 'wipe-out') feats.push({ id: 'wipe-out', line: FEAT_LINES.wipeOut, seat: winner, feed: true });
    if (last) {
      const k = last.turned.length;
      const before = (seat: Seat): number => over.counts[seat] + (seat === last.seat ? -(k + 1) : k);
      if (before(winner) < before(loser)) feats.push({ id: 'last-pebble', line: FEAT_LINES.lastPebble, seat: winner, feed: true });
    }
    const behind = final.late ? final.late[loser] - final.late[winner] : 0;
    if (behind > 0) feats.push({ id: 'comeback', line: FEAT_LINES.comeback(behind), seat: winner, feed: behind >= (small ? 6 : 10) });
    if (final.given?.seat !== winner && cornersOf(size).every((cell) => final.cells[cell] === ownSpot(winner))) {
      feats.push({ id: 'corners', line: FEAT_LINES.corners, seat: winner, feed: false });
    }
  }
  const [a, b] = final.best;
  const most = Math.max(a, b);
  if (most >= (small ? 7 : 12)) {
    const seat: Seat = a === b ? (winner ?? final.dark) : a > b ? 0 : 1;
    feats.push({ id: 'big-turn', line: FEAT_LINES.bigTurn(most), seat, feed: false });
  }
  if (winner !== null && Math.abs(over.counts[0] - over.counts[1]) <= 2) feats.push({ id: 'whisker', line: FEAT_LINES.whisker, seat: winner, feed: false });
  if (final.swings >= 15) feats.push({ id: 'seesaw', line: FEAT_LINES.seesaw(final.swings), feed: false });
  return feats;
}

/** The parts of the final score; the result card adds them up. */
export function scoreLines(s: RvState): BreakdownLine[] {
  const lines: BreakdownLine[] = [{ label: SCORE_LABELS.pebbles, values: counts(s.cells) }];
  if (s.over && s.over.winner !== null && s.emptiesToWinner && s.over.empties > 0) {
    lines.push({ label: SCORE_LABELS.empties, values: s.over.winner === 0 ? [s.over.empties, 0] : [0, s.over.empties] });
  }
  return lines;
}
