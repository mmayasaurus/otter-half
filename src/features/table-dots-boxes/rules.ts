// Dots and Boxes, the whole rulebook (spec section 4). Pure: no React, no board kit, no clock. The Tide's worker,
// the View and the tests all use this file and nothing repeats what it knows.
import { IllegalMoveError, nextInts, otherSeat } from '@/kits/table-core-kit';
import type { Applied, Feat, Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { FEAT_LINES, WHY, describeEnd, describeLine, describeScoop } from './content';

export type Size = 3 | 5 | 6;
export interface DotsRules { size: Size; border: boolean }
export const CLASSIC: DotsRules = { size: 5, border: false };

/** 'h:r:c' is the line above pool (r, c), 'v:r:c' the line left of it. */
export type LineId = string;
export type DotsMove = { t: 'line'; line: LineId } | { t: 'scoop' };

export interface DotsState {
  n: Size;
  /** By line index: 0 open, 1 seat 0, 2 seat 1, 3 drawn at setup. */
  lines: number[];
  /** By pool index: 0 open, 1 seat 0, 2 seat 1. */
  pools: number[];
  /** By pool index: who lives there, 0 (nobody) to 12. Decoration only. */
  life: number[];
  /** Unchanged by the commit that ends the match. */
  turn: Seat;
  first: Seat;
  /** Lines drawn by players, in total and by seat. */
  drawn: number;
  made: [number, number];
  /** Pools by seat. */
  score: [number, number];
  /** Pools claimed so far in the current turn, and each seat's best turn. */
  run: number;
  bestRun: [number, number];
  /** Lines that closed two pools at once. */
  doubles: [number, number];
  /** Turns ended while a free pool was still on the board. */
  gifts: [number, number];
  /** The newest commit. */
  last: { seat: Seat; lines: LineId[]; pools: number[] } | null;
  over: boolean;
}

export type DotsEvent = TableEvent & (
  /** `n` lets the move log name the outer edges; `final` marks the line that ends the match. */
  | { t: 'line'; seat: Seat; line: LineId; pools: number[]; n: Size; final?: true }
  /** pools[i] were closed by lines[i]. */
  | { t: 'scoop'; seat: Seat; lines: LineId[]; pools: number[][] }
  | { t: 'end'; score: [number, number] });

export const SIZES: readonly Size[] = [3, 5, 6];

// ---- the grid ------------------------------------------------------------------------------------------------

export interface Topology {
  /** Every line, the horizontal ones first, row by row. */
  ids: readonly LineId[];
  index: ReadonlyMap<LineId, number>;
  /** By line index: the one or two pools beside it. */
  poolsOf: readonly (readonly number[])[];
  /** By pool index: top, right, bottom, left. */
  sidesOf: readonly (readonly [number, number, number, number])[];
}

const grids = new Map<number, Topology>();

export function topology(n: number): Topology {
  const known = grids.get(n);
  if (known) return known;
  if (!SIZES.includes(n as Size)) throw new RangeError(`Dots and Boxes has no board of ${n} by ${n}`);
  const h = (r: number, c: number): number => r * n + c;
  const v = (r: number, c: number): number => n * (n + 1) + r * (n + 1) + c;
  const ids: LineId[] = [];
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) ids[h(r, c)] = `h:${r}:${c}`;
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) ids[v(r, c)] = `v:${r}:${c}`;
  const poolsOf: number[][] = ids.map(() => []);
  const sidesOf: [number, number, number, number][] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const sides: [number, number, number, number] = [h(r, c), v(r, c + 1), h(r + 1, c), v(r, c)];
      sidesOf.push(sides);
      for (const line of sides) poolsOf[line]!.push(r * n + c);
    }
  }
  const made: Topology = { ids, index: new Map(ids.map((id, i) => [id, i])), poolsOf, sidesOf };
  grids.set(n, made);
  return made;
}

type Drawn = Pick<DotsState, 'n' | 'lines'>;

/** How many sides of a pool are still open. */
export function openSides(s: Drawn, pool: number): number {
  let open = 0;
  for (const line of topology(s.n).sidesOf[pool]!) if (s.lines[line] === 0) open += 1;
  return open;
}

/** Pools that drawing this open line would close. */
export function closes(s: Drawn, line: number): number[] {
  return topology(s.n).poolsOf[line]!.filter((p) => openSides(s, p) === 1);
}

export function openLines(s: Drawn): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.lines.length; i++) if (s.lines[i] === 0) out.push(i);
  return out;
}

/** Leaves no pool with exactly one open side beside it. */
export function isSafe(s: Drawn, line: number): boolean {
  return topology(s.n).poolsOf[line]!.every((p) => openSides(s, p) > 2);
}

export const hasFreePool = (s: Drawn): boolean => topology(s.n).sidesOf.some((_, p) => openSides(s, p) === 1);

const touching = (n: number, a: number, b: number): boolean =>
  topology(n).sidesOf[a]!.some((line) => topology(n).sidesOf[b]!.includes(line));

/**
 * Every line a Scoop would draw, in the order it is shown: along the corridor where it can. Fewer than two lines
 * means that there is nothing to scoop. The order never changes which pools are claimed.
 */
export function scoopPlan(s: Drawn): { lines: number[]; pools: number[][] } {
  const lines = [...s.lines];
  const copy: Drawn = { n: s.n, lines };
  const plan: { lines: number[]; pools: number[][] } = { lines: [], pools: [] };
  let before: number[] = [];
  for (;;) {
    const ready = openLines(copy).map((line) => ({ line, pools: closes(copy, line) })).filter((x) => x.pools.length > 0);
    if (!ready.length) return plan;
    const next = ready.find((x) => x.pools.some((p) => before.some((q) => touching(s.n, p, q)))) ?? ready[0]!;
    lines[next.line] = 1;
    plan.lines.push(next.line);
    plan.pools.push(next.pools);
    before = next.pools;
  }
}

// ---- residents -----------------------------------------------------------------------------------------------

/** 58 % nobody, 5 % for each of eight common creatures, 0.5 % for each of four rare ones. */
export function resident(roll: number): number {
  if (roll < 116) return 0;
  return roll < 196 ? 1 + Math.floor((roll - 116) / 10) : 9 + (roll - 196);
}
export const isRare = (who: number): boolean => who >= 9;

// ---- moves ---------------------------------------------------------------------------------------------------

const pair = (a: readonly [number, number]): [number, number] => [a[0], a[1]];
const copyOf = (s: DotsState): DotsState => ({
  ...s, lines: [...s.lines], pools: [...s.pools], made: pair(s.made), score: pair(s.score), bestRun: pair(s.bestRun), doubles: pair(s.doubles), gifts: pair(s.gifts),
});

/** Draws one line on `s` itself and counts everything except the end of the turn. */
function draw(s: DotsState, line: number, seat: Seat): number[] {
  const claimed = closes(s, line);
  s.lines[line] = seat + 1;
  s.drawn += 1;
  s.made[seat] += 1;
  for (const p of claimed) s.pools[p] = seat + 1;
  if (claimed.length > 0) {
    s.score[seat] += claimed.length;
    s.run += claimed.length;
    s.bestRun[seat] = Math.max(s.bestRun[seat], s.run);
  }
  if (claimed.length === 2) s.doubles[seat] += 1;
  return claimed;
}

/** The friendly sentence for a move the rules refuse; null when it is fine. */
export function whyNot(s: DotsState, m: unknown, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.turn;
  const move = (typeof m === 'object' && m !== null ? m : {}) as { t?: unknown; line?: unknown };
  if (move.t === 'scoop') return scoopPlan(s).lines.length < 2 ? WHY.scoop : null;
  const line = move.t === 'line' && typeof move.line === 'string' ? topology(s.n).index.get(move.line) : undefined;
  if (line === undefined) return WHY.unknown;
  return s.lines[line] === 0 ? null : WHY.drawn;
}

function apply(before: DotsState, m: DotsMove, seat: Seat): Applied<DotsState, DotsEvent> {
  const no = whyNot(before, m, seat);
  if (no !== null) throw new IllegalMoveError(no);
  const { ids, index } = topology(before.n);
  const s = copyOf(before);
  const events: DotsEvent[] = [];
  if (m.t === 'scoop') {
    const plan = scoopPlan(before).lines;
    const pools = plan.map((line) => draw(s, line, seat));
    const lines = plan.map((i) => ids[i]!);
    s.last = { seat, lines, pools: pools.flat() };
    events.push({ t: 'scoop', seat, lines, pools });
  } else {
    const hadFree = hasFreePool(before);
    const pools = draw(s, index.get(m.line)!, seat);
    s.last = { seat, lines: [m.line], pools };
    if (pools.length === 0) {
      if (hadFree) s.gifts[seat] += 1;
      s.turn = otherSeat(seat);
      s.run = 0;
    }
    events.push({ t: 'line', seat, line: m.line, pools: [...pools], n: s.n });
  }
  if (!s.lines.includes(0)) {
    s.over = true;
    if (events[0]!.t === 'line') events[0] = { ...events[0]!, final: true } as DotsEvent;
    events.push({ t: 'end', score: pair(s.score) });
  }
  return { state: s, events };
}

function legalMoves(s: DotsState, seat: Seat): DotsMove[] {
  if (s.over || s.turn !== seat) return [];
  const { ids } = topology(s.n);
  const moves: DotsMove[] = openLines(s).map((i) => ({ t: 'line', line: ids[i]! }));
  if (scoopPlan(s).lines.length >= 2) moves.push({ t: 'scoop' });
  return moves;
}

function outcome(s: DotsState): Outcome | null {
  if (!s.over) return null;
  const [a, b] = s.score;
  if (a === b) return { kind: 'draw', reason: 'level' };
  return { kind: 'win', winner: a > b ? 0 : 1, reason: 'pools', margin: Math.abs(a - b) };
}

export const game: TableGame<DotsState, DotsMove, DotsEvent, DotsRules> = {
  id: 'table-dots-boxes',
  version: 1,
  setup(rules: DotsRules, seed: SeedCursor, ctx) {
    const n = rules.size;
    const { ids, poolsOf } = topology(n);
    const [rolls] = nextInts(seed, n * n, 200);
    return {
      n,
      lines: ids.map((_, i) => (rules.border && poolsOf[i]!.length === 1 ? 3 : 0)),
      pools: Array.from({ length: n * n }, () => 0),
      life: rolls.map(resident),
      turn: ctx.firstSeat, first: ctx.firstSeat,
      drawn: 0, made: [0, 0], score: [0, 0], run: 0, bestRun: [0, 0], doubles: [0, 0], gifts: [0, 0],
      last: null, over: false,
    };
  },
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome,
  scores: (s) => pair(s.score),
  forced(s, seat) {
    if (s.over || s.turn !== seat) return null;
    const open = openLines(s);
    return open.length === 1 ? { t: 'line', line: topology(s.n).ids[open[0]!]! } : null;
  },
  explainIllegal: whyNot,
  describe(e, names) {
    if (e.t === 'end') return describeEnd(e.score, names);
    if (e.t === 'scoop') return describeScoop(names[e.seat], e.pools.flat().length);
    return describeLine(names[e.seat], e.n, e.line, e.pools.length, e.final === true);
  },
  encode: (m) => (m.t === 'scoop' ? 's' : m.line),
  decode(text) {
    if (text === 's') return { t: 'scoop' };
    if (/^[hv]:\d:\d$/.test(text)) return { t: 'line', line: text };
    throw new Error(`Not a move in Dots and Boxes: "${text}"`);
  },
};

// ---- what the board shows ------------------------------------------------------------------------------------

export interface Shown {
  edges: Record<LineId, Seat | 'neutral'>;
  boxes: (Seat | null)[];
  last: LineId[];
}

export function shownOf(s: DotsState): Shown {
  const edges: Shown['edges'] = {};
  topology(s.n).ids.forEach((id, i) => {
    const owner = s.lines[i]!;
    if (owner > 0) edges[id] = owner === 3 ? 'neutral' : ((owner - 1) as Seat);
  });
  return { edges, boxes: s.pools.map((p) => (p === 0 ? null : ((p - 1) as Seat))), last: s.last ? [...s.last.lines] : [] };
}

function add(shown: Shown, seat: Seat, line: LineId, pools: readonly number[], last: LineId[]): Shown {
  if (shown.edges[line] !== undefined) return { ...shown, last }; // drawn already, by an optimistic move
  return { edges: { ...shown.edges, [line]: seat }, boxes: shown.boxes.map((b, p) => (b === null && pools.includes(p) ? seat : b)), last };
}

/** Only line `i` of a Scoop. The marks grow with it. */
export function scoopStep(shown: Shown, e: Extract<DotsEvent, { t: 'scoop' }>, i: number): Shown {
  return add(shown, e.seat, e.lines[i]!, e.pools[i]!, e.lines.slice(0, i + 1));
}

export function applyEvent(shown: Shown, e: DotsEvent): Shown {
  if (e.t === 'line') return add(shown, e.seat, e.line, e.pools, [e.line]);
  if (e.t === 'scoop') return e.lines.reduce((now, _, i) => scoopStep(now, e, i), shown);
  return shown;
}

// ---- moments worth a badge -----------------------------------------------------------------------------------

const LONG_RUN: Record<Size, number> = { 3: 6, 5: 12, 6: 14 };

/** Best feed line first. Nothing for a match that was called before the last line. */
export function featsOf(s: DotsState): Feat[] {
  if (!s.over) return [];
  const feats: Feat[] = [];
  const [a, b] = s.score;
  const winner: Seat | null = a === b ? null : a > b ? 0 : 1;
  if (winner !== null && Math.abs(a - b) === 1) feats.push({ id: 'by-one', line: FEAT_LINES.byOne, seat: winner, feed: true });
  const [x, y] = s.bestRun;
  const runner: Seat = x === y ? (winner ?? s.first) : x > y ? 0 : 1;
  if (s.bestRun[runner] >= LONG_RUN[s.n]) feats.push({ id: 'long-run', line: FEAT_LINES.longRun(s.bestRun[runner]), seat: runner, feed: true });
  if (winner !== null && s.gifts[winner] >= 1) feats.push({ id: 'left-two', line: FEAT_LINES.leftTwo, seat: winner, feed: false });
  return feats;
}
