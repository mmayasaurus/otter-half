// Crazy Eights, the whole game as pure functions. No React, no clock, no dice of its own: this file also runs in the Tide's worker.
import { HIDDEN, IllegalMoveError, fork, otherSeat } from '@/kits/table-core-kit';
import type { Applied, Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { SUITS, cardCode, deal, drawTop, freshDeck, maskZone, parseCards, rankOf, recycle, removeCards, suitOf, topOf } from '@/kits/table-cards-kit';
import type { CardId, Suit } from '@/kits/table-cards-kit';
import { WHY, describeEvent } from './content';

export interface CrazyRules {
  length: 'single' | '50' | '100';
  /** v1: always 'three'. */
  draw: 'three' | 'one' | 'until';
  /** v1: always false. */
  actions: boolean;
}
export const CLASSIC: CrazyRules = { length: '100', draw: 'three', actions: false };

export const HAND_SIZE = 7;
export const MAX_DRAWS = 3;
export const MAX_RESHUFFLES = 2;
export const DRY_PASSES_TO_STOP = 2;
export const MAX_HANDS = 12;

export interface HandResult {
  /** 1-based. */
  hand: number;
  /** null: a tied count. */
  winner: Seat | null;
  why: 'out' | 'count';
  points: number;
  /** The card the winner went out on. */
  last: CardId | null;
  /** What each seat still held. */
  left: [CardId[], CardId[]];
  /** Cards each seat drew in this hand. */
  drew: [number, number];
  reshuffles: number;
}

export interface CrazyState {
  rules: CrazyRules;
  /** From `setup`; never advanced, so each hand's shuffle depends only on the match and the hand's number. */
  root: SeedCursor;
  /** This hand's stream. */
  cur: SeedCursor;
  phase: 'play' | 'between' | 'over';
  handNo: number;
  starter: Seat;
  /** In 'between': who deals. */
  turn: Seat;
  /** In the order received; the View sorts. */
  hands: [CardId[], CardId[]];
  /** The top is the last element, here and in `pile`. */
  stock: CardId[];
  pile: CardId[];
  /** The suit to follow. */
  suit: Suit;
  /** The top card is an eight and `suit` was chosen. */
  named: boolean;
  /** Who chose it. */
  namedBy: Seat | null;
  /** Draws in the current turn. */
  drawn: number;
  dryPasses: number;
  /** In this hand. */
  reshuffles: number;
  /** The suit in force when that seat last began to draw, until it can follow that suit again. */
  wants: [Suit | null, Suit | null];
  /** In this hand. */
  drew: [number, number];
  /** Eights received in the whole match; -1 for a seat the viewer may not know about. */
  eights: [number, number];
  /** Later: pending twos. Always 0. */
  owed: number;
  scores: [number, number];
  log: HandResult[];
}

export type CrazyMove =
  /** `suit` exactly when the card is an eight and not my last card. */
  | { t: 'play'; card: CardId; suit?: Suit }
  | { t: 'draw' }
  | { t: 'pass' }
  /** Deal the next hand. */
  | { t: 'next' };

interface Base extends TableEvent {
  t: string;
}
export type CrazyEvent =
  | (Base & { t: 'play'; seat: Seat; card: CardId; suit: Suit | null; left: number })
  | (Base & { t: 'last'; seat: Seat })
  | (Base & { t: 'reshuffle'; count: number; times: number })
  | (Base & { t: 'draw'; seat: Seat; nth: number; stock: number; secret?: { card: CardId } })
  | (Base & { t: 'pass'; seat: Seat; dry: boolean })
  | (Base & { t: 'hand'; hand: number; winner: Seat | null; why: 'out' | 'count'; points: number; left: [CardId[], CardId[]]; scores: [number, number] })
  | (Base & { t: 'deal'; hand: number; starter: Seat; start: CardId; buried: number });

// ---- the parts of a turn ---------------------------------------------------------------------------------------

export const isEight = (card: CardId): boolean => rankOf(card) === 8;
const countEights = (cards: CardId[]): number => cards.filter(isEight).length;

export function points(card: CardId): number {
  const rank = rankOf(card);
  return rank === 8 ? 50 : Math.min(rank, 10);
}
export const total = (cards: readonly CardId[]): number => cards.reduce((sum, c) => sum + points(c), 0);

export function fits(s: Pick<CrazyState, 'pile' | 'suit' | 'named'>, card: CardId): boolean {
  if (isEight(card) || suitOf(card) === s.suit) return true;
  const top = topOf(s.pile);
  return !s.named && top !== undefined && rankOf(card) === rankOf(top);
}

/** Is there anything left to draw, now or after a reshuffle? */
export const canDraw = (s: Pick<CrazyState, 'stock' | 'pile' | 'reshuffles'>): boolean =>
  s.stock.length > 0 || (s.pile.length > 1 && s.reshuffles < MAX_RESHUFFLES);

export const target = (rules: CrazyRules): number | null => (rules.length === 'single' ? null : Number(rules.length));

export function legalMoves(s: CrazyState, seat: Seat): CrazyMove[] {
  if (s.phase === 'over' || seat !== s.turn) return [];
  if (s.phase === 'between') return [{ t: 'next' }];
  const hand = s.hands[seat];
  const moves: CrazyMove[] = [];
  for (const card of [...hand].sort((a, b) => a - b)) {
    if (!fits(s, card)) continue;
    if (isEight(card) && hand.length > 1) for (const suit of SUITS) moves.push({ t: 'play', card, suit });
    else moves.push({ t: 'play', card });
  }
  if (s.drawn < MAX_DRAWS && canDraw(s)) moves.push({ t: 'draw' });
  else if (s.drawn > 0 || moves.length === 0) moves.push({ t: 'pass' });
  return moves;
}

const sameMove = (a: CrazyMove, b: CrazyMove): boolean =>
  a.t === b.t && (a.t !== 'play' || b.t !== 'play' || (a.card === b.card && a.suit === b.suit));

// ---- dealing and ending a hand ---------------------------------------------------------------------------------

function dealHand(s: CrazyState, handNo: number, starter: Seat): { state: CrazyState; start: CardId; buried: number } {
  const dealt = deal(fork(s.root, `hand${handNo}`), freshDeck(), [HAND_SIZE, HAND_SIZE]);
  const first = dealt.hands[0]!;
  const second = dealt.hands[1]!;
  const hands: [CardId[], CardId[]] = starter === 0 ? [first, second] : [second, first];
  const stock = dealt.stock;
  let buried = 0;
  while (isEight(topOf(stock)!)) {
    const eight = stock.pop()!;
    stock.splice(Math.floor(stock.length / 2), 0, eight);
    buried += 1;
  }
  const start = stock.pop()!;
  return {
    start, buried,
    state: {
      ...s, cur: dealt.cur, phase: 'play', handNo, starter, turn: starter, hands, stock, pile: [start], suit: suitOf(start),
      named: false, namedBy: null, drawn: 0, dryPasses: 0, reshuffles: 0, wants: [null, null], drew: [0, 0],
      eights: [s.eights[0] + countEights(hands[0]), s.eights[1] + countEights(hands[1])],
    },
  };
}

function setup(rules: CrazyRules, seed: SeedCursor, ctx: { firstSeat: Seat }): CrazyState {
  const root = { seed: seed.seed, n: seed.n };
  const blank: CrazyState = {
    rules: { ...CLASSIC, ...rules }, root, cur: root, phase: 'play', handNo: 0, starter: ctx.firstSeat, turn: ctx.firstSeat, hands: [[], []],
    stock: [], pile: [], suit: 'spades', named: false, namedBy: null, drawn: 0, dryPasses: 0, reshuffles: 0, wants: [null, null], drew: [0, 0],
    eights: [0, 0], owed: 0, scores: [0, 0], log: [],
  };
  return dealHand(blank, 1, ctx.firstSeat).state;
}

function endHand(s: CrazyState, winner: Seat | null, why: 'out' | 'count', gained: number, last: CardId | null): Applied<CrazyState, CrazyEvent> {
  const scores: [number, number] = [s.scores[0], s.scores[1]];
  if (winner !== null) scores[winner] += gained;
  const left: [CardId[], CardId[]] = [[...s.hands[0]], [...s.hands[1]]];
  const result: HandResult = { hand: s.handNo, winner, why, points: gained, last, left, drew: [s.drew[0], s.drew[1]], reshuffles: s.reshuffles };
  const goal = target(s.rules);
  const over = goal === null || Math.max(...scores) >= goal || s.handNo >= MAX_HANDS;
  return {
    state: {
      ...s, phase: over ? 'over' : 'between', turn: otherSeat(winner ?? s.starter), drawn: 0, dryPasses: 0, scores, log: [...s.log, result],
    },
    events: [{ t: 'hand', hand: s.handNo, winner, why, points: gained, left, scores }],
  };
}

// ---- one move --------------------------------------------------------------------------------------------------

function play(s: CrazyState, m: CrazyMove & { t: 'play' }, seat: Seat): Applied<CrazyState, CrazyEvent> {
  const mine = removeCards(s.hands[seat], [m.card]);
  const hands: [CardId[], CardId[]] = seat === 0 ? [mine, s.hands[1]] : [s.hands[0], mine];
  const suit = m.suit ?? suitOf(m.card);
  const named = m.suit !== undefined;
  const wants: CrazyState['wants'] = [s.wants[0], s.wants[1]];
  if (wants[seat] === suit) wants[seat] = null;
  const next: CrazyState = {
    ...s, hands, pile: [...s.pile, m.card], suit, named, namedBy: named ? seat : null, wants, drawn: 0, dryPasses: 0, turn: otherSeat(seat),
  };
  const events: CrazyEvent[] = [{ t: 'play', seat, card: m.card, suit: m.suit ?? null, left: mine.length }];
  if (mine.length > 0) return { state: next, events: mine.length === 1 ? [...events, { t: 'last', seat }] : events };
  const end = endHand(next, seat, 'out', total(hands[otherSeat(seat)]), m.card);
  return { state: end.state, events: [...events, ...end.events] };
}

function draw(s: CrazyState, seat: Seat): Applied<CrazyState, CrazyEvent> {
  const events: CrazyEvent[] = [];
  let { stock, pile, cur, reshuffles } = s;
  if (stock.length === 0) {
    const fresh = recycle(cur, pile);
    ({ stock, cur } = fresh);
    pile = fresh.discard;
    reshuffles += 1;
    events.push({ t: 'reshuffle', count: stock.length, times: reshuffles });
  }
  const { drawn, rest } = drawTop(stock);
  const card = drawn[0]!;
  const nth = s.drawn + 1;
  const wants: CrazyState['wants'] = [s.wants[0], s.wants[1]];
  if (s.drawn === 0) wants[seat] = s.suit;
  const hands: [CardId[], CardId[]] = [s.hands[0], s.hands[1]];
  hands[seat] = [...hands[seat], card];
  const drew: [number, number] = [s.drew[0], s.drew[1]];
  drew[seat] += 1;
  const eights: [number, number] = [s.eights[0], s.eights[1]];
  if (isEight(card)) eights[seat] += 1;
  events.push({ t: 'draw', seat, nth, stock: rest.length, secret: { card } });
  return { state: { ...s, stock: rest, pile, cur, reshuffles, wants, hands, drew, eights, drawn: nth }, events };
}

function pass(s: CrazyState, seat: Seat): Applied<CrazyState, CrazyEvent> {
  const dry = s.drawn === 0;
  const dryPasses = dry ? s.dryPasses + 1 : 0;
  const passed: CrazyEvent = { t: 'pass', seat, dry };
  const next: CrazyState = { ...s, drawn: 0, dryPasses, turn: otherSeat(seat) };
  if (dryPasses < DRY_PASSES_TO_STOP) return { state: next, events: [passed] };
  const gap = total(s.hands[0]) - total(s.hands[1]);
  const end = endHand(next, gap === 0 ? null : gap < 0 ? 0 : 1, 'count', Math.abs(gap), null);
  return { state: end.state, events: [passed, ...end.events] };
}

function apply(s: CrazyState, m: CrazyMove, seat: Seat): Applied<CrazyState, CrazyEvent> {
  if (!legalMoves(s, seat).some((x) => sameMove(x, m))) throw new IllegalMoveError(explainIllegal(s, m, seat));
  if (m.t === 'play') return play(s, m, seat);
  if (m.t === 'draw') return draw(s, seat);
  if (m.t === 'pass') return pass(s, seat);
  const { state, start, buried } = dealHand(s, s.handNo + 1, s.turn);
  return { state, events: [{ t: 'deal', hand: state.handNo, starter: state.starter, start, buried }] };
}

// ---- the rest of the contract ----------------------------------------------------------------------------------

function outcome(s: CrazyState): Outcome | null {
  if (s.phase !== 'over') return null;
  const [a, b] = s.scores;
  if (a === b) return { kind: 'draw', reason: 'level on points' };
  const goal = target(s.rules);
  const why = s.log[s.log.length - 1]?.why;
  const reason =
    goal === null ? (why === 'count' ? 'had the lighter hand' : 'went out first')
      : Math.max(a, b) >= goal ? `first to ${goal}` : 'ahead after twelve hands';
  return { kind: 'win', winner: a > b ? 0 : 1, reason, margin: Math.abs(a - b) };
}

export function viewFor(s: CrazyState, seat: Seat | 'spectator'): CrazyState {
  const open = s.phase === 'over';
  const sees = (owner: Seat): boolean => open || seat === owner;
  return {
    ...s,
    hands: [maskZone(s.hands[0], sees(0)), maskZone(s.hands[1], sees(1))],
    stock: maskZone(s.stock, open),
    eights: [sees(0) ? s.eights[0] : HIDDEN, sees(1) ? s.eights[1] : HIDDEN],
  };
}

/** A draw shows a card, a last card and a pass can show the other hand, a deal shows seven. Any other play shows its owner nothing new. */
function reveals(s: CrazyState, m: CrazyMove): boolean {
  return m.t !== 'play' || s.hands[s.turn].length === 1;
}

/** The pass, when nothing else is left. Never a draw and never a card: those are for the player to do. */
function forced(s: CrazyState, seat: Seat): CrazyMove | null {
  const moves = legalMoves(s, seat);
  return moves.length === 1 && moves[0]!.t === 'pass' ? moves[0]! : null;
}

/** Why a move is refused, as a friendly line. With `names` it says who named the suit. */
export function explainIllegal(s: CrazyState, attempt: unknown, seat: Seat, names?: [string, string]): string {
  if (s.phase !== 'play' || seat !== s.turn || typeof attempt !== 'object' || attempt === null) return WHY.other;
  const m = attempt as Partial<CrazyMove>;
  if (m.t === 'draw') return s.drawn >= MAX_DRAWS ? WHY.threeDrawn : canDraw(s) ? WHY.other : WHY.dry;
  if (m.t === 'pass') return s.drawn < MAX_DRAWS && canDraw(s) ? WHY.canDraw : WHY.mustPlay;
  if (m.t !== 'play' || typeof m.card !== 'number' || !s.hands[seat].includes(m.card) || m.card === HIDDEN) return WHY.other;
  if (fits(s, m.card)) return isEight(m.card) && m.suit === undefined ? WHY.nameSuit : WHY.other;
  if (!s.named) return WHY.noFit(m.card, s.suit, topOf(s.pile)!);
  if (s.namedBy === seat) return WHY.asked('You', s.suit);
  return names && s.namedBy !== null ? WHY.asked(names[s.namedBy], s.suit) : WHY.askedByNobody(s.suit);
}

const SUIT_LETTER: Record<Suit, string> = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' };

export function encode(m: CrazyMove): string {
  if (m.t === 'play') return `p:${cardCode(m.card)}${m.suit ? `>${SUIT_LETTER[m.suit]}` : ''}`;
  return m.t === 'draw' ? 'd' : m.t === 'pass' ? 'x' : 'n';
}

export function decode(text: string): CrazyMove {
  if (text === 'd') return { t: 'draw' };
  if (text === 'x') return { t: 'pass' };
  if (text === 'n') return { t: 'next' };
  const m = /^p:([A2-9TJQK][SHDC])(?:>([SHDC]))?$/.exec(text);
  if (!m) throw new SyntaxError(`not a Crazy Eights move: "${text}"`);
  const card = parseCards(m[1]!)[0]!;
  const suit = SUITS.find((x) => SUIT_LETTER[x] === m[2]);
  return suit ? { t: 'play', card, suit } : { t: 'play', card };
}

export const game: TableGame<CrazyState, CrazyMove, CrazyEvent, CrazyRules> = {
  id: 'table-crazy-eights',
  version: 1,
  setup,
  toMove: (s) => (s.phase === 'over' ? null : s.turn),
  legalMoves,
  apply,
  outcome,
  scores: (s) => [s.scores[0], s.scores[1]],
  viewFor,
  reveals,
  forced,
  explainIllegal,
  describe: describeEvent,
  encode,
  decode,
};
