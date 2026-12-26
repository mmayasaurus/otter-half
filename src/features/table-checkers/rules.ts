// Checkers, English rules: the whole game as pure functions (spec section 4). No React, no board kit: this file also
// runs in the Tide's worker. "Man" is an uncrowned piece and "king" a crowned one here; on screen both have kinder names.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Feat, HeadStart, Outcome, Seat, TableEvent, TableGame } from '@/kits/table-core-kit';

/** A dark square, 1..32. Square 1 is on seat 0's home row. */
export type Sq = number;
export type CkRules = { capture: 'must' | 'may'; goal: 'win' | 'lose' };
export const CLASSIC: CkRules = { capture: 'must', goal: 'win' };
/** The starting square, then every landing. */
export interface CkMove { path: Sq[] }

export interface CkState {
  rules: CkRules;
  /** Who started; this seat is drawn dark. */
  first: Seat;
  /** After the end: the seat that made the last move. */
  turn: Seat;
  /** 32 characters, index square − 1: '.' empty, 'a'/'A' seat 0 man/king, 'b'/'B' seat 1. */
  cells: string;
  ply: number;
  made: [number, number];
  /** Plies since the last capture or man move. */
  quiet: number;
  /** `turn + cells` after every ply since then, the position right after it included. */
  trail: string[];
  /** Pieces captured BY each seat, and how many of those were kings. */
  taken: [number, number];
  takenKings: [number, number];
  crowned: [number, number];
  /** Most pieces captured in one move. */
  best: [number, number];
  /** Largest deficit in captured pieces each seat has been in. */
  low: [number, number];
  last: { path: Sq[]; seat: Seat } | null;
  /** Head Start: who gave up men. */
  given?: { seat: Seat; count: 1 | 2 };
  over:
    | { kind: 'win'; winner: Seat; reason: 'cleared' | 'blocked' }
    | { kind: 'draw'; reason: 'repeat' | 'quiet' }
    | null;
}

export type CkEvent = TableEvent & (
  | { t: 'step'; seat: Seat; from: Sq; to: Sq }
  | { t: 'jump'; seat: Seat; path: Sq[]; took: { at: Sq; king: boolean }[] }
  | { t: 'crown'; seat: Seat; at: Sq }
  | { t: 'end'; seat: Seat; over: NonNullable<CkState['over']> }
);

/** Forty quiet moves by each player. The rules page says the same number. */
export const QUIET_LIMIT = 80;

// ---- squares -------------------------------------------------------------------------------------------------

export const rowOf = (s: Sq): number => (s - 1) >> 2;
const fileOf = (s: Sq): number => 2 * ((s - 1) & 3) + (rowOf(s) % 2 === 0 ? 1 : 0);
const squareAt = (row: number, file: number): Sq | null =>
  (row < 0 || row > 7 || file < 0 || file > 7 || (row + file) % 2 === 0 ? null : 4 * row + (file >> 1) + 1);

/** Id of the square on the board kit's 8 × 8 grid. */
export const cellOf = (s: Sq): number => 63 - (8 * rowOf(s) + fileOf(s));
/** The dark square of a cell, or null for a light one. */
export const squareOf = (cell: number): Sq | null => squareAt((63 - cell) >> 3, (63 - cell) & 7);
/** 'c3': what people read and hear. */
export function nameOf(s: Sq): string {
  const cell = cellOf(s);
  return `${'abcdefgh'[cell % 8]}${8 - (cell >> 3)}`;
}

/** Change in (row, file). Seat 0's men use the first two, seat 1's the last two, kings all four. */
const DIRECTIONS = [[1, -1], [1, 1], [-1, -1], [-1, 1]] as const;
const table = (reach: number): (Sq | null)[][] =>
  Array.from({ length: 33 }, (_, s) => (s === 0 ? [] : DIRECTIONS.map(([dr, df]) => squareAt(rowOf(s) + dr * reach, fileOf(s) + df * reach))));
/** NEAR[s][d] is the next square in a direction, FAR[s][d] the one behind it. */
const NEAR = table(1);
const FAR = table(2);

/** The square jumped over between two landings, or null when `b` is not a jump away from `a`. */
export function captureBetween(a: Sq, b: Sq): Sq | null {
  const d = FAR[a]?.indexOf(b) ?? -1;
  return d < 0 ? null : NEAR[a]![d]!;
}

// ---- pieces --------------------------------------------------------------------------------------------------

const EMPTY = '.';
const MEN = ['a', 'b'] as const;
const KINGS = ['A', 'B'] as const;
type Cells = string | string[];

export const pieceAt = (cells: Cells, s: Sq): { seat: Seat; king: boolean } | null => {
  const c = cells[s - 1];
  return c === undefined || c === EMPTY ? null : { seat: c === 'a' || c === 'A' ? 0 : 1, king: c === 'A' || c === 'B' };
};
const belongsTo = (c: string | undefined, seat: Seat): boolean => c === MEN[seat] || c === KINGS[seat];
const isKing = (c: string | undefined): boolean => c === 'A' || c === 'B';
const farRow = (seat: Seat): number => (seat === 0 ? 7 : 0);
const firstDir = (c: string): number => (c === 'b' ? 2 : 0);
const lastDir = (c: string): number => (c === 'a' ? 2 : 4);

/** Can piece `c` standing on `s` jump in direction `d`? `cells` must not hold the piece itself if it has left home. */
function canJump(cells: Cells, s: Sq, d: number, seat: Seat): boolean {
  const far = FAR[s]![d];
  if (!far || cells[far - 1] !== EMPTY) return false;
  return belongsTo(cells[NEAR[s]![d]! - 1], otherSeat(seat));
}
function jumpsOn(cells: Cells, s: Sq, c: string, seat: Seat): boolean {
  for (let d = firstDir(c); d < lastDir(c); d++) if (canJump(cells, s, d, seat)) return true;
  return false;
}
function stepsOn(cells: Cells, s: Sq, c: string): boolean {
  for (let d = firstDir(c); d < lastDir(c); d++) {
    const to = NEAR[s]![d];
    if (to && cells[to - 1] === EMPTY) return true;
  }
  return false;
}

export function hasJump(cells: string, seat: Seat): boolean {
  for (let s = 1; s <= 32; s++) if (belongsTo(cells[s - 1], seat) && jumpsOn(cells, s, cells[s - 1]!, seat)) return true;
  return false;
}
export function hasMove(cells: string, seat: Seat): boolean {
  for (let s = 1; s <= 32; s++) {
    const c = cells[s - 1]!;
    if (belongsTo(c, seat) && (stepsOn(cells, s, c) || jumpsOn(cells, s, c, seat))) return true;
  }
  return false;
}

/** Every complete chain of the piece on `start`, depth first. */
function jumpsFrom(cells: string, start: Sq, seat: Seat, out: CkMove[]): void {
  const c = cells[start - 1]!;
  if (!jumpsOn(cells, start, c, seat)) return; // most squares end here, before anything is copied
  const board = [...cells];
  board[start - 1] = EMPTY;
  const path = [start];
  const walk = (s: Sq): void => {
    let further = false;
    // a man that reaches its far row is crowned and stops
    if (path.length === 1 || c === KINGS[seat] || rowOf(s) !== farRow(seat)) {
      for (let d = firstDir(c); d < lastDir(c); d++) {
        if (!canJump(board, s, d, seat)) continue;
        further = true;
        const over = NEAR[s]![d]! - 1;
        const eaten = board[over]!;
        board[over] = EMPTY;
        path.push(FAR[s]![d]!);
        walk(FAR[s]![d]!);
        path.pop();
        board[over] = eaten;
      }
    }
    if (!further) out.push({ path: [...path] });
  };
  walk(start);
}

/** All legal moves of `seat` in this position, whoever is to move. */
function movesFor(s: Pick<CkState, 'cells' | 'rules'>, seat: Seat): CkMove[] {
  const moves: CkMove[] = [];
  for (let from = 1; from <= 32; from++) if (belongsTo(s.cells[from - 1], seat)) jumpsFrom(s.cells, from, seat, moves);
  if (moves.length && s.rules.capture === 'must') return moves;
  for (let from = 1; from <= 32; from++) {
    const c = s.cells[from - 1]!;
    if (!belongsTo(c, seat)) continue;
    for (let d = firstDir(c); d < lastDir(c); d++) {
      const to = NEAR[from]![d];
      if (to && s.cells[to - 1] === EMPTY) moves.push({ path: [from, to] });
    }
  }
  return moves;
}

export const legalMoves = (s: CkState, seat: Seat): CkMove[] => (s.over || s.turn !== seat ? [] : movesFor(s, seat));

/** Pieces a move captures. */
export const capturesOf = (m: CkMove): Sq[] => m.path.slice(1).flatMap((to, i) => captureBetween(m.path[i]!, to) ?? []);
/** Does this move put a crown on a man? */
export const crowns = (cells: string, m: CkMove): boolean => {
  const piece = pieceAt(cells, m.path[0]!);
  return piece !== null && !piece.king && rowOf(m.path[m.path.length - 1]!) === farRow(piece.seat);
};

/**
 * Is this exactly one of `legalMoves`? Walks the path itself instead of listing every move, because the search asks
 * once for every position it looks at.
 */
function isLegal(s: CkState, path: readonly Sq[], seat: Seat): boolean {
  const from = path[0]!;
  const c = s.cells[from - 1];
  if (c === undefined || !belongsTo(c, seat) || path.length < 2) return false;
  const forward = (d: number): boolean => d >= firstDir(c) && d < lastDir(c);
  if (path.length === 2) {
    const d = NEAR[from]!.indexOf(path[1]!);
    if (d >= 0) return forward(d) && s.cells[path[1]! - 1] === EMPTY && (s.rules.capture === 'may' || !hasJump(s.cells, seat));
  }
  const board = [...s.cells];
  board[from - 1] = EMPTY;
  for (let i = 1; i < path.length; i++) {
    const at = path[i - 1]!;
    if (i > 1 && !isKing(c) && rowOf(at) === farRow(seat)) return false;
    const d = FAR[at]!.indexOf(path[i]!);
    if (d < 0 || !forward(d) || !canJump(board, at, d, seat)) return false;
    board[NEAR[at]![d]! - 1] = EMPTY;
  }
  const end = path[path.length - 1]!;
  return (!isKing(c) && rowOf(end) === farRow(seat)) || !jumpsOn(board, end, c, seat);
}

// ---- helpers for the board -----------------------------------------------------------------------------------

/** Squares of the pieces that may move, ascending. */
export const movers = (legal: readonly CkMove[]): Sq[] => [...new Set(legal.map((m) => m.path[0]!))].sort((a, b) => a - b);

const startsWith = (path: readonly Sq[], prefix: readonly Sq[]): boolean => prefix.every((s, i) => path[i] === s);

/** Where a route that began like `prefix` can go next, ascending. */
export const nextLandings = (legal: readonly CkMove[], prefix: readonly Sq[]): Sq[] =>
  [...new Set(legal.flatMap((m) => (m.path.length > prefix.length && startsWith(m.path, prefix) ? [m.path[prefix.length]!] : [])))].sort((a, b) => a - b);

/** Runs a route on through every landing that leaves no choice. `complete`: nothing is left to choose. */
export function extendPath(legal: readonly CkMove[], prefix: readonly Sq[]): { path: Sq[]; complete: boolean } {
  const path = [...prefix];
  for (;;) {
    const next = nextLandings(legal, path);
    if (next.length !== 1) return { path, complete: next.length === 0 };
    path.push(next[0]!);
  }
}

// ---- sentences -----------------------------------------------------------------------------------------------

export const LINES = {
  over: "This one's finished. The board is just for looking.",
  notYet: 'Not your go yet.',
  light: 'Everything happens on the dark squares.',
  fork: "This one isn't done jumping. Pick a ringed square.",
  theirs: "That one isn't yours to move.",
  mustOne: "Captures are a must here. This one can't jump, the ringed one has to.",
  mustSome: "Captures are a must here. This one can't jump, one of the ringed ones has to.",
  boxed: 'That one is boxed in for now.',
  backwards: 'Only crowned pieces go backwards.',
  hasJump: 'It has a jump to make. Land on a ringed square.',
  noRoom: 'No room to land behind that one.',
  tooFar: "One square at a time, unless it's jumping.",
  nowhere: "It can't get there from here.",
  pickFirst: 'Pick a piece first.',
  goesOn: 'It can jump again, so it has to.',
  crownStops: 'A new crown ends the turn.',
  mustJump: 'Captures are a must here. One of yours has to jump.',
} as const;

/**
 * Why tapping `square` does nothing, or null when it would do something. `square` is null for a light one, `from` the
 * selected square; `chaining` says that it is a landing in the middle of a chain.
 */
export function whyNot(s: CkState, seat: Seat, square: Sq | null, from: Sq | null, chaining = from !== null && !belongsTo(s.cells[from - 1], seat)): string | null {
  if (s.over) return LINES.over;
  if (s.turn !== seat) return LINES.notYet;
  if (square === null) return LINES.light;
  if (from !== null && chaining) return LINES.fork;
  const legal = movesFor(s, seat);
  const target = s.cells[square - 1];
  if (from !== null && nextLandings(legal, [from]).includes(square)) return null;
  if (from === null && target !== EMPTY && !belongsTo(target, seat)) return LINES.theirs;
  if (belongsTo(target, seat)) {
    if (legal.some((m) => m.path[0] === square)) return null;
    if (s.rules.capture === 'must' && hasJump(s.cells, seat)) return movers(legal).length === 1 ? LINES.mustOne : LINES.mustSome;
    return LINES.boxed;
  }
  if (from === null) return LINES.pickFirst;
  const rows = rowOf(square) - rowOf(from);
  if (!isKing(s.cells[from - 1]) && rows * (seat === 0 ? 1 : -1) < 0) return LINES.backwards;
  const own = legal.filter((m) => m.path[0] === from);
  if (own.length > 0 && own.every((m) => capturesOf(m).length > 0)) return LINES.hasJump;
  const d = NEAR[from]!.indexOf(square);
  if (d >= 0 && target !== EMPTY) {
    const far = FAR[from]![d];
    if (!far || s.cells[far - 1] !== EMPTY) return LINES.noRoom;
  }
  if (Math.abs(rows) > 1 || Math.abs(fileOf(square) - fileOf(from)) > 1) return LINES.tooFar;
  return LINES.nowhere;
}

const isSquare = (x: unknown): x is Sq => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 32;

function explainIllegal(s: CkState, attempt: unknown, seat: Seat): string | null {
  if (typeof attempt === 'number') return whyNot(s, seat, isSquare(attempt) ? attempt : null, null);
  if (s.over) return LINES.over;
  if (s.turn !== seat) return LINES.notYet;
  const path = (attempt as Partial<CkMove> | null)?.path;
  if (!Array.isArray(path) || path.length < 2) return LINES.nowhere;
  if (!path.every(isSquare)) return LINES.light;
  if (isLegal(s, path, seat)) return null;
  const legal = movesFor(s, seat);
  if (legal.some((m) => m.path.length > path.length && startsWith(m.path, path))) return LINES.goesOn;
  if (legal.some((m) => m.path.length < path.length && startsWith(path, m.path) && capturesOf(m).length > 0 && crowns(s.cells, m))) return LINES.crownStops;
  const [from, to] = path as [Sq, Sq];
  if (!belongsTo(s.cells[from - 1], seat)) return whyNot(s, seat, from, null) ?? LINES.nowhere;
  if (path.length === 2 && NEAR[from]!.includes(to) && isLegal({ ...s, rules: { ...s.rules, capture: 'may' } }, path, seat)) return LINES.mustJump;
  return whyNot(s, seat, to, from) ?? LINES.nowhere;
}

const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

export function describe(e: CkEvent, names: readonly [string, string]): string {
  const who = names[e.seat];
  switch (e.t) {
    case 'step':
      return `${who} slides ${nameOf(e.from)} to ${nameOf(e.to)}.`;
    case 'jump': {
      const stops = e.path.map(nameOf);
      if (e.took.length > 1) return `${who} jumps ${COUNTS[e.took.length] ?? e.took.length} in a row, ${stops.join(' to ')}.`;
      return `${who} jumps from ${stops.join(' to ')} and takes ${e.took[0]?.king ? 'a crowned piece' : 'a piece'}.`;
    }
    case 'crown':
      return `${who}'s piece gets its crown.`;
    case 'end': {
      const other = names[otherSeat(e.seat)];
      switch (e.over.reason) {
        case 'cleared': return `${other} has no pieces left.`;
        case 'blocked': return `${other} has nowhere to move.`;
        case 'repeat': return 'The same position, three times. Level.';
        case 'quiet': return 'Forty quiet moves each. Level.';
      }
    }
  }
}

// ---- the game ------------------------------------------------------------------------------------------------

type Pair = [number, number];
const bumped = (pair: Pair, seat: Seat, by: number): Pair => (seat === 0 ? [pair[0] + by, pair[1]] : [pair[0], pair[1] + by]);
const blank = (rules: CkRules, first: Seat, turn: Seat, cells: string): CkState => ({
  rules, first, turn, cells, ply: 0, made: [0, 0], quiet: 0, trail: [turn + cells], taken: [0, 0], takenKings: [0, 0], crowned: [0, 0], best: [0, 0], low: [0, 0],
  last: null, over: null,
});

/** The middle men of the back row, so the gap is easy to see. */
const GIVEN: readonly [readonly Sq[], readonly Sq[]] = [[2, 3], [31, 30]];
const HEAD_STARTS: Readonly<Record<string, 1 | 2>> = { eleven: 1, ten: 2 };

export function newState(rules: CkRules, firstSeat: Seat, headStart?: HeadStart): CkState {
  const cells = [...'aaaaaaaaaaaa........bbbbbbbbbbbb'];
  const count = headStart && HEAD_STARTS[headStart.optionId];
  if (!headStart || !count) return blank({ ...rules }, firstSeat, firstSeat, cells.join(''));
  const seat = otherSeat(headStart.forSeat);
  for (const s of GIVEN[seat].slice(0, count)) cells[s - 1] = EMPTY;
  return { ...blank({ ...rules }, firstSeat, firstSeat, cells.join('')), given: { seat, count } };
}

function apply(s: CkState, m: CkMove, seat: Seat): { state: CkState; events: CkEvent[] } {
  const path = m?.path;
  if (s.over || s.turn !== seat || !Array.isArray(path) || !path.every(isSquare) || !isLegal(s, path, seat)) {
    throw new IllegalMoveError(explainIllegal(s, m, seat) ?? LINES.nowhere);
  }
  const them = otherSeat(seat);
  const [from] = path as [Sq];
  const to = path[path.length - 1]!;
  const board = [...s.cells];
  const wasMan = board[from - 1] === MEN[seat];
  const crown = wasMan && rowOf(to) === farRow(seat);
  const took = capturesOf(m).map((at) => ({ at, king: board[at - 1] === KINGS[them] }));
  board[from - 1] = EMPTY;
  for (const { at } of took) board[at - 1] = EMPTY;
  board[to - 1] = wasMan && !crown ? MEN[seat] : KINGS[seat];

  const events: CkEvent[] = [took.length ? { t: 'jump', seat, path: [...path], took } : { t: 'step', seat, from, to }];
  if (crown) events.push({ t: 'crown', seat, at: to });

  const cells = board.join('');
  const key = them + cells;
  const calm = !wasMan && took.length === 0;
  const taken = bumped(s.taken, seat, took.length);
  const quiet = calm ? s.quiet + 1 : 0;
  const trail = calm ? [...s.trail, key] : [key];
  const best: Pair = [...s.best];
  best[seat] = Math.max(best[seat], took.length);

  let over: CkState['over'] = null;
  const winner = s.rules.goal === 'win' ? seat : them;
  if (!hasMove(cells, them)) over = { kind: 'win', winner, reason: board.some((c) => belongsTo(c, them)) ? 'blocked' : 'cleared' };
  // the same position needs four plies to come round once, so three times needs eight
  else if (quiet >= 8 && trail.filter((k) => k === key).length >= 3) over = { kind: 'draw', reason: 'repeat' };
  else if (quiet >= QUIET_LIMIT) over = { kind: 'draw', reason: 'quiet' };
  if (over) events.push({ t: 'end', seat, over });

  return {
    state: {
      ...s, turn: over ? seat : them, cells, ply: s.ply + 1, made: bumped(s.made, seat, 1), quiet, trail, taken,
      takenKings: bumped(s.takenKings, seat, took.filter((t) => t.king).length), crowned: bumped(s.crowned, seat, crown ? 1 : 0), best,
      low: [Math.max(s.low[0], taken[1] - taken[0]), Math.max(s.low[1], taken[0] - taken[1])], last: { path: [...path], seat }, over,
    },
    events,
  };
}

const scores = (s: CkState): Pair => (s.rules.goal === 'win' ? [s.taken[0], s.taken[1]] : [s.taken[1], s.taken[0]]);

function outcome(s: CkState): Outcome | null {
  const { over } = s;
  if (!over) return null;
  if (over.kind === 'draw') return { kind: 'draw', reason: over.reason === 'repeat' ? 'same position three times' : 'forty quiet moves each' };
  const sums = scores(s);
  const margin = sums[over.winner] - sums[otherSeat(over.winner)];
  return { kind: 'win', winner: over.winner, reason: over.reason === 'cleared' ? 'every piece taken' : 'nowhere to move', ...(margin > 0 ? { margin } : {}) };
}

/** A reply nobody has to think about. Chains are a treat and last moves are personal: those are never played for anyone. */
function forced(s: CkState, seat: Seat): CkMove | null {
  const legal = legalMoves(s, seat);
  const [only] = legal;
  if (!only || legal.length > 1 || capturesOf(only).length > 1) return null;
  return apply(s, only, seat).state.over ? null : only;
}

/** '11-15' for a step, '16x23x30' for jumps. */
export const encode = (m: CkMove): string => m.path.join(m.path.length === 2 && captureBetween(m.path[0]!, m.path[1]!) === null ? '-' : 'x');
export function decode(text: string): CkMove {
  const parts = text.split(/[-x]/);
  const path = parts.map(Number);
  if (path.length < 2 || !parts.every((p) => /^\d{1,2}$/.test(p)) || !path.every(isSquare)) throw new Error(`Not a move: ${text}`);
  return { path };
}

/** A preset's rules reach the engine only as far as the game declares them in `ruleSpecs`; what is left out is Classic. */
const complete = (rules: Partial<CkRules> | undefined): CkRules => ({ capture: rules?.capture ?? CLASSIC.capture, goal: rules?.goal ?? CLASSIC.goal });

export const game: TableGame<CkState, CkMove, CkEvent, CkRules> = {
  id: 'table-checkers',
  version: 1,
  setup: (rules, _seed, ctx) => newState(complete(rules), ctx.firstSeat, ctx.headStart),
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome,
  scores,
  forced,
  explainIllegal,
  describe,
  encode,
  decode,
};

// ---- tests, demos, feats -------------------------------------------------------------------------------------

/** A hand-set position: squares by piece letter. */
export function position(spec: { a?: Sq[]; A?: Sq[]; b?: Sq[]; B?: Sq[] }, turn: Seat, rules: CkRules = CLASSIC): CkState {
  const cells = Array<string>(32).fill(EMPTY);
  for (const [letter, squares] of Object.entries(spec)) for (const s of squares ?? []) cells[s - 1] = letter;
  return blank(rules, 0, turn, cells.join(''));
}

/** The moments worth naming, most remarkable first. The shell shows three. */
export function featsOf(final: CkState): Feat[] {
  const { over, best } = final;
  if (!over) return [];
  const feats: Feat[] = [];
  const winner = over.kind === 'win' ? over.winner : null;
  const most = Math.max(...best);
  if (most >= 3) {
    const seat: Seat = best[0] === best[1] ? (winner ?? final.first) : best[0] > best[1] ? 0 : 1;
    feats.push({ id: 'chain', line: most === 3 ? 'A triple jump' : `Jumped ${most} in one go`, seat, feed: true });
  }
  if (winner === null || final.rules.goal === 'lose') return feats;
  const behind = final.low[winner];
  if (behind >= 3) feats.push({ id: 'comeback', line: `Came back from ${behind} pieces behind`, seat: winner, feed: true });
  if ([...final.cells].filter((c) => belongsTo(c, winner)).length === 1) feats.push({ id: 'last-one', line: 'One piece left, and it was enough', seat: winner, feed: false });
  if (over.reason === 'blocked') feats.push({ id: 'hemmed-in', line: 'Left nowhere to move', seat: winner, feed: false });
  if (final.crowned[winner] >= 1 && final.takenKings[otherSeat(winner)] === 0) feats.push({ id: 'safe-crowns', line: 'Never lost a crown', seat: winner, feed: false });
  return feats;
}
