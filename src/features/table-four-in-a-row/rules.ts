// The rules of Four in a Row, all of them, and nothing else. Pure: it also runs in the Tide's worker.
//
// Cells are counted up the columns: cell = col × rows + row, with row 0 at the bottom.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Feat, Seat, TableGame } from '@/kits/table-core-kit';
import type { Geometry } from '@/kits/table-board-kit';
import { FEATS, LOG, WHY, fill } from './content';

export type FourRules = {
  /** 'four' = 7 × 6 and a line of four; 'five' = 9 × 6 and a line of five (a later preset). */
  shape: 'four' | 'five';
  /** On your turn you may pull your own disc out of the bottom row instead (a later preset). */
  popOut: boolean;
};
export const CLASSIC: FourRules = { shape: 'four', popOut: false };
/** A Pop Out match nobody has won after this many pops is a draw. */
export const POP_CAP = 20;

export type FourMove = { t: 'drop'; col: number } | { t: 'pop'; col: number };

export type FourOver =
  | { kind: 'win'; winner: Seat; reason: 'line' | 'pop-line' | 'gift'; lines: number[][] }
  | { kind: 'draw'; reason: 'full' | 'stuck' | 'tide' };

export type FourState = {
  cols: 7 | 9;
  rows: 6;
  need: 4 | 5;
  popOut: boolean;
  /** 0 empty, 1 = seat 0, 2 = seat 1. */
  cells: number[];
  /** Seat to move; the move that ends the match leaves it alone. */
  turn: Seat;
  first: Seat;
  ply: number;
  made: [number, number];
  pops: number;
  last: { t: 'drop' | 'pop'; col: number; row: number; seat: Seat } | null;
  over: FourOver | null;
};

export type FourEvent =
  | { t: 'drop'; seat: Seat; col: number; row: number }
  /** `fell`: discs that slid down one cell. */
  | { t: 'pop'; seat: Seat; col: number; fell: number }
  /** `need` is the length that wins, so that the log can say "four" or "five". */
  | { t: 'line'; seat: Seat; lines: number[][]; by: 'drop' | 'pop' | 'gift'; need: 4 | 5 }
  | { t: 'draw'; reason: 'full' | 'stuck' | 'tide'; need: 4 | 5 };

type Rack = Pick<FourState, 'cols' | 'rows' | 'cells'>;

// ---- reading the rack --------------------------------------------------------------------------------------

/** Across, up, rising, falling. */
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

export const cellAt = (s: Pick<FourState, 'rows'>, col: number, row: number): number => col * s.rows + row;
export const colOf = (s: Pick<FourState, 'rows'>, cell: number): number => Math.floor(cell / s.rows);
export const isColumn = (s: Pick<FourState, 'cols'>, col: number): boolean => Number.isInteger(col) && col >= 0 && col < s.cols;

/** Discs in a column, which is also the row the next one lands in. */
export function heightOf(s: Rack, col: number): number {
  let n = 0;
  while (n < s.rows && s.cells[col * s.rows + n]) n++;
  return n;
}
/** The cell a disc dropped here comes to rest in, or null when the column is full. */
export function landingCell(s: Rack, col: number): number | null {
  const row = heightOf(s, col);
  return row < s.rows ? cellAt(s, col, row) : null;
}

/** The longest run through a cell in one direction, counting the cell itself as `disc`, in ascending order. */
function runThrough(s: Rack, col: number, row: number, disc: number, [dc, dr]: readonly [number, number]): number[] {
  const run = [cellAt(s, col, row)];
  for (const way of [-1, 1]) {
    let c = col + dc * way;
    let r = row + dr * way;
    while (c >= 0 && c < s.cols && r >= 0 && r < s.rows && s.cells[c * s.rows + r] === disc) {
      if (way < 0) run.unshift(c * s.rows + r);
      else run.push(c * s.rows + r);
      c += dc * way;
      r += dr * way;
    }
  }
  return run;
}

/** Every winning run on the whole rack for one side, each listed once. */
export function linesOf(s: Rack & Pick<FourState, 'need'>, seat: Seat): number[][] {
  const disc = seat + 1;
  const lines: number[][] = [];
  for (const [dc, dr] of DIRECTIONS) {
    for (let col = 0; col < s.cols; col++) {
      for (let row = 0; row < s.rows; row++) {
        const [pc, pr] = [col - dc, row - dr];
        const starts = !(pc >= 0 && pc < s.cols && pr >= 0 && pr < s.rows && s.cells[pc * s.rows + pr] === disc);
        if (s.cells[col * s.rows + row] !== disc || !starts) continue;
        const run = runThrough(s, col, row, disc, [dc, dr]);
        if (run.length >= s.need) lines.push(run);
      }
    }
  }
  return lines;
}

/** Would `seat` finish a line with this move, if it were their go? */
export function winsNow(s: FourState, m: FourMove, seat: Seat): boolean {
  if (s.over || !isColumn(s, m.col)) return false;
  if (m.t === 'pop') return s.cells[m.col * s.rows] === seat + 1 && linesOf({ ...s, cells: popped(s, m.col).cells }, seat).length > 0;
  const row = heightOf(s, m.col);
  return row < s.rows && DIRECTIONS.some((d) => runThrough(s, m.col, row, seat + 1, d).length >= s.need);
}

const windowCache = new Map<string, readonly (readonly number[])[]>();
/** Every stretch of `need` cells in a line: 69 on the classic rack. Worked out once per shape. */
export function windowsOf({ cols, rows, need }: Pick<FourState, 'cols' | 'rows' | 'need'>): readonly (readonly number[])[] {
  const key = `${cols}.${rows}.${need}`;
  let all = windowCache.get(key);
  if (!all) {
    const found: number[][] = [];
    for (const [dc, dr] of DIRECTIONS) {
      for (let c = 0; c + dc * (need - 1) < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const end = r + dr * (need - 1);
          if (end >= 0 && end < rows) found.push(Array.from({ length: need }, (_, i) => (c + dc * i) * rows + r + dr * i));
        }
      }
    }
    windowCache.set(key, (all = found));
  }
  return all;
}

/** The rack as the board kit draws it: a hundred units to a hole, column 1 on the left, the first row at the bottom. */
export function rackGeometry(cols: number, rows: number): Geometry {
  return {
    kind: 'cells', width: cols * 100, height: rows * 100, rows, cols,
    cells: Array.from({ length: cols * rows }, (_, id) => {
      const col = Math.floor(id / rows);
      const row = id % rows;
      return { id, x: col * 100 + 50, y: (rows - 1 - row) * 100 + 50, r: 42, shape: 'circle' as const, label: `${col + 1}-${row + 1}` };
    }),
    neighbours(id) {
      const col = Math.floor(id / rows);
      const row = id % rows;
      const near: number[] = [];
      for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++) {
        for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) if (c !== col || r !== row) near.push(c * rows + r);
      }
      return near;
    },
  };
}

// ---- moves -------------------------------------------------------------------------------------------------

function popped(s: Rack, col: number): { cells: number[]; fell: number } {
  const cells = [...s.cells];
  const base = col * s.rows;
  const fell = heightOf(s, col) - 1;
  for (let r = 0; r < s.rows; r++) cells[base + r] = r + 1 < s.rows ? s.cells[base + r + 1]! : 0;
  return { cells, fell };
}

/** Why this move is refused, as a sentence, or null when it is fine. */
function problem(s: FourState, m: FourMove, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (seat !== s.turn) return WHY.turn;
  if (!isColumn(s, m.col)) return WHY.noColumn;
  const words = { C: m.col + 1 };
  if (m.t === 'pop') {
    if (!s.popOut) return WHY.popOff;
    const bottom = s.cells[m.col * s.rows];
    if (!bottom) return fill(WHY.popEmpty, words);
    return bottom === seat + 1 ? null : WHY.popTheirs;
  }
  return heightOf(s, m.col) < s.rows ? null : fill(WHY.full, words);
}

function legalMoves(s: FourState, seat: Seat): FourMove[] {
  if (s.over || seat !== s.turn) return [];
  const moves: FourMove[] = [];
  for (let col = 0; col < s.cols; col++) if (!s.cells[col * s.rows + s.rows - 1]) moves.push({ t: 'drop', col });
  if (s.popOut) for (let col = 0; col < s.cols; col++) if (s.cells[col * s.rows] === seat + 1) moves.push({ t: 'pop', col });
  return moves;
}

function win(state: FourState, winner: Seat, reason: 'line' | 'pop-line' | 'gift', lines: number[][], events: FourEvent[]): void {
  state.over = { kind: 'win', winner, reason, lines };
  events.push({ t: 'line', seat: winner, lines, by: reason === 'line' ? 'drop' : reason === 'pop-line' ? 'pop' : 'gift', need: state.need });
}

function draw(state: FourState, reason: 'full' | 'stuck' | 'tide', events: FourEvent[]): void {
  state.over = { kind: 'draw', reason };
  events.push({ t: 'draw', reason, need: state.need });
}

function apply(s: FourState, m: FourMove, seat: Seat): { state: FourState; events: FourEvent[] } {
  const refused = problem(s, m, seat);
  if (refused) throw new IllegalMoveError(refused);
  const { col } = m;
  const made: [number, number] = [s.made[0], s.made[1]];
  made[seat] += 1;
  const next: FourState = { ...s, made, ply: s.ply + 1 };
  const events: FourEvent[] = [];
  const other = otherSeat(seat);

  if (m.t === 'drop') {
    const row = heightOf(s, col);
    next.cells = [...s.cells];
    next.cells[cellAt(s, col, row)] = seat + 1;
    next.last = { t: 'drop', col, row, seat };
    events.push({ t: 'drop', seat, col, row });
    // a drop never finishes a line for the other side, so only the runs through the new disc matter
    const lines = DIRECTIONS.map((d) => runThrough(next, col, row, seat + 1, d)).filter((run) => run.length >= s.need);
    if (lines.length) win(next, seat, 'line', lines, events);
    else if (!s.popOut && next.ply === s.cols * s.rows) draw(next, 'full', events);
  } else {
    const { cells, fell } = popped(s, col);
    next.cells = cells;
    next.pops = s.pops + 1;
    next.last = { t: 'pop', col, row: 0, seat };
    events.push({ t: 'pop', seat, col, fell });
    const mine = linesOf(next, seat);
    const theirs = mine.length ? [] : linesOf(next, other);
    if (mine.length) win(next, seat, 'pop-line', mine, events);
    else if (theirs.length) win(next, other, 'gift', theirs, events);
    else if (next.pops >= POP_CAP) draw(next, 'tide', events);
  }

  if (next.over) return { state: next, events };
  next.turn = other;
  if (s.popOut && legalMoves(next, other).length === 0) {
    next.turn = seat; // nobody has a go any more
    draw(next, 'stuck', events);
  }
  return { state: next, events };
}

const lineWord = (need: number): string => (need === 5 ? 'five' : 'four');

export const game: TableGame<FourState, FourMove, FourEvent, FourRules> = {
  id: 'table-four-in-a-row',
  version: 1,
  setup(rules, _seed, ctx) {
    const five = rules.shape === 'five';
    const cols = five ? 9 : 7;
    const first = ctx.headStart?.optionId === 'first-move' ? ctx.headStart.forSeat : ctx.firstSeat;
    return {
      cols, rows: 6, need: five ? 5 : 4, popOut: rules.popOut === true, cells: new Array<number>(cols * 6).fill(0),
      turn: first, first, ply: 0, made: [0, 0], pops: 0, last: null, over: null,
    };
  },
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome(s) {
    if (!s.over) return null;
    return s.over.kind === 'win' ? { kind: 'win', winner: s.over.winner, reason: s.over.reason } : { kind: 'draw', reason: s.over.reason };
  },
  forced(s, seat) {
    const moves = legalMoves(s, seat);
    return moves.length === 1 ? moves[0]! : null;
  },
  explainIllegal: (s, attempt, seat) => problem(s, attempt as FourMove, seat),
  describe(e, names) {
    if (e.t === 'draw') return fill(LOG.draw[e.reason], { K: lineWord(e.need) });
    const N = names[e.seat];
    if (e.t === 'line') return fill(LOG.line[e.by], { N, K: lineWord(e.need) });
    return fill(LOG[e.t], { N, C: e.col + 1 });
  },
  encode: (m) => `${m.t === 'pop' ? 'p' : ''}${m.col}`,
  decode(t) {
    if (!/^p?[0-8]$/.test(t)) throw new Error(`not a move of this game: "${t}"`);
    return t.startsWith('p') ? { t: 'pop', col: Number(t[1]) } : { t: 'drop', col: Number(t) };
  },
};

/** Notable moments of a finished match, in the order they are told. Pure; a match called off has none. */
export function featsOf(final: FourState): Feat[] {
  const { over } = final;
  if (!over) return [];
  const spots = final.cols * final.rows;
  if (over.kind === 'draw') return over.reason === 'full' ? [{ id: 'full-rack', line: fill(FEATS.fullRack, { n: spots }), feed: true }] : [];
  const seat = over.winner;
  const feats: Feat[] = [];
  if (over.reason === 'line' && final.ply === spots) feats.push({ id: 'last-disc', line: FEATS.lastDisc, seat, feed: true });
  if (over.reason !== 'gift' && final.made[seat] <= 7) {
    feats.push({ id: 'quick-win', line: fill(FEATS.quickWin, { K: lineWord(final.need), n: final.made[seat] }), seat, feed: true });
  }
  if (over.lines.length > 1) feats.push({ id: 'two-lines', line: FEATS.twoLines, seat, feed: false });
  return feats;
}
