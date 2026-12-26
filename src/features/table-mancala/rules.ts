// The rules, pure and complete. No React and no board kit: the bot's worker runs this file too.
//
//        12  11  10   9   8   7            seat 1's houses, 1 to 6 from their own left
//   13                              6      the stores: 13 is seat 1's, 6 is seat 0's
//         0   1   2   3   4   5            seat 0's houses, 1 to 6
//
// Pebbles always travel to the next higher pit, 13 leading back to 0.
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Applied, BreakdownLine, Feat, Seat, TableEvent, TableGame } from '@/kits/table-core-kit';
import { COACH, FEATS, LINES, SCORE_LABELS, WHY } from './content';
import type { Landing } from './content';

// ---- shapes ------------------------------------------------------------------------------------------------

export interface MancalaRules {
  /** Pebbles in each house at the start. */
  seeds: 3 | 4 | 6;
  /** Landing in your own empty house pockets the pebble even with nothing opposite. */
  emptyCapture: boolean;
  /** The second player may answer the first visit by swapping sides. */
  swapFirst: boolean;
}
export const CLASSIC: MancalaRules = { seeds: 4, emptyCapture: false, swapFirst: false };

export type House = 0 | 1 | 2 | 3 | 4 | 5;
export type MancalaMove = { t: 'sow'; house: House } | { t: 'swap' };
type Pair = [number, number];

export interface MancalaState {
  pits: number[];
  /** All pebbles in the match, Head Start included; never changes. */
  total: number;
  emptyCapture: boolean;
  /** 'armed' until the second player's first decision. */
  swap: 'off' | 'armed';
  /** Unchanged by the move that ends the match. */
  turn: Seat;
  first: Seat;
  /** Commits so far. */
  ply: number;
  sown: Pair;
  /** Extra turns earned so far in the current visit. */
  chain: number;
  bestChain: Pair;
  /** Largest single scoop. */
  bestScoop: Pair;
  /** 13-pebble round trips. */
  laps: Pair;
  /** Where the pebbles in each store came from. */
  tally: { dropped: Pair; scooped: Pair; swept: Pair; head: Pair };
  last: { seat: Seat; from: number; to: number } | null;
  over: null | { kind: 'win'; winner: Seat; margin: number } | { kind: 'draw' };
}

export type MancalaEvent = TableEvent & (
  /** `path`: every pit that received a pebble, in order. */
  | { t: 'sow'; seat: Seat; from: number; path: number[] }
  /** `count` includes the capturing pebble. */
  | { t: 'capture'; seat: Seat; pit: number; opposite: number; count: number }
  /** `chain` is 1 for the first extra turn of a visit. */
  | { t: 'again'; seat: Seat; chain: number }
  /** `seat` receives them. */
  | { t: 'sweep'; seat: Seat; from: number[]; count: number }
  | { t: 'swap'; seat: Seat }
  | { t: 'end'; totals: Pair });

// ---- the board ---------------------------------------------------------------------------------------------

export const HOUSES: readonly House[] = [0, 1, 2, 3, 4, 5];
export const PIT_COUNT = 14;
export const store = (seat: Seat): number => 7 * seat + 6;
export const pit = (seat: Seat, house: number): number => 7 * seat + house;
/** The house straight across. Only for houses. */
export const opposite = (i: number): number => 12 - i;
export const isStore = (i: number): boolean => i % 7 === 6;
export const ownerOf = (i: number): Seat => (i < 7 ? 0 : 1);
export const houseOf = (i: number): House => (i % 7) as House;

export const rowCount = (pits: readonly number[], seat: Seat): number => HOUSES.reduce<number>((sum, h) => sum + pits[pit(seat, h)]!, 0);
const isHouse = (h: unknown): h is House => typeof h === 'number' && Number.isInteger(h) && h >= 0 && h <= 5;
const bump = (pair: Pair, seat: Seat, by: number): Pair => (seat === 0 ? [pair[0] + by, pair[1]] : [pair[0], pair[1] + by]);
const raise = (pair: Pair, seat: Seat, to: number): Pair => bump(pair, seat, Math.max(0, to - pair[seat]));
const flipped = (pair: Pair): Pair => [pair[1], pair[0]];

// ---- one commit --------------------------------------------------------------------------------------------

function refusal(s: MancalaState, m: MancalaMove, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.turn;
  if (m.t === 'swap') return canSwap(s, seat) ? null : WHY.swap;
  if (m.t !== 'sow' || !isHouse(m.house)) return WHY.notAHouse;
  return s.pits[pit(seat, m.house)] === 0 ? WHY.empty(m.house + 1) : null;
}

const canSwap = (s: MancalaState, seat: Seat): boolean => s.swap === 'armed' && seat !== s.first;

function apply(s: MancalaState, m: MancalaMove, seat: Seat): Applied<MancalaState, MancalaEvent> {
  const no = refusal(s, m, seat);
  if (no) throw new IllegalMoveError(no);
  return m.t === 'swap' ? swapSides(s, seat) : sow(s, m.house, seat);
}

function sow(s: MancalaState, house: House, me: Seat): Applied<MancalaState, MancalaEvent> {
  const home = store(me);
  const theirs = store(otherSeat(me));
  const from = pit(me, house);
  const pits = [...s.pits];
  const count = pits[from]!;
  pits[from] = 0;

  const path: number[] = [];
  for (let at = from; path.length < count;) {
    at = (at + 1) % PIT_COUNT;
    if (at === theirs) continue;
    pits[at]! += 1;
    path.push(at);
  }
  const to = path[path.length - 1]!;
  const events: MancalaEvent[] = [{ t: 'sow', seat: me, from, path }];
  const next: MancalaState = {
    ...s,
    pits,
    swap: me === s.first ? s.swap : 'off',
    ply: s.ply + 1,
    sown: bump(s.sown, me, 1),
    laps: count === 13 ? bump(s.laps, me, 1) : s.laps,
    tally: { ...s.tally, dropped: bump(s.tally.dropped, me, path.filter((i) => i === home).length) },
    last: { seat: me, from, to },
  };

  // it held nothing when the pebble arrived, so it holds exactly one now
  if (to !== home && ownerOf(to) === me && pits[to] === 1) {
    const across = opposite(to);
    if (pits[across]! > 0 || s.emptyCapture) {
      const taken = 1 + pits[across]!;
      pits[to] = 0;
      pits[across] = 0;
      pits[home]! += taken;
      next.tally.scooped = bump(s.tally.scooped, me, taken);
      next.bestScoop = raise(s.bestScoop, me, taken);
      events.push({ t: 'capture', seat: me, pit: to, opposite: across, count: taken });
    }
  }

  if (rowCount(pits, 0) === 0 || rowCount(pits, 1) === 0) {
    finish(next, events);
  } else if (to === home) {
    next.chain = s.chain + 1;
    next.bestChain = raise(s.bestChain, me, next.chain);
    events.push({ t: 'again', seat: me, chain: next.chain });
  } else {
    next.chain = 0;
    next.turn = otherSeat(me);
  }
  return { state: next, events };
}

/** One row is empty: what is left goes to whoever's row it lies in. Works on the fresh state `sow` is building. */
function finish(next: MancalaState, events: MancalaEvent[]): void {
  const { pits } = next;
  for (const seat of [0, 1] as const) {
    const from = HOUSES.map((h) => pit(seat, h)).filter((i) => pits[i]! > 0);
    if (from.length === 0) continue;
    const count = rowCount(pits, seat);
    for (const i of from) pits[i] = 0;
    pits[store(seat)]! += count;
    next.tally.swept = bump(next.tally.swept, seat, count);
    events.push({ t: 'sweep', seat, from, count });
  }
  const totals: Pair = [pits[6]!, pits[13]!];
  const margin = Math.abs(totals[0] - totals[1]);
  next.chain = 0;
  next.over = margin === 0 ? { kind: 'draw' } : { kind: 'win', winner: totals[0] > totals[1] ? 0 : 1, margin };
  events.push({ t: 'end', totals });
}

/** Seats stay; everything that lies on the board, and where it came from, changes hands. */
function swapSides(s: MancalaState, seat: Seat): Applied<MancalaState, MancalaEvent> {
  const { dropped, scooped, swept, head } = s.tally;
  return {
    state: {
      ...s,
      pits: s.pits.map((_, i) => s.pits[(i + 7) % PIT_COUNT]!),
      tally: { dropped: flipped(dropped), scooped: flipped(scooped), swept: flipped(swept), head: flipped(head) },
      swap: 'off',
      ply: s.ply + 1,
      chain: 0,
      turn: s.first,
      last: null,
    },
    events: [{ t: 'swap', seat }],
  };
}

function legalMoves(s: MancalaState, seat: Seat): MancalaMove[] {
  if (s.over || s.turn !== seat) return [];
  const moves: MancalaMove[] = HOUSES.filter((house) => s.pits[pit(seat, house)]! > 0).map((house) => ({ t: 'sow', house }));
  if (canSwap(s, seat)) moves.push({ t: 'swap' });
  return moves;
}

// ---- the engine --------------------------------------------------------------------------------------------

const HEAD_PEBBLES: Record<string, number> = { 'plus-2': 2, 'plus-4': 4 };

export const game: TableGame<MancalaState, MancalaMove, MancalaEvent, MancalaRules> = {
  id: 'table-mancala',
  version: 1,

  setup(rules, _seed, ctx) {
    const seeds = rules.seeds ?? CLASSIC.seeds;
    const extra = ctx.headStart ? HEAD_PEBBLES[ctx.headStart.optionId] ?? 0 : 0;
    const head: Pair = extra && ctx.headStart ? bump([0, 0], ctx.headStart.forSeat, extra) : [0, 0];
    return {
      pits: Array.from({ length: PIT_COUNT }, (_, i) => (isStore(i) ? head[ownerOf(i)] : seeds)),
      total: 12 * seeds + extra,
      // a match only stores the rules the new-match sheet offers, so the twists may be missing
      emptyCapture: rules.emptyCapture ?? false,
      swap: rules.swapFirst && !extra ? 'armed' : 'off',
      turn: ctx.firstSeat,
      first: ctx.firstSeat,
      ply: 0,
      sown: [0, 0],
      chain: 0,
      bestChain: [0, 0],
      bestScoop: [0, 0],
      laps: [0, 0],
      tally: { dropped: [0, 0], scooped: [0, 0], swept: [0, 0], head },
      last: null,
      over: null,
    };
  },

  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,

  outcome(s) {
    if (!s.over) return null;
    return s.over.kind === 'draw'
      ? { kind: 'draw', reason: 'level' }
      : { kind: 'win', winner: s.over.winner, reason: 'most-pebbles', margin: s.over.margin };
  },
  scores: (s) => [s.pits[6]!, s.pits[13]!],
  forced(s, seat) {
    const moves = legalMoves(s, seat);
    return moves.length === 1 ? moves[0]! : null;
  },

  /** A sowing is the house as people count it. */
  encode: (m) => (m.t === 'swap' ? 's' : String(m.house + 1)),
  decode(text) {
    if (text === 's') return { t: 'swap' };
    if (!/^[1-6]$/.test(text)) throw new Error(`not a mancala move: "${text}"`);
    return { t: 'sow', house: (Number(text) - 1) as House };
  },

  describe(e, names) {
    switch (e.t) {
      case 'sow': return LINES.sow(names[e.seat], e.path.length, houseOf(e.from) + 1);
      case 'capture': return LINES.scoop(names[e.seat], e.count);
      case 'again': return LINES.again(names[e.seat], e.chain);
      case 'sweep': return LINES.sweep(names[e.seat], e.count);
      case 'swap': return LINES.swap(names[e.seat]);
      case 'end': return LINES.end(names, e.totals);
    }
  },
  explainIllegal: (s, attempt, seat) => refusal(s, attempt as MancalaMove, seat),
};

// ---- looking ahead ----------------------------------------------------------------------------------------

export interface Preview extends Landing {
  from: number;
}

/** What `seat` sowing `house` would do now, whoever is to move. Null for an empty house and after the end. */
export function preview(s: MancalaState, house: House, seat: Seat): Preview | null {
  const from = pit(seat, house);
  const count = s.pits[from]!;
  if (s.over || count === 0) return null;
  const { state, events } = apply({ ...s, turn: seat }, { t: 'sow', house }, seat);
  const to = state.last!.to;
  const scoop = events.find((e) => e.t === 'capture')?.count ?? 0;
  const base = {
    from, to, count, scoop,
    again: events.some((e) => e.t === 'again'),
    dry: scoop === 0 && !isStore(to) && ownerOf(to) === seat && state.pits[to] === 1,
  };
  if (!state.over) return { ...base, ends: false };
  const sweep = events.find((e) => e.t === 'sweep');
  return { ...base, dry: false, ends: true, emptied: sweep ? otherSeat(sweep.seat) : 'both', totals: [state.pits[6]!, state.pits[13]!] };
}

/** All twelve houses at once, by pit; stores and empty houses are null. */
export const previews = (s: MancalaState): (Preview | null)[] =>
  Array.from({ length: PIT_COUNT }, (_, i) => (isStore(i) ? null : preview(s, houseOf(i), ownerOf(i))));

const THIN_ROW = 3;
const EYED = 5;

/** One learner line for the seat to move. */
export function coachLine(s: MancalaState, me: Seat): string | null {
  if (s.over) return null;
  const mine = HOUSES.map((h) => preview(s, h, me));
  if (mine.some((p) => p?.again)) return COACH.again;
  if (mine.some((p) => p !== null && p.scoop > 0)) return COACH.scoop;
  return rowCount(s.pits, me) <= THIN_ROW ? COACH.thin : COACH.hold;
}

/** The house of mine the other side could empty for a good scoop on its next sowing, or null. */
export function eyedHouse(s: MancalaState, me: Seat): House | null {
  let worst: Preview | null = null;
  for (const h of HOUSES) {
    const p = preview(s, h, otherSeat(me));
    if (p && p.scoop >= EYED && p.scoop > (worst?.scoop ?? 0)) worst = p;
  }
  return worst ? houseOf(opposite(worst.to)) : null;
}

// ---- after the match --------------------------------------------------------------------------------------

export function featsOf(final: MancalaState): Feat[] {
  const { over } = final;
  if (!over) return [];
  const favourite = over.kind === 'win' ? over.winner : final.first;
  /** The seat with the larger value, if that value is within the bounds. */
  const best = (pair: Pair, min: number, max = Infinity): { seat: Seat; n: number } | null => {
    const seat: Seat = pair[0] === pair[1] ? favourite : pair[0] > pair[1] ? 0 : 1;
    const fits = ([seat, otherSeat(seat)] as const).find((z) => pair[z] >= min && pair[z] <= max);
    return fits === undefined ? null : { seat: fits, n: pair[fits] };
  };
  const feats: Feat[] = [];
  const add = (id: string, feed: boolean, found: { seat: Seat; n: number } | null, line: (n: number) => string): void => {
    if (found) feats.push({ id, line: line(found.n), seat: found.seat, feed });
  };
  add('long-chain', true, best(final.bestChain, 5), FEATS.longChain);
  add('great-scoop', true, best(final.bestScoop, 12), FEATS.scoop);
  add('round-trip', true, best(final.laps, 1), () => FEATS.roundTrip);
  add('triple-chain', false, best(final.bestChain, 3, 4), FEATS.tripleChain);
  add('big-scoop', false, best(final.bestScoop, 8, 11), FEATS.scoop);
  if (over.kind === 'draw') feats.push({ id: 'level', line: FEATS.level(final.pits[6]!), feed: true });
  else if (over.margin <= 2) feats.push({ id: 'by-a-whisker', line: FEATS.whisker(over.margin), seat: over.winner, feed: false });
  return feats;
}

/** Where each store came from. The lines add up to the final scores. */
export function scoreLines(s: MancalaState): BreakdownLine[] {
  return (['dropped', 'scooped', 'swept', 'head'] as const)
    .filter((key) => s.tally[key][0] + s.tally[key][1] > 0)
    .map((key) => ({ label: SCORE_LABELS[key], values: [...s.tally[key]] as Pair }));
}
