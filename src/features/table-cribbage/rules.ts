// Cribbage as a TableGame: deals, discards, laying cards, the show, masking and move codes. Pure.
import {
  HIDDEN, IllegalMoveError, fork, otherSeat, type HeadStart, type Outcome, type Seat, type SeedCursor, type TableEvent, type TableGame, type ToMove,
} from '@/kits/table-core-kit';
import { cardCode, cardShort, deal, freshDeck, maskZone, parseCards, pipValue, rankOf, removeCards, topOf, type CardId } from '@/kits/table-cards-kit';
import { LOG, WHY, fill, numberWord, possessive } from './content';
import { LIMIT, SLOTS, countOf, pegPoints, showScore } from './score';

export interface CribRules {
  target: 121 | 61;
  /** Count it yourself. */
  countIt: boolean;
}
export const CLASSIC: CribRules = { target: 121, countIt: false };

export type CribMove =
  /** Indexes into my six in DEAL order, i < j: a code both phones can read must not name a hidden card. */
  | { t: 'crib'; slots: [number, number] }
  | { t: 'play'; card: CardId }
  | { t: 'go' }
  /** Count it yourself: points spotted. For the record only, the full value has been awarded already. */
  | { t: 'count'; found: number };

export interface Tally {
  peg: number;
  hand: number;
  crib: number;
}
export interface ShowPart {
  who: Seat;
  kind: 'hand' | 'crib';
  /** The four, without the cut. */
  cards: CardId[];
  /** Full value; HIDDEN for a seat that still has to count. */
  pts: number;
}
export interface Show {
  dealNo: number;
  dealer: Seat;
  cut: CardId;
  /** In counting order. Fewer than three when somebody got home first. */
  parts: ShowPart[];
  max: [number, number];
  before: [number, number];
  /** Points pegged while this deal was played, the cut included. */
  pegged: [number, number];
  tallyBefore: [Tally, Tally];
}
export type WinReason = 'heels' | 'play' | 'go' | 'last' | 'hand' | 'crib';

export interface CribState {
  v: 1;
  rules: CribRules;
  cur: SeedCursor;
  /** -1 the full state, 0 or 1 that seat's view, 2 a spectator's. */
  viewer: -1 | 0 | 1 | 2;
  dealNo: number;
  dealer: Seat;
  phase: 'toss' | 'play' | 'over';
  turn: Seat | null;
  /** Unplayed cards, deal order. */
  hand: [CardId[], CardId[]];
  /** The four after discarding; [] before. */
  kept: [CardId[], CardId[]];
  /** Crib cards per seat; [] or two. */
  laid: [CardId[], CardId[]];
  cut: CardId;
  turned: boolean;
  /** Every card laid this deal. */
  pile: { c: CardId; by: Seat }[];
  /** Where in `pile` the current count begins. */
  from: number;
  goBy: Seat | null;
  scores: [number, number];
  head: [number, number];
  tally: [Tally, Tally];
  /** Pegged so far in this deal. */
  pegged: [number, number];
  /** The last deal counted. */
  show: Show | null;
  /** A count is due before the next discard. */
  owes: [boolean, boolean];
  over: { winner: Seat; reason: WinReason } | null;
}

export type ScoreWhy = '15' | '31' | 'pair' | 'run' | Exclude<WinReason, 'play'>;

export type CribEvent =
  | (TableEvent & { t: 'deal'; no: number; dealer: Seat })
  | (TableEvent & { t: 'laid'; seat: Seat })
  | (TableEvent & { t: 'cut'; card: CardId })
  | (TableEvent & { t: 'play'; seat: Seat; card: CardId; count: number })
  /** `pts`: actually pegged. `full`: what it was worth. `at`: the score afterwards. */
  | (TableEvent & { t: 'score'; seat: Seat; pts: number; full: number; why: ScoreWhy; at: number; quiet?: true })
  | (TableEvent & { t: 'go'; seat: Seat })
  | (TableEvent & { t: 'reset' })
  | (TableEvent & { t: 'show'; seat: Seat; kind: 'hand' | 'crib'; pts: number; quiet?: true })
  | (TableEvent & { t: 'counted'; seat: Seat; found: number; of: number });

export const HEAD_START_ID = 'fifteen';
export const headStartPoints = (target: number): number => (target === 121 ? 15 : 8);

// ---- reading a position ------------------------------------------------------------------------------------

export const currentCards = (s: Pick<CribState, 'pile' | 'from'>): CardId[] => s.pile.slice(s.from).map((x) => x.c);
export const currentCount = (s: Pick<CribState, 'pile' | 'from'>): number => countOf(currentCards(s));
export const fits = (s: Pick<CribState, 'pile' | 'from'>, card: CardId): boolean => currentCount(s) + pipValue(card) <= LIMIT;
/** Who leads: the seat without the crib. */
export const nonDealer = (s: Pick<CribState, 'dealer'>): Seat => otherSeat(s.dealer);

/** What laying `card` now would peg by itself, before any point for the last card. */
export const gainOf = (s: Pick<CribState, 'pile' | 'from'>, card: CardId): ReturnType<typeof pegPoints> => pegPoints([...currentCards(s), card]);

// ---- the engine --------------------------------------------------------------------------------------------

const noTally = (): Tally => ({ peg: 0, hand: 0, crib: 0 });
/** A deep copy of plain data. */
const copy = <T>(x: T): T => {
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) return x.map(copy) as T;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, copy(v)])) as T;
};

/** Fresh cards for deal `no`. The cut is fixed now and turned later; `cur` itself never moves. */
function dealInto(s: CribState, no: number, dealer: Seat): void {
  const d = deal(fork(s.cur, `deal${no}`), freshDeck(), [6, 6]);
  const first = d.hands[0]!;
  const second = d.hands[1]!;
  Object.assign(s, {
    dealNo: no, dealer, phase: 'toss', turn: null, hand: dealer === 1 ? [first, second] : [second, first], kept: [[], []], laid: [[], []],
    cut: topOf(d.stock)!, turned: false, pile: [], from: 0, goBy: null, pegged: [0, 0],
  } satisfies Partial<CribState>);
}

const TALLY_OF: Record<ScoreWhy, keyof Tally> = {
  '15': 'peg', '31': 'peg', pair: 'peg', run: 'peg', heels: 'peg', go: 'peg', last: 'peg', hand: 'hand', crib: 'crib',
};
const REASON_OF: Record<ScoreWhy, WinReason> = {
  '15': 'play', '31': 'play', pair: 'play', run: 'play', heels: 'heels', go: 'go', last: 'last', hand: 'hand', crib: 'crib',
};

/** Pegs points; true when that ends the match. */
function award(s: CribState, events: CribEvent[], seat: Seat, full: number, why: ScoreWhy): boolean {
  if (full <= 0) return false;
  const pts = Math.min(full, s.rules.target - s.scores[seat]);
  s.scores[seat] += pts;
  s.tally[seat][TALLY_OF[why]] += pts;
  if (TALLY_OF[why] === 'peg') s.pegged[seat] += pts;
  events.push({ t: 'score', seat, pts, full, why, at: s.scores[seat] });
  if (s.scores[seat] < s.rules.target) return false;
  s.over = { winner: seat, reason: REASON_OF[why] };
  s.phase = 'over';
  s.turn = null;
  return true;
}

function countHands(s: CribState, events: CribEvent[]): void {
  const second = s.dealer;
  const first = otherSeat(second);
  const show: Show = { dealNo: s.dealNo, dealer: second, cut: s.cut, parts: [], max: [0, 0], before: [...s.scores], pegged: [...s.pegged], tallyBefore: copy(s.tally) };
  s.show = show;
  const from = events.length;
  const sets: [Seat, 'hand' | 'crib', CardId[]][] = [
    [first, 'hand', s.kept[first]], [second, 'hand', s.kept[second]], [second, 'crib', [...s.laid[first], ...s.laid[second]]],
  ];
  for (const [who, kind, cards] of sets) {
    const { pts } = showScore(cards, s.cut, kind === 'crib');
    show.parts.push({ who, kind, cards: [...cards], pts });
    show.max[who] += pts;
    events.push({ t: 'show', seat: who, kind, pts });
    if (award(s, events, who, pts, kind)) return;
  }
  if (s.rules.countIt) {
    s.owes = [true, true];
    // the answer must not reach a caption, the log or a replay before it has been counted
    for (let i = from; i < events.length; i++) events[i] = { ...events[i]!, quiet: true } as CribEvent;
  }
  dealInto(s, s.dealNo + 1, first);
  events.push({ t: 'deal', no: s.dealNo, dealer: s.dealer });
}

/** Neither seat can add a card: `last` laid the last one. */
function finishCount(s: CribState, events: CribEvent[], last: Seat): void {
  const empty = s.hand[0].length + s.hand[1].length === 0;
  if (award(s, events, last, 1, empty ? 'last' : 'go')) return;
  resetCount(s, events, last);
}

function resetCount(s: CribState, events: CribEvent[], last: Seat): void {
  s.from = s.pile.length;
  s.goBy = null;
  if (s.hand[0].length + s.hand[1].length === 0) {
    s.turn = null;
    countHands(s, events);
    return;
  }
  events.push({ t: 'reset' });
  const other = otherSeat(last);
  s.turn = s.hand[other].length ? other : last;
}

const refuse = (line: string): never => {
  throw new IllegalMoveError(line);
};

const dueInToss = (s: CribState, seat: Seat): boolean => s.owes[seat] || s.laid[seat].length === 0;

function toMove(s: CribState): ToMove {
  if (s.over) return null;
  if (s.phase === 'play') return s.turn;
  const due = ([0, 1] as const).filter((seat) => dueInToss(s, seat));
  return due.length === 2 ? 'both' : due[0]!;
}

function legalMoves(s: CribState, seat: Seat): CribMove[] {
  if (s.over) return [];
  if (s.phase === 'toss') {
    if (s.owes[seat]) return Array.from({ length: s.show!.max[seat] + 1 }, (_, found) => ({ t: 'count', found }));
    return s.laid[seat].length ? [] : SLOTS.map(([i, j]) => ({ t: 'crib', slots: [i, j] }));
  }
  if (s.turn !== seat) return [];
  const cards = s.hand[seat].filter((c) => fits(s, c));
  return cards.length ? cards.map((card) => ({ t: 'play', card })) : [{ t: 'go' }];
}

function explainIllegal(s: CribState, attempt: unknown, seat: Seat): string | null {
  if (s.over) return WHY.over;
  const m = attempt as CribMove;
  if (m.t === 'crib') return s.phase === 'toss' && !s.owes[seat] && !s.laid[seat].length ? WHY.two : WHY.notYet;
  if (m.t === 'count') return s.phase === 'toss' && s.owes[seat] ? WHY.count : WHY.notYet;
  if (s.phase !== 'play' || s.turn !== seat) return WHY.notYet;
  if (m.t === 'go') return WHY.stillFits;
  if (!s.hand[seat].includes(m.card)) return WHY.notHeld;
  return fill(WHY.over31, { n: currentCount(s) + pipValue(m.card) });
}

const sameMove = (a: CribMove, b: CribMove): boolean => encode(a) === encode(b);

function apply(before: CribState, m: CribMove, seat: Seat): { state: CribState; events: CribEvent[] } {
  if (!legalMoves(before, seat).some((x) => x.t === m.t && sameMove(x, m))) refuse(explainIllegal(before, m, seat) ?? WHY.notYet);
  const s = copy(before);
  const events: CribEvent[] = [];
  const other = otherSeat(seat);

  if (m.t === 'count') {
    s.owes[seat] = false;
    events.push({ t: 'counted', seat, found: m.found, of: s.show!.max[seat] });
  } else if (m.t === 'crib') {
    s.laid[seat] = m.slots.map((i) => s.hand[seat][i]!);
    s.hand[seat] = s.hand[seat].filter((_, i) => !m.slots.includes(i));
    s.kept[seat] = [...s.hand[seat]];
    events.push({ t: 'laid', seat });
    if (s.laid[other].length) {
      s.phase = 'play';
      s.turned = true;
      s.turn = nonDealer(s);
      events.push({ t: 'cut', card: s.cut });
      if (rankOf(s.cut) === 11) award(s, events, s.dealer, 2, 'heels');
    }
  } else if (m.t === 'go') {
    s.goBy = seat;
    events.push({ t: 'go', seat });
    if (s.hand[other].some((c) => fits(s, c))) s.turn = other;
    else finishCount(s, events, other);
  } else {
    s.hand[seat] = removeCards(s.hand[seat], [m.card]);
    s.pile.push({ c: m.card, by: seat });
    const p = pegPoints(currentCards(s));
    events.push({ t: 'play', seat, card: m.card, count: p.count });
    const won =
      award(s, events, seat, p.fifteen, '15') || award(s, events, seat, p.thirtyOne, '31') || award(s, events, seat, p.pair, 'pair') ||
      award(s, events, seat, p.run, 'run');
    if (won) return { state: s, events };
    if (p.count === LIMIT) resetCount(s, events, seat);
    else if (s.hand[other].length && s.goBy === null) s.turn = other;
    else if (s.hand[seat].some((c) => fits(s, c))) s.turn = seat;
    else finishCount(s, events, seat);
  }
  return { state: s, events };
}

// ---- hiding ------------------------------------------------------------------------------------------------

function viewFor(s: CribState, viewer: Seat | 'spectator'): CribState {
  const v = copy(s);
  v.viewer = viewer === 'spectator' ? 2 : viewer;
  if (s.over) return v;
  for (const seat of [0, 1] as const) {
    if (seat === viewer) continue;
    v.hand[seat] = maskZone(s.hand[seat], false);
    v.kept[seat] = maskZone(s.kept[seat], false);
    v.laid[seat] = maskZone(s.laid[seat], false);
  }
  if (!s.turned) v.cut = HIDDEN;
  v.cur = { seed: '', n: 0 };
  const uncounted = viewer === 'spectator' ? s.owes[0] || s.owes[1] : s.owes[viewer];
  if (uncounted && v.show) {
    v.scores = [...v.show.before];
    v.tally = copy(v.show.tallyBefore);
    for (const part of v.show.parts) part.pts = HIDDEN;
  }
  return v;
}

// ---- words and codes ---------------------------------------------------------------------------------------

function describe(e: CribEvent, names: [string, string]): string {
  const N = e.seat === undefined ? '' : names[e.seat];
  switch (e.t) {
    case 'deal': return fill(LOG.deal, { n: e.no, N: possessive(names[e.dealer]) });
    case 'laid': return fill(LOG.laid, { N });
    case 'cut': return fill(LOG.cut, { C: cardShort(e.card) });
    case 'play': return fill(LOG.play, { N, C: cardShort(e.card), n: e.count });
    case 'go': return fill(LOG.go, { N });
    case 'reset': return LOG.reset;
    case 'counted': return fill(LOG.counted, { N, n: e.found, k: e.of });
    case 'show': {
      if (e.quiet) return fill(e.kind === 'crib' ? LOG.show.quietCrib : LOG.show.quietHand, { N: possessive(N) });
      return fill(LOG.show[e.kind], { N: possessive(N), n: e.pts || LOG.show.nothing });
    }
    case 'score': {
      const words = { N, n: e.pts, k: numberWord(e.full) };
      if (e.why === 'pair') return fill(LOG.score.pair[e.full as 2 | 6 | 12], words);
      if (e.why === 'hand' || e.why === 'crib') return fill(LOG.score.counted, { n: e.at });
      return fill(LOG.score[e.why], words);
    }
  }
}

function encode(m: CribMove): string {
  if (m.t === 'crib') return `c:${m.slots[0]}${m.slots[1]}`;
  if (m.t === 'play') return `p:${cardCode(m.card)}`;
  return m.t === 'go' ? 'g' : `n:${m.found}`;
}

function decode(code: string): CribMove {
  if (code === 'g') return { t: 'go' };
  const crib = /^c:([0-5])([0-5])$/.exec(code);
  if (crib && crib[1]! < crib[2]!) return { t: 'crib', slots: [Number(crib[1]), Number(crib[2])] };
  const count = /^n:(\d{1,2})$/.exec(code);
  if (count) return { t: 'count', found: Number(count[1]) };
  const play = /^p:([A2-9TJQK][SHDC])$/.exec(code);
  if (play) return { t: 'play', card: parseCards(play[1]!)[0]! };
  throw new Error(`not a cribbage move: ${code}`);
}

function setup(rules: CribRules, seed: SeedCursor, ctx: { firstSeat: Seat; headStart?: HeadStart }): CribState {
  const head: [number, number] = [0, 0];
  if (ctx.headStart) head[ctx.headStart.forSeat] = headStartPoints(rules.target);
  const s: CribState = {
    v: 1, rules: { target: rules.target, countIt: rules.countIt }, cur: { seed: seed.seed, n: seed.n }, viewer: -1, dealNo: 0, dealer: ctx.firstSeat, phase: 'toss', turn: null,
    hand: [[], []], kept: [[], []], laid: [[], []], cut: HIDDEN, turned: false, pile: [], from: 0, goBy: null,
    scores: [...head], head, tally: [noTally(), noTally()], pegged: [0, 0], show: null, owes: [false, false], over: null,
  };
  dealInto(s, 1, ctx.firstSeat);
  return s;
}

export const game: TableGame<CribState, CribMove, CribEvent, CribRules> = {
  id: 'table-cribbage',
  version: 1,
  setup,
  toMove,
  legalMoves,
  apply,
  outcome: (s): Outcome | null =>
    s.over && { kind: 'win', winner: s.over.winner, reason: s.over.reason, margin: s.rules.target - s.scores[otherSeat(s.over.winner)] },
  // while anybody still has a count to do, the open copy of the score must not give it away
  scores: (s) => (s.viewer === -1 && s.show && (s.owes[0] || s.owes[1]) ? [...s.show.before] : [...s.scores]),
  viewFor,
  eventFor: (e) => (e.t === 'score' && e.quiet ? null : e),
  // one rule for every move, live or apart: lift, see the button, press it
  reveals: () => true,
  // a middle card that happens to be the only one that fits is NOT forced: playing it would tell the other side so
  forced(s, seat) {
    if (s.over || s.phase !== 'play' || s.turn !== seat) return null;
    const moves = legalMoves(s, seat);
    return moves[0]!.t === 'go' || s.hand[seat].length === 1 ? moves[0]! : null;
  },
  explainIllegal,
  describe,
  encode,
  decode,
};
