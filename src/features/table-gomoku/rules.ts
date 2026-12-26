// The rules of Gomoku, all of them, and nothing else. Pure: it also runs in the Tide's worker.
//
// Two things that are easy to mix up: a *seat* is a person, a *tone* is a colour of stone. Stones alternate dark, light,
// dark … for the whole match; who owns which tone is `dark`, and it may be settled only after the third stone.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Feat, Seat, TableGame } from '@/kits/table-core-kit';
import { FEATS, LOG, WHY, fill, type Tone } from './content';

export type { Tone };
export type Size = 13 | 9;
export type GomokuRules = { size: Size; exact: boolean; swap: boolean };
export const CLASSIC: GomokuRules = { size: 13, exact: false, swap: true };

/** 0 open, 1 dark, 2 light. */
export type Point = 0 | 1 | 2;

export type GomokuState = {
  size: Size;
  /** Only a run of exactly five wins. */
  exact: boolean;
  /** Row by row from the top: index = row × size + col. */
  cells: Point[];
  /** Cells in the order the stones were placed. */
  log: number[];
  opener: Seat;
  /** Who owns dark; null until the choice is made. */
  dark: Seat | null;
  /** Seat to move; the stone that ends the match leaves it alone. */
  turn: Seat;
  over: null | { kind: 'win'; winner: Seat; lines: number[][] } | { kind: 'draw'; full: boolean };
};

export type GomokuMove = { t: 'stone'; cell: number } | { t: 'take'; tone: Tone };

export type GomokuEvent =
  /** `n` counts stones from 1; `at` is the spoken point, 'g7'. */
  | { t: 'stone'; seat: Seat; cell: number; tone: Tone; n: number; at: string }
  | { t: 'take'; seat: Seat; tone: Tone }
  | { t: 'five'; seat: Seat; lines: number[][] }
  | { t: 'draw'; full: boolean };

export type Phase = 'opening' | 'choice' | 'play';
export const OPENING_STONES = 3;

// ---- reading a position ------------------------------------------------------------------------------------

export const phaseOf = (s: GomokuState): Phase => (s.dark !== null ? 'play' : s.log.length < OPENING_STONES ? 'opening' : 'choice');
/** Tone of stone number `k`, counted from 1. */
const pointOf = (k: number): 1 | 2 => (k % 2 ? 1 : 2);
/** Tone of the next stone, as it is written on the board. */
export const toneNext = (s: Pick<GomokuState, 'log'>): 1 | 2 => pointOf(s.log.length + 1);
export const toneName = (p: 1 | 2): Tone => (p === 1 ? 'dark' : 'light');
/** Who a tone belongs to, or null before the choice. Never ask who placed the stone. */
export const ownerOf = (s: GomokuState, tone: 1 | 2): Seat | null => (s.dark === null ? null : tone === 1 ? s.dark : otherSeat(s.dark));
/** 'a13' is the top left corner of the big board, 'g7' its centre. */
export const pointName = (n: number, cell: number): string => `${String.fromCharCode(97 + (cell % n))}${n - Math.floor(cell / n)}`;

// ---- lines -------------------------------------------------------------------------------------------------

/** Across, down, falling, rising, as (row, col). */
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;

/** Every winning run through the stone on `cell`. Walks by row and column, so nothing wraps round an edge. */
export function linesThrough(cells: readonly Point[], n: number, cell: number, exact: boolean): number[][] {
  const tone = cells[cell];
  if (!tone) return [];
  const lines: number[][] = [];
  for (const [dr, dc] of DIRS) {
    let r = Math.floor(cell / n);
    let c = cell % n;
    const same = (row: number, col: number): boolean => row >= 0 && row < n && col >= 0 && col < n && cells[row * n + col] === tone;
    while (same(r - dr, c - dc)) {
      r -= dr;
      c -= dc;
    }
    const run: number[] = [];
    for (; same(r, c); r += dr, c += dc) run.push(r * n + c);
    if (exact ? run.length === 5 : run.length >= 5) lines.push(run);
  }
  return lines;
}

/** Five points in a line, then the points just before and after them, or −1 at an edge. */
export type Window = readonly [number, number, number, number, number, number, number];
const windowCache = new Map<number, readonly Window[]>();
/** Every window of a board: 396 on 13 × 13, 140 on 9 × 9. Worked out once per size. */
export function windows(n: number): readonly Window[] {
  let all = windowCache.get(n);
  if (!all) {
    const found: Window[] = [];
    const id = (r: number, c: number): number => (r >= 0 && r < n && c >= 0 && c < n ? r * n + c : -1);
    for (const [dr, dc] of DIRS) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const spot = (i: number): number => id(r + dr * i, c + dc * i);
          if (spot(4) >= 0) found.push([spot(0), spot(1), spot(2), spot(3), spot(4), spot(-1), spot(5)]);
        }
      }
    }
    windowCache.set(n, (all = found));
  }
  return all;
}

/** Can anybody still make five? Deliberately loose under Exactly five: it never ends a match that could be won. */
export function hasRoom(cells: readonly Point[], n: number): boolean {
  for (const w of windows(n)) {
    let seen = 0; // bit 1 dark, bit 2 light, bit 4 open
    for (let i = 0; i < 5; i++) seen |= cells[w[i]!] || 4;
    if (seen >= 4 && seen < 7) return true; // an open point, and stones of at most one tone
  }
  return false;
}

/** Windows where one more stone of a tone wins: the open point and the four stones that wait for it. */
function* fours(cells: readonly Point[], n: number, exact: boolean): Generator<{ tone: 1 | 2; gap: number; stones: number[] }> {
  for (const w of windows(n)) {
    let dark = 0;
    let light = 0;
    let gap = -1;
    for (let i = 0; i < 5; i++) {
      const p = cells[w[i]!];
      if (p === 1) dark++;
      else if (p === 2) light++;
      else gap = w[i]!;
    }
    if (gap < 0 || dark + light !== 4 || (dark && light)) continue;
    const tone = dark ? 1 : 2;
    // filling it would make six
    if (exact && (cells[w[5]] === tone || cells[w[6]] === tone)) continue;
    yield { tone, gap, stones: w.slice(0, 5).filter((c) => c !== gap) };
  }
}

/** Points where one more stone wins, in ascending order: [for dark, for light]. */
export function finishing(cells: readonly Point[], n: number, exact: boolean): [number[], number[]] {
  const points: [Set<number>, Set<number>] = [new Set(), new Set()];
  for (const { tone, gap } of fours(cells, n, exact)) points[tone - 1]!.add(gap);
  const sorted = (set: Set<number>): number[] => [...set].sort((a, b) => a - b);
  return [sorted(points[0]), sorted(points[1])];
}

/** The stones of every four that the newest stone has just made, or none when it opened no new finishing point. */
export function freshFour(before: readonly Point[], after: readonly Point[], n: number, exact: boolean, tone: 1 | 2): number[] {
  const old = new Set(finishing(before, n, exact)[tone - 1]);
  const stones = new Set<number>();
  for (const f of fours(after, n, exact)) if (f.tone === tone && !old.has(f.gap)) for (const c of f.stones) stones.add(c);
  return [...stones].sort((a, b) => a - b);
}

// ---- moves -------------------------------------------------------------------------------------------------

/** Why this move is refused, as a sentence, or null when it is fine. */
function problem(s: GomokuState, m: GomokuMove, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (seat !== s.turn) return WHY.turn;
  const phase = phaseOf(s);
  if (m.t === 'take') return phase === 'choice' && (m.tone === 'dark' || m.tone === 'light') ? null : WHY.take;
  if (phase === 'choice') return WHY.choose;
  if (!Number.isInteger(m.cell) || m.cell < 0 || m.cell >= s.cells.length) return WHY.off;
  return s.cells[m.cell] ? WHY.taken : null;
}

function legalMoves(s: GomokuState, seat: Seat): GomokuMove[] {
  if (s.over || seat !== s.turn) return [];
  if (phaseOf(s) === 'choice') return [{ t: 'take', tone: 'dark' }, { t: 'take', tone: 'light' }];
  const moves: GomokuMove[] = [];
  for (let cell = 0; cell < s.cells.length; cell++) if (!s.cells[cell]) moves.push({ t: 'stone', cell });
  return moves;
}

function apply(s: GomokuState, m: GomokuMove, seat: Seat): { state: GomokuState; events: GomokuEvent[] } {
  const refused = problem(s, m, seat);
  if (refused) throw new IllegalMoveError(refused);
  if (m.t === 'take') {
    const dark = m.tone === 'dark' ? seat : otherSeat(seat);
    // stone 4 is light, so whoever owns light goes on
    return { state: { ...s, dark, turn: otherSeat(dark) }, events: [{ t: 'take', seat, tone: m.tone }] };
  }

  const tone = toneNext(s);
  const cells = [...s.cells];
  cells[m.cell] = tone;
  const state: GomokuState = { ...s, cells, log: [...s.log, m.cell] };
  const events: GomokuEvent[] = [{ t: 'stone', seat, cell: m.cell, tone: toneName(tone), n: state.log.length, at: pointName(s.size, m.cell) }];
  const lines = linesThrough(cells, s.size, m.cell, s.exact);
  if (lines.length) {
    state.over = { kind: 'win', winner: seat, lines };
    events.push({ t: 'five', seat, lines });
  } else if (!hasRoom(cells, s.size)) {
    const full = state.log.length === cells.length;
    state.over = { kind: 'draw', full };
    events.push({ t: 'draw', full });
  } else if (phaseOf(state) !== 'opening') state.turn = otherSeat(seat); // the opener places all three
  return { state, events };
}

export const game: TableGame<GomokuState, GomokuMove, GomokuEvent, GomokuRules> = {
  id: 'table-gomoku',
  version: 1,
  setup(rules, _seed, ctx) {
    const size: Size = rules.size === 9 ? 9 : 13;
    return {
      size, exact: rules.exact === true, cells: new Array<Point>(size * size).fill(0), log: [], opener: ctx.firstSeat,
      dark: rules.swap === false ? ctx.firstSeat : null, turn: ctx.firstSeat, over: null,
    };
  },
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome(s) {
    if (!s.over) return null;
    return s.over.kind === 'win' ? { kind: 'win', winner: s.over.winner, reason: 'five' } : { kind: 'draw', reason: s.over.full ? 'full' : 'no-room' };
  },
  explainIllegal: (s, attempt, seat) => problem(s, attempt as GomokuMove, seat),
  describe(e, names) {
    if (e.t === 'draw') return e.full ? LOG.full : LOG.noRoom;
    const N = names[e.seat];
    if (e.t === 'stone') return fill(LOG.stone, { N, T: e.tone, P: e.at });
    return e.t === 'take' ? fill(LOG.take, { N, T: e.tone }) : fill(LOG.five, { N });
  },
  encode: (m) => (m.t === 'stone' ? String(m.cell) : m.tone === 'dark' ? 'd' : 'l'),
  decode(t) {
    if (t === 'd' || t === 'l') return { t: 'take', tone: t === 'd' ? 'dark' : 'light' };
    if (!/^(0|[1-9]\d{0,2})$/.test(t)) throw new Error(`not a move of this game: "${t}"`);
    return { t: 'stone', cell: Number(t) };
  },
};

// ---- after the match ---------------------------------------------------------------------------------------

/** The board after the first `count` stones. */
export function cellsAfter(s: Pick<GomokuState, 'size' | 'log'>, count: number): Point[] {
  const cells = new Array<Point>(s.size * s.size).fill(0);
  for (let i = 0; i < count; i++) cells[s.log[i]!] = pointOf(i + 1);
  return cells;
}

/** How many stones gave their tone a finishing point it did not have before, the winning one aside: [dark, light]. */
export function foursMade(s: GomokuState): [number, number] {
  const made: [number, number] = [0, 0];
  const cells = cellsAfter(s, 0);
  let open = finishing(cells, s.size, s.exact);
  s.log.slice(0, s.over?.kind === 'win' ? -1 : undefined).forEach((cell, i) => {
    const side = i % 2;
    cells[cell] = pointOf(i + 1);
    const now = finishing(cells, s.size, s.exact);
    if (now[side]!.some((p) => !open[side]!.includes(p))) made[side]! += 1;
    open = now;
  });
  return made;
}

/** Notable moments of a finished match, in the order they are told. Pure; a match called off has none. */
export function featsOf(final: GomokuState): Feat[] {
  const { over, log } = final;
  if (!over) return [];
  const feats: Feat[] = [];
  const seat = over.kind === 'win' ? over.winner : undefined;
  if (over.kind === 'win') {
    const longest = Math.max(...over.lines.map((l) => l.length));
    if (over.lines.length > 1) feats.push({ id: 'two-lines', line: FEATS.twoLines, seat, feed: true });
    if (longest > 5) feats.push({ id: 'and-one-more', line: FEATS.oneMore(longest), seat, feed: true });
  } else feats.push({ id: 'no-room', line: FEATS.noRoom, feed: true });
  if (log.length >= 60) feats.push({ id: 'long-game', line: fill(FEATS.long, { n: log.length }), feed: true });
  if (over.kind === 'win') {
    const winning = pointOf(log.length);
    if (finishing(cellsAfter(final, log.length - 2), final.size, final.exact)[winning - 1]!.length >= 2) {
      feats.push({ id: 'double-threat', line: FEATS.double, seat, feed: false });
    }
  }
  return feats;
}
