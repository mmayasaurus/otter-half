// Sea Battle as a pure engine (spec section 4): hidden moorings, volleys of up to three pebbles, and the Last Reply.
import { HIDDEN, IllegalMoveError, fork, nextInt, otherSeat, shuffled } from '@/kits/table-core-kit';
import type { Feat, Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { BOAT_NAMES, FEATS, LOG, WHY } from './content';
import { FLEET, SIZE, cellsOf, fleetCode, fleetProblem, randomFleet } from './fleet';
import type { Fleet } from './fleet';

export type { Fleet, Mooring } from './fleet';

export interface SeaRules {
  lastReply: boolean;
}
export const CLASSIC: SeaRules = { lastReply: true };
export const PEBBLES = 3;
const LIGHT_PEBBLES = 2;
/** The Last Reply is always this many, also with a Head Start. */
const REPLY_PEBBLES = 3;
const HEAD_STARTS: Record<string, number> = { 'light-4': 4, 'light-6': 6 };
const DECKS = FLEET.reduce<number>((a, b) => a + b, 0);

/** `at`, `dir` and `name` are HIDDEN (−1) before anchoring and in a view that may not show them. */
export interface Boat {
  len: number;
  at: number;
  dir: number;
  sunk: boolean;
  name: number;
}
/** Open, splash, hit, cleared (only used by a later twist). */
export type CellMark = 0 | 1 | 2 | 3;
/** `marks` are the pebbles thrown AT this side. */
export interface Side {
  placed: boolean;
  boats: Boat[];
  marks: CellMark[];
}

export interface SeaState {
  cur: SeedCursor;
  rules: SeaRules;
  size: number;
  first: Seat;
  /** Meaningful once both fleets are anchored. */
  turn: Seat;
  /** By owner. */
  sides: [Side, Side];
  /** Two-pebble volleys left (Head Start). */
  light: [number, number];
  /** Pebbles in the Last Reply, once offered. */
  reply: number | null;
  /** By thrower; `best` is the most hits in one volley. */
  volleys: [number, number];
  best: [number, number];
  over: Outcome | null;
}
export type SeaMove = { t: 'place'; fleet: Fleet } | { t: 'fire'; cells: number[] };

/** `seat` is the thrower or the one anchoring; in `reply` who may reply; in `over` the winner, or the replier of a double. */
export type SeaEvent = TableEvent & (
  | { t: 'placed'; seat: Seat }
  | { t: 'volley'; seat: Seat; cells: number[] }
  | { t: 'shot'; seat: Seat; cell: number; hit: boolean }
  | { t: 'sunk'; seat: Seat; boat: number; len: number; at: number; dir: 0 | 1; name: number }
  | { t: 'reply'; seat: Seat; pebbles: number }
  | { t: 'over'; seat: Seat; how: 'fleet' | 'held' | 'double' }
);

// ---- small questions -----------------------------------------------------------------------------------------

/** Row 0 is at the top: cell 0 is 'a8', cell 63 is 'h1'. */
export const cellName = (cell: number, size: number = SIZE): string => `${String.fromCharCode(97 + (cell % size))}${size - Math.floor(cell / size)}`;

export const openCells = (side: Side): number[] => side.marks.flatMap((m, c) => (m === 0 ? [c] : []));

/** How many pebbles this seat throws in its next volley. */
export function pebbles(s: SeaState, seat: Seat): number {
  const base = s.light[seat] > 0 ? LIGHT_PEBBLES : PEBBLES;
  return Math.min(s.reply ?? base, openCells(s.sides[otherSeat(seat)]).length);
}

const countMarks = (side: Side, mark: CellMark): number => side.marks.filter((m) => m === mark).length;
export const hitsOn = (side: Side): number => countMarks(side, 2);
const sunkOn = (side: Side): number => side.boats.filter((b) => b.sunk).length;
export const boatCells = (b: Boat, size: number): number[] => (b.at === HIDDEN ? [] : cellsOf(b.at, b.dir, b.len, size));

/** Hits that belong to no found boat. Nobody but the owner knows whose they are. */
export function looseHits(side: Side, size: number): number[] {
  const found = new Set(side.boats.filter((b) => b.sunk).flatMap((b) => boatCells(b, size)));
  return side.marks.flatMap((m, c) => (m === 2 && !found.has(c) ? [c] : []));
}

function toMove(s: SeaState): Seat | 'both' | null {
  if (s.over) return null;
  const [a, b] = [s.sides[0].placed, s.sides[1].placed];
  if (!a && !b) return 'both';
  if (!a) return 0;
  if (!b) return 1;
  return s.turn;
}

/** Volleys spread over the open cells. Together they reach every one of them; they are a sample, not the full list. */
export function sampleVolleys(open: readonly number[], n: number): number[][] {
  const L = open.length;
  if (n < 1 || L < n) return [];
  if (L === n) return [open.slice()];
  const seen = new Set<string>();
  const out: number[][] = [];
  for (let i = 0; i < L; i++) {
    const cells = Array.from({ length: n }, (_, k) => open[(i + Math.floor((k * L) / n)) % L]!).sort((a, b) => a - b);
    const key = cells.join();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cells);
  }
  return out;
}

// ---- may I? --------------------------------------------------------------------------------------------------

/** Why this move is refused, or null. `apply` and `explainIllegal` both ask here. */
function problem(s: SeaState, attempt: unknown, seat: Seat): string | null {
  const m = attempt as { t?: unknown; fleet?: unknown; cells?: unknown } | null | undefined;
  if (s.over) return WHY.over;
  if (m?.t === 'place') return s.sides[seat].placed ? WHY.alreadyAnchored : fleetProblem(m.fleet, FLEET, s.size);
  if (m?.t !== 'fire' || !Array.isArray(m.cells)) return WHY.unreadable;
  if (!s.sides[0].placed || !s.sides[1].placed) return WHY.notAnchored;
  if (s.turn !== seat) return WHY.notYourGo;
  const cells = m.cells as unknown[];
  const n = pebbles(s, seat);
  if (cells.length !== n) return WHY.useAll(n);
  const { marks } = s.sides[otherSeat(seat)];
  if (new Set(cells).size !== n || cells.some((c) => !Number.isInteger(c) || (c as number) < 0 || (c as number) >= marks.length)) return WHY.water;
  return cells.some((c) => marks[c as number] !== 0) ? WHY.looked : null;
}

// ---- changing the state --------------------------------------------------------------------------------------

function withSide(s: SeaState, seat: Seat, side: Side): [Side, Side] {
  return seat === 0 ? [side, s.sides[1]] : [s.sides[0], side];
}
const bySeat = (pair: readonly [number, number], seat: Seat, value: number): [number, number] =>
  seat === 0 ? [value, pair[1]] : [pair[0], value];

function anchor(s: SeaState, fleet: Fleet, seat: Seat): { state: SeaState; events: SeaEvent[] } {
  const side = s.sides[seat];
  const boats = side.boats.map((b, i) => ({ ...b, at: fleet[i]!.at, dir: fleet[i]!.dir }));
  return { state: { ...s, sides: withSide(s, seat, { ...side, placed: true, boats }) }, events: [{ t: 'placed', seat }] };
}

function fire(s: SeaState, chosen: readonly number[], q: Seat): { state: SeaState; events: SeaEvent[] } {
  const t = otherSeat(q);
  const cells = [...chosen].sort((a, b) => a - b);
  const events: SeaEvent[] = [{ t: 'volley', seat: q, cells }];
  const marks = s.sides[t].marks.slice();
  const boats = s.sides[t].boats.map((b) => ({ ...b }));
  let hits = 0;
  for (const cell of cells) {
    const i = boats.findIndex((b) => boatCells(b, s.size).includes(cell));
    marks[cell] = i >= 0 ? 2 : 1;
    events.push({ t: 'shot', seat: q, cell, hit: i >= 0 });
    if (i < 0) continue;
    hits += 1;
    const boat = boats[i]!;
    if (boatCells(boat, s.size).every((c) => marks[c] === 2)) {
      boat.sunk = true;
      events.push({ t: 'sunk', seat: q, boat: i, len: boat.len, at: boat.at, dir: boat.dir === 1 ? 1 : 0, name: boat.name });
    }
  }
  const next: SeaState = {
    ...s,
    sides: withSide(s, t, { ...s.sides[t], boats, marks }),
    light: s.reply === null && s.light[q] > 0 ? bySeat(s.light, q, s.light[q] - 1) : s.light,
    volleys: bySeat(s.volleys, q, s.volleys[q] + 1),
    best: bySeat(s.best, q, Math.max(s.best[q], hits)),
    turn: t,
  };
  const end = (over: Outcome, how: 'fleet' | 'held' | 'double', seat: Seat): { state: SeaState; events: SeaEvent[] } => ({
    state: { ...next, over }, events: [...events, { t: 'over', seat, how }],
  });

  if (boats.every((b) => b.sunk)) {
    if (s.reply !== null) return end({ kind: 'draw', reason: 'double' }, 'double', q);
    if (q === s.first && s.rules.lastReply && DECKS - hitsOn(s.sides[q]) <= REPLY_PEBBLES) {
      return { state: { ...next, reply: REPLY_PEBBLES }, events: [...events, { t: 'reply', seat: t, pebbles: REPLY_PEBBLES }] };
    }
    return end({ kind: 'win', winner: q, reason: 'fleet' }, 'fleet', q);
  }
  if (s.reply !== null) return end({ kind: 'win', winner: s.first, reason: 'held' }, 'held', s.first);
  return { state: next, events };
}

// ---- views and playback --------------------------------------------------------------------------------------

const maskBoat = (b: Boat): Boat => (b.sunk ? b : { ...b, at: HIDDEN, dir: HIDDEN, name: HIDDEN });

/** The position with the other side's boats that are still afloat hidden, also after the end. */
export function masked(s: SeaState, viewer: Seat | 'spectator'): SeaState {
  const see = (side: Side, owner: Seat): Side => (viewer === owner ? side : { ...side, boats: side.boats.map(maskBoat) });
  return { ...s, sides: [see(s.sides[0], 0), see(s.sides[1], 1)] };
}

/** One event later. `hits` counts the hits earlier in the same volley, for the best-volley record. */
export function applyEvent(s: SeaState, e: SeaEvent, hits = 0): SeaState {
  const other = otherSeat(e.seat);
  switch (e.t) {
    case 'placed':
      return { ...s, sides: withSide(s, e.seat, { ...s.sides[e.seat], placed: true }) };
    case 'volley':
      return {
        ...s, turn: other, volleys: bySeat(s.volleys, e.seat, s.volleys[e.seat] + 1),
        light: s.reply === null && s.light[e.seat] > 0 ? bySeat(s.light, e.seat, s.light[e.seat] - 1) : s.light,
      };
    case 'shot': {
      const side = s.sides[other];
      const marks = side.marks.map((m, c): CellMark => (c === e.cell ? (e.hit ? 2 : 1) : m));
      return {
        ...s, sides: withSide(s, other, { ...side, marks }),
        best: bySeat(s.best, e.seat, Math.max(s.best[e.seat], hits + (e.hit ? 1 : 0))),
      };
    }
    case 'sunk': {
      const side = s.sides[other];
      const found: Boat = { len: e.len, at: e.at, dir: e.dir, sunk: true, name: e.name };
      return { ...s, sides: withSide(s, other, { ...side, boats: side.boats.map((b, i) => (i === e.boat ? found : b)) }) };
    }
    case 'reply':
      return { ...s, reply: e.pebbles };
    case 'over':
      return { ...s, over: e.how === 'double' ? { kind: 'draw', reason: 'double' } : { kind: 'win', winner: e.seat, reason: e.how } };
  }
}

/** The position after each event of one commit. */
export function playback(view: SeaState, events: readonly SeaEvent[]): SeaState[] {
  let at = view;
  let hits = 0;
  return events.map((e) => {
    at = applyEvent(at, e, hits);
    if (e.t === 'shot' && e.hit) hits += 1;
    return at;
  });
}

// ---- codes ---------------------------------------------------------------------------------------------------

const two = (n: number): string => n.toString(36).padStart(2, '0');
const PLACE_CODE = /^p([0-9a-z]{2}){5}$/;
const FIRE_CODE = /^f([0-9a-z]{2}){1,3}$/;

export function encode(m: SeaMove): string {
  return m.t === 'place' ? `p${fleetCode(m.fleet)}` : `f${[...m.cells].sort((a, b) => a - b).map(two).join('')}`;
}

export function decode(text: string): SeaMove {
  if (typeof text !== 'string' || !(PLACE_CODE.test(text) || FIRE_CODE.test(text))) throw new Error(`Not a Sea Battle move: ${String(text)}`);
  const numbers = (text.slice(1).match(/../g) ?? []).map((x) => parseInt(x, 36));
  return text.startsWith('p')
    ? { t: 'place', fleet: numbers.map((v) => ({ at: v >> 1, dir: v % 2 === 1 ? 1 : 0 })) }
    : { t: 'fire', cells: numbers };
}

// ---- the game ------------------------------------------------------------------------------------------------

function drawFrom(cur: SeedCursor): (max: number) => number {
  let at = cur;
  return (max) => {
    const [value, next] = nextInt(at, max);
    at = next;
    return value;
  };
}
const SAMPLE_FLEETS = 4;

export const game: TableGame<SeaState, SeaMove, SeaEvent, SeaRules> = {
  id: 'table-sea-battle',
  version: 1,
  setup(rules, seed, ctx) {
    const [names] = shuffled(fork(seed, 'names'), BOAT_NAMES.map((_, i) => i));
    const side = (seat: Seat): Side => ({
      placed: false,
      boats: FLEET.map((len, i) => ({ len, at: HIDDEN, dir: HIDDEN, sunk: false, name: names[seat * FLEET.length + i]! })),
      marks: Array.from({ length: SIZE * SIZE }, (): CellMark => 0),
    });
    const lift = ctx.headStart;
    const light: [number, number] = [0, 0];
    if (lift) light[otherSeat(lift.forSeat)] = HEAD_STARTS[lift.optionId] ?? 0;
    return {
      cur: { seed: seed.seed, n: seed.n }, rules: { lastReply: rules?.lastReply ?? CLASSIC.lastReply }, size: SIZE,
      first: ctx.firstSeat, turn: ctx.firstSeat, sides: [side(0), side(1)], light, reply: null, volleys: [0, 0], best: [0, 0], over: null,
    };
  },
  toMove,
  legalMoves(s, seat) {
    const now = toMove(s);
    if (now !== seat && !(now === 'both' && !s.sides[seat].placed)) return [];
    if (!s.sides[seat].placed) {
      return Array.from({ length: SAMPLE_FLEETS }, (_, i) => ({ t: 'place', fleet: randomFleet(drawFrom(fork(s.cur, `fleet-${seat}-${i}`)), FLEET, s.size) }));
    }
    return sampleVolleys(openCells(s.sides[otherSeat(seat)]), pebbles(s, seat)).map((cells) => ({ t: 'fire', cells }));
  },
  apply(s, m, seat) {
    const why = problem(s, m, seat);
    if (why) throw new IllegalMoveError(why);
    return m.t === 'place' ? anchor(s, m.fleet, seat) : fire(s, m.cells, seat);
  },
  outcome: (s) => s.over,
  scores: (s) => [sunkOn(s.sides[1]), sunkOn(s.sides[0])],
  viewFor: (s, viewer) => (s.over ? s : masked(s, viewer)),
  reveals: (_s, m) => m.t === 'fire',
  explainIllegal: problem,
  describe(e, names) {
    const a = names[e.seat];
    switch (e.t) {
      case 'placed': return LOG.placed(a);
      case 'volley': return LOG.volley(a, e.cells.map((c) => cellName(c)));
      case 'shot': return e.hit ? LOG.hit(cellName(e.cell)) : LOG.miss(cellName(e.cell));
      case 'sunk': return LOG.sunk(a, e.name, e.len);
      case 'reply': return LOG.reply(a);
      case 'over': return e.how === 'double' ? LOG.double : e.how === 'held' ? LOG.held(a) : LOG.fleet(a);
    }
  },
  encode,
  decode,
};

/** Notable moments of a finished match, best first, at most three. A match that was called off has none. */
export function featsOf(final: SeaState): Feat[] {
  const { over } = final;
  if (!over) return [];
  const out: Feat[] = [];
  if (over.kind === 'draw') out.push({ id: 'double-find', line: FEATS.double, feed: true });
  if (over.kind === 'win') {
    const seat = over.winner;
    if (sunkOn(final.sides[seat]) === 0) out.push({ id: 'dry-fleet', line: FEATS.dry, seat, feed: true });
    if (final.volleys[seat] <= 8) out.push({ id: 'quick-find', line: FEATS.quick(final.volleys[seat]), seat, feed: true });
  }
  const [a, b] = [final.best[0] >= 3, final.best[1] >= 3];
  if (a || b) out.push({ id: 'three-plonks', line: FEATS.plonks, ...(a && b ? {} : { seat: a ? 0 : 1 } as const), feed: false });
  return out.slice(0, 3);
}

/** '14 of 33' for a thrower. */
export function onTarget(s: SeaState, seat: Seat): string {
  const target = s.sides[otherSeat(seat)];
  return `${hitsOn(target)} of ${hitsOn(target) + countMarks(target, 1)}`;
}

/** A view the chart can draw; anything else must fail loudly, never as half a chart. */
export function isSeaView(v: unknown): v is SeaState {
  const s = v as Partial<SeaState> | null;
  return typeof s === 'object' && s !== null && s.size === SIZE && Array.isArray(s.sides) && s.sides.length === 2
    && s.sides.every((side) => Array.isArray(side?.marks) && side.marks.length === SIZE * SIZE && Array.isArray(side.boats) && side.boats.length === FLEET.length);
}
