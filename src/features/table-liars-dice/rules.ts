// The whole game as pure functions (spec section 4). No React: the Tide's worker runs this file too.
import { HIDDEN, IllegalMoveError, fork, nextInts, otherSeat } from '@/kits/table-core-kit';
import type { Applied, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { LOG, WHY } from './content';

export interface LiarRules { dice: 5 | 3; wilds: boolean; spotOn: boolean }
export const CLASSIC: LiarRules = { dice: 5, wilds: true, spotOn: false };

export type Face = 1 | 2 | 3 | 4 | 5 | 6;
export const FACES: readonly Face[] = [1, 2, 3, 4, 5, 6];
export interface Bid { s: Seat; q: number; f: Face }
export type LiarMove = { t: 'bid'; q: number; f: Face } | { t: 'lift' } | { t: 'spot' };
export type BidMove = Extract<LiarMove, { t: 'bid' }>;

/** Public record of the round just settled. */
export interface Reveal {
  round: number;
  bids: Bid[];
  call: 'lift' | 'spot';
  caller: Seat;
  cups: [number[], number[]];
  count: number;
  /** Wild ones among them. */
  ones: number;
  /** The caller was right. */
  right: boolean;
  loser: Seat | null;
  gainer: Seat | null;
}

/** Per seat, updated only when a round is revealed. */
export interface Tally {
  bids: number;
  /** Bids that did not hold. */
  tall: number;
  /** Tall bids of mine that were lifted. */
  caught: number;
  /** Bids with no supporting die in my own cup. */
  bare: number;
  lifts: number;
  /** Lifts that were right. */
  good: number;
  /** Spot-on calls that were right. */
  spots: number;
  lost: number;
  rolled: number;
  wild: number;
}

export interface LiarState {
  /** Root of the match's dice. Never moved on, only forked. */
  cur: SeedCursor;
  wilds: boolean;
  spotOn: boolean;
  /** Starting dice, and the most a seat can win back to. */
  start: [number, number];
  left: [number, number];
  round: number;
  turn: Seat;
  cups: [number[], number[]];
  /** This round only, oldest first. */
  bids: Bid[];
  last: Reveal | null;
  /** Spot-on calls used, right or wrong. */
  spots: [number, number];
  /** Most dice the other seat had while this seat was down to one. */
  brink: [number, number];
  tally: [Tally, Tally];
  over: { winner: Seat } | null;
}

export type LiarEvent = TableEvent & (
  | { t: 'bid' | 'lift' | 'spot'; seat: Seat; q: number; f: Face }
  | { t: 'cup'; seat: Seat; dice: number[] }
  | { t: 'count'; seat: Seat; call: 'lift' | 'spot'; q: number; f: Face; count: number; ones: number; right: boolean }
  | { t: 'lose' | 'gain'; seat: Seat; left: number }
  | { t: 'round'; seat: Seat; round: number; left: [number, number] }
  | { t: 'out'; seat: Seat }
);

export const MAX_SPOTS = 2;
const SEATS = [0, 1] as const;

// ---- the ladder --------------------------------------------------------------------------------------------------

/** Strict total order of bids. Wild ones are worth double. */
export const rank = (q: number, f: Face, wilds: boolean): number => (wilds && f === 1 ? 20 * q + 7 : 10 * q + f);
type Said = Pick<Bid, 'q' | 'f'>;
export const beats = (a: Said, cur: Said | undefined, wilds: boolean): boolean => !cur || rank(a.q, a.f, wilds) > rank(cur.q, cur.f, wilds);

/** The smallest number of `f` that beats `cur`, or null when the table has too few dice for one. */
export function minQuantity(cur: Said | undefined, f: Face, wilds: boolean, T: number): number | null {
  for (let q = 1; q <= T; q++) if (beats({ q, f }, cur, wilds)) return q;
  return null;
}

export const onTable = (s: Pick<LiarState, 'left'>): number => s.left[0] + s.left[1];
export const current = (s: Pick<LiarState, 'bids'>): Bid | undefined => s.bids[s.bids.length - 1];

/** Every bid that beats `cur`, lowest first. */
export function ladder(cur: Said | undefined, wilds: boolean, T: number): BidMove[] {
  const all: BidMove[] = [];
  for (let q = 1; q <= T; q++) for (const f of FACES) if (beats({ q, f }, cur, wilds)) all.push({ t: 'bid', q, f });
  return all.sort((a, b) => rank(a.q, a.f, wilds) - rank(b.q, b.f, wilds));
}

// ---- dice ----------------------------------------------------------------------------------------------------------

export const helps = (die: number, f: Face, wilds: boolean): boolean => die === f || (wilds && f !== 1 && die === 1);
export const support = (dice: readonly number[], f: Face, wilds: boolean): number => dice.filter((d) => helps(d, f, wilds)).length;

/** A cup depends on the match, the round and the seat, never on what was said. */
export function rollCup(cur: SeedCursor, round: number, seat: Seat, n: number): number[] {
  const [v] = nextInts(fork(cur, `cup-${round}-${seat}`), n, 6);
  return v.map((x) => x + 1).sort((a, b) => a - b);
}
const deal = (cur: SeedCursor, round: number, left: readonly [number, number]): [number[], number[]] =>
  [rollCup(cur, round, 0, left[0]), rollCup(cur, round, 1, left[1])];

const NO_TALLY: Tally = { bids: 0, tall: 0, caught: 0, bare: 0, lifts: 0, good: 0, spots: 0, lost: 0, rolled: 0, wild: 0 };
const pair = <T>(p: readonly [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, p[1]] : [p[0], value]);

// ---- moves ------------------------------------------------------------------------------------------------------------

/** Why this cannot be done now, or null when it can. */
export function refusal(s: LiarState, m: unknown, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.turn;
  const cur = current(s);
  const move = (typeof m === 'object' && m !== null ? m : {}) as { t?: unknown; q?: unknown; f?: unknown };
  if (move.t === 'lift') return cur ? null : WHY.noBid;
  if (move.t === 'spot') {
    if (!s.spotOn) return WHY.noSpots;
    if (!cur) return WHY.noSpotBid;
    return s.spots[seat] >= MAX_SPOTS ? WHY.spotsUsed : null;
  }
  const { q, f } = move;
  if (move.t !== 'bid' || !Number.isInteger(q) || !Number.isInteger(f) || (q as number) < 1 || (f as number) < 1 || (f as number) > 6) return WHY.odd;
  return tooLow(s, q as number, f as Face);
}

/** The matching line for a number and a face, or null when the bid is good. */
export function tooLow(s: Pick<LiarState, 'bids' | 'left' | 'wilds'>, q: number, f: Face): string | null {
  const cur = current(s);
  const T = onTable(s);
  if (q > T) return WHY.many(T);
  const least = minQuantity(cur, f, s.wilds, T);
  if (least === null) return WHY.spent;
  if (!cur || q >= least) return null;
  if (s.wilds && f === 1 && cur.f !== 1) return WHY.toOnes(least);
  if (s.wilds && f !== 1 && cur.f === 1) return WHY.fromOnes(cur.q, least);
  return WHY.low(cur.q, cur.f);
}

/** Both cups come up: the count, the die, and the next round, all in one commit. */
function settle(s: LiarState, call: 'lift' | 'spot', caller: Seat): Applied<LiarState, LiarEvent> {
  const bid = current(s)!;
  const { q, f } = bid;
  const count = support(s.cups[0], f, s.wilds) + support(s.cups[1], f, s.wilds);
  const ones = s.wilds && f !== 1 ? support([...s.cups[0], ...s.cups[1]], 1, s.wilds) : 0;
  const right = call === 'lift' ? count < q : count === q;
  const loser: Seat | null = call === 'lift' ? (right ? bid.s : caller) : right ? null : caller;
  const gainer: Seat | null = call === 'spot' && right && s.left[caller] < s.start[caller] ? caller : null;

  const tally = SEATS.map((seat): Tally => {
    const t = { ...s.tally[seat] };
    for (const b of s.bids) {
      if (b.s !== seat) continue;
      t.bids += 1;
      if (support(s.cups[0], b.f, s.wilds) + support(s.cups[1], b.f, s.wilds) < b.q) t.tall += 1;
      if (support(s.cups[seat], b.f, s.wilds) === 0) t.bare += 1;
    }
    if (call === 'lift' && right && bid.s === seat) t.caught += 1;
    if (caller === seat) {
      if (call === 'lift') {
        t.lifts += 1;
        if (right) t.good += 1;
      } else if (right) t.spots += 1;
    }
    if (loser === seat) t.lost += 1;
    t.rolled += s.cups[seat].length;
    t.wild += s.cups[seat].filter((d) => d === 1).length;
    return t;
  }) as [Tally, Tally];

  let left = s.left;
  if (loser !== null) left = pair(left, loser, left[loser] - 1);
  if (gainer !== null) left = pair(left, gainer, left[gainer] + 1);
  const brink = SEATS.map((seat) => (left[seat] === 1 ? Math.max(s.brink[seat], left[otherSeat(seat)]) : s.brink[seat])) as [number, number];
  const cups: [number[], number[]] = [s.cups[0].slice(), s.cups[1].slice()];
  const last: Reveal = { round: s.round, bids: s.bids.map((b) => ({ ...b })), call, caller, cups, count, ones, right, loser, gainer };
  const events: LiarEvent[] = [
    { t: call, seat: caller, q, f },
    { t: 'cup', seat: caller, dice: cups[caller].slice() },
    { t: 'cup', seat: otherSeat(caller), dice: cups[otherSeat(caller)].slice() },
    { t: 'count', seat: caller, call, q, f, count, ones, right },
  ];
  if (loser !== null) events.push({ t: 'lose', seat: loser, left: left[loser] });
  if (gainer !== null) events.push({ t: 'gain', seat: gainer, left: left[gainer] });

  const next: LiarState = {
    ...s, left: [left[0], left[1]], brink, tally, last, bids: [], spots: call === 'spot' ? pair(s.spots, caller, s.spots[caller] + 1) : s.spots,
  };
  if (loser !== null && left[loser] === 0) {
    events.push({ t: 'out', seat: loser });
    return { state: { ...next, cups: [[], []], over: { winner: otherSeat(loser) } }, events };
  }
  const round = s.round + 1;
  const turn = loser ?? bid.s;
  events.push({ t: 'round', seat: turn, round, left: [left[0], left[1]] });
  return { state: { ...next, round, turn, cups: deal(s.cur, round, left) }, events };
}

export const game: TableGame<LiarState, LiarMove, LiarEvent, LiarRules> = {
  id: 'table-liars-dice',
  version: 1,

  setup(rules, seed, ctx) {
    const { dice, wilds, spotOn } = { ...CLASSIC, ...rules };
    const start: [number, number] = [dice, dice];
    if (ctx.headStart) start[otherSeat(ctx.headStart.forSeat)] -= 1;
    return {
      cur: seed, wilds, spotOn, start, left: [start[0], start[1]], round: 1, turn: ctx.firstSeat, cups: deal(seed, 1, start), bids: [], last: null,
      spots: [0, 0], brink: [0, 0], tally: [{ ...NO_TALLY }, { ...NO_TALLY }], over: null,
    };
  },

  toMove: (s) => (s.over ? null : s.turn),

  legalMoves(s, seat) {
    if (s.over || s.turn !== seat) return [];
    const cur = current(s);
    const moves: LiarMove[] = ladder(cur, s.wilds, onTable(s));
    if (cur) moves.push({ t: 'lift' });
    if (cur && s.spotOn && s.spots[seat] < MAX_SPOTS) moves.push({ t: 'spot' });
    return moves;
  },

  apply(s, m, seat) {
    const no = refusal(s, m, seat);
    if (no) throw new IllegalMoveError(no);
    if (m.t !== 'bid') return settle(s, m.t, seat);
    const { q, f } = m;
    return { state: { ...s, bids: [...s.bids, { s: seat, q, f }], turn: otherSeat(seat) }, events: [{ t: 'bid', seat, q, f }] };
  },

  outcome: (s) => (s.over ? { kind: 'win', winner: s.over.winner, reason: 'last-die', margin: s.left[s.over.winner] } : null),
  scores: (s) => [s.left[0], s.left[1]],

  viewFor(s, viewer) {
    if (s.over) return s;
    const cups = SEATS.map((seat) => (seat === viewer ? s.cups[seat] : s.cups[seat].map(() => HIDDEN))) as [number[], number[]];
    return { ...s, cur: { seed: '', n: 0 }, cups };
  },

  reveals: (_s, m) => m.t !== 'bid',
  // no `forced`: when only the lift is left, turning the cups up is still the player's moment

  explainIllegal: (s, attempt, seat) => refusal(s, attempt, seat),

  describe(e, names) {
    const who = names[e.seat];
    switch (e.t) {
      case 'bid': return LOG.bid(who, e.q, e.f);
      case 'lift': return LOG.lift(who, e.q, e.f);
      case 'spot': return LOG.spot(who, e.q, e.f);
      case 'cup': return LOG.cup(who, e.dice);
      case 'count': return e.call === 'spot' ? LOG.spotted(e.count, e.f, e.right) : LOG.lifted(e.count, e.f, e.ones, e.right);
      case 'lose': return LOG.lose(who, e.left);
      case 'gain': return LOG.gain(who, e.left);
      case 'round': return LOG.round(e.round, who);
      case 'out': return LOG.out(who);
    }
  },

  encode: (m) => (m.t === 'bid' ? `b${m.q}.${m.f}` : m.t === 'lift' ? 'l' : 's'),
  decode(text) {
    if (text === 'l') return { t: 'lift' };
    if (text === 's') return { t: 'spot' };
    const bid = /^b([1-9]\d?)\.([1-6])$/.exec(text);
    if (!bid) throw new Error(`table-liars-dice: "${text}" is not a move`);
    return { t: 'bid', q: Number(bid[1]), f: Number(bid[2]) as Face };
  },
};

/** The round a batch of events settles, in the same shape as `state.last`. Null for a bid. */
export function revealOf(before: Pick<LiarState, 'round' | 'bids'>, events: readonly LiarEvent[]): Reveal | null {
  const count = events.find((e) => e.t === 'count');
  if (count?.t !== 'count') return null;
  const cups: [number[], number[]] = [[], []];
  let loser: Seat | null = null;
  let gainer: Seat | null = null;
  for (const e of events) {
    if (e.t === 'cup') cups[e.seat] = e.dice;
    else if (e.t === 'lose') loser = e.seat;
    else if (e.t === 'gain') gainer = e.seat;
  }
  return { round: before.round, bids: before.bids, call: count.call, caller: count.seat, cups, count: count.count, ones: count.ones, right: count.right, loser, gainer };
}
