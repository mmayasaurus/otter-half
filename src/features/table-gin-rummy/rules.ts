// Gin Rummy as a pure engine (spec section 4). The state holds everything: hands, stock, the pile and every finished hand.
import { HIDDEN, IllegalMoveError, fork, nextInt, otherSeat } from '@/kits/table-core-kit';
import type { Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';
import { cardCode, cardShort, deal, drawTop, freshDeck, maskZone, meldKind, parseCards, pipValue, removeCards, topOf } from '@/kits/table-cards-kit';
import type { CardId } from '@/kits/table-cards-kit';
import { HEADLINES, LOG, WHY } from './content';
import { best, resolveShowdown, totalOf, type How } from './showdown';

// ---- shapes --------------------------------------------------------------------------------------------------

export interface GinRules {
  target: 1 | 50 | 100 | 150;
  ginBonus: 20 | 25;
  undercut: 10 | 20 | 25;
  upcard: 'offer' | 'open';
}
export const CLASSIC: GinRules = { target: 100, ginBonus: 25, undercut: 25, upcard: 'offer' };

export type Phase = 'offer' | 'draw' | 'shed' | 'over';

export interface Tally {
  /** Unmatched points of every deal added up, and how many deals that was. */
  open: number;
  deals: number;
  draws: number;
  helped: number;
}

export interface HandLine {
  no: number;
  how: How | 'void';
  by: Seat | null;
  to: Seat | null;
  points: number;
}

export interface Showdown {
  no: number;
  how: How;
  /** Who knocked, and who scored. */
  by: Seat;
  to: Seat;
  /** By seat, as laid down, before lay-offs. */
  melds: [CardId[][], CardId[][]];
  loose: [CardId[], CardId[]];
  /** The other player's cards onto `melds[by]`, in order. */
  laid: { card: CardId; meld: number }[];
  /** By seat, after lay-offs. */
  left: [number, number];
  diff: number;
  bonus: number;
  mult: 1 | 2;
  points: number;
  /** Scores before this hand. */
  before: [number, number];
}

export interface GinState {
  rules: GinRules;
  /** Never moves on: deal n always comes from fork(base, 'deal-n'). */
  base: SeedCursor;
  no: number;
  dealer: Seat;
  turn: Seat;
  phase: Phase;
  passes: 0 | 1 | 2;
  /** Cards let go in this hand. */
  turns: number;
  hands: [CardId[], CardId[]];
  /** The last card is the top one, here and in `discard`. */
  stock: CardId[];
  discard: CardId[];
  /** Taken from the pile this turn: it may not go straight back. */
  took: CardId | null;
  /** Taken from the pile and still in that hand. */
  picked: [CardId[], CardId[]];
  limit: number;
  mult: 1 | 2;
  score: [number, number];
  lines: HandLine[];
  last: Showdown | null;
  tally: [Tally, Tally];
  end: { winner: Seat | null; reason: 'target' | 'worn-deck' } | null;
}

export type GinMove =
  | { t: 'pass' }
  | { t: 'take' }
  | { t: 'draw' }
  | { t: 'discard'; card: CardId }
  | { t: 'knock'; card: CardId; melds?: CardId[][] };

export type GinEvent = TableEvent & (
  | { t: 'pass'; seat: Seat }
  | { t: 'take'; seat: Seat; card: CardId }
  | { t: 'draw'; seat: Seat; left: number; secret?: { card: CardId } }
  | { t: 'discard'; seat: Seat; card: CardId }
  | { t: 'knock'; seat: Seat; card: CardId; gin: boolean; total: number }
  | { t: 'show'; show: Showdown }
  | { t: 'score'; seat: Seat; how: How; points: number; score: [number, number] }
  | { t: 'void'; no: number }
  | { t: 'deal'; no: number; dealer: Seat; up: CardId }
  | { t: 'over'; winner: Seat | null; score: [number, number]; reason: 'target' | 'worn-deck' }
);

// ---- numbers -------------------------------------------------------------------------------------------------

export const KNOCK_LIMIT = 10;
/** Neither is likely to be met by people; together they make every match end. */
export const MAX_DEALS = 24;
export const MAX_TURNS = 60;
/** With this few cards in the stock after a turn, the hand is washed out. */
export const LAST_CARDS = 2;
export const HEAD_START = 20;

// ---- small readers (the View and the Tide use them too) ------------------------------------------------------

export const without = (hand: readonly CardId[], card: CardId): CardId[] => hand.filter((c) => c !== card);
/** The unmatched total once `card` is gone. */
export const leaves = (hand: readonly CardId[], card: CardId): number => best(without(hand, card)).total;
const isHiddenHand = (hand: readonly CardId[]): boolean => hand.includes(HIDDEN);
/** After two passes the first player must turn over the stock. */
export const mayTake = (s: GinState): boolean => s.phase === 'offer' || (s.phase === 'draw' && !(s.passes === 2 && s.turns === 0));
/** The cards that may be let go now. */
export const shedable = (s: GinState, seat: Seat): CardId[] => s.hands[seat].filter((c) => c !== s.took);

export type Knock = Extract<GinMove, { t: 'knock' }>;

/** Knocks open to a seat: the lowest total first, then the most expensive card to let go, then by card. */
export function knockOptions(s: GinState, seat: Seat): Knock[] {
  if (s.phase !== 'shed' || s.turn !== seat || isHiddenHand(s.hands[seat])) return [];
  return shedable(s, seat)
    .map((card) => ({ card, total: leaves(s.hands[seat], card) }))
    .filter((o) => o.total <= s.limit)
    .sort((a, b) => a.total - b.total || pipValue(b.card) - pipValue(a.card) || a.card - b.card)
    .map(({ card }) => ({ t: 'knock', card }));
}

/** The same line on both phones, for hand `no`. */
export function headline(s: Pick<GinState, 'base'>, no: number, how: How | 'void', names: readonly [string, string], to: Seat | null): string {
  const lines = HEADLINES[how];
  const line = lines[nextInt(fork(s.base, `line-${no}`), lines.length)[0]]!;
  return to === null ? line : line.replaceAll('{w}', names[to]).replaceAll('{l}', names[otherSeat(to)]);
}

// ---- dealing -------------------------------------------------------------------------------------------------

function dealHand(s: GinState, no: number, dealer: Seat): GinState {
  const first = otherSeat(dealer);
  const dealt = deal(fork(s.base, `deal-${no}`), freshDeck(), [10, 10]);
  const { drawn, rest } = drawTop(dealt.stock);
  const hands: [CardId[], CardId[]] = first === 0 ? [dealt.hands[0]!, dealt.hands[1]!] : [dealt.hands[1]!, dealt.hands[0]!];
  const tally = s.tally.map((t, seat) => ({ ...t, open: t.open + best(hands[seat as Seat]).total, deals: t.deals + 1 })) as [Tally, Tally];
  return {
    ...s, no, dealer, turn: first, phase: s.rules.upcard === 'open' ? 'draw' : 'offer', passes: 0, turns: 0,
    hands, stock: rest, discard: drawn, took: null, picked: [[], []], tally,
  };
}

const dealEvent = (s: GinState): GinEvent => ({ t: 'deal', no: s.no, dealer: s.dealer, up: s.discard[0]! });

// ---- one move ------------------------------------------------------------------------------------------------

/** Groups that really are melds, made of cards from `rest`, none used twice. */
function meldsFit(melds: CardId[][], rest: readonly CardId[]): boolean {
  const used = melds.flat();
  return new Set(used).size === used.length && used.every((c) => rest.includes(c)) && melds.every((m) => meldKind(m) !== null);
}

/** Why this seat may not do that now, or null when it may. */
function problem(s: GinState, m: GinMove, seat: Seat): string | null {
  if (s.end) return WHY.over;
  if (s.turn !== seat) return WHY.notYourGo;
  if (m.t === 'pass') return s.phase === 'offer' ? null : s.phase === 'shed' ? WHY.drawnAlready : WHY.noPass;
  if (m.t === 'take' || m.t === 'draw') {
    if (s.phase === 'shed') return WHY.drawnAlready;
    if (m.t === 'draw') return s.phase === 'offer' ? WHY.onOffer : null;
    return mayTake(s) ? null : WHY.passedOn;
  }
  if (m.t !== 'discard' && m.t !== 'knock') return WHY.notHeld;
  if (s.phase !== 'shed') return WHY.drawFirst;
  if (!s.hands[seat].includes(m.card)) return WHY.notHeld;
  if (m.card === s.took) return WHY.justTook;
  if (m.t === 'discard') return null;
  const rest = without(s.hands[seat], m.card);
  if (m.melds && !meldsFit(m.melds, rest)) return WHY.badMelds;
  const total = m.melds ? totalOf(removeCards(rest, m.melds.flat())) : best(rest).total;
  return total <= s.limit ? null : WHY.tooHigh(total);
}

const pair = <T>(seat: Seat, mine: T, theirs: T): [T, T] => (seat === 0 ? [mine, theirs] : [theirs, mine]);
const withSeat = <T>(both: readonly [T, T], seat: Seat, value: T): [T, T] => pair(seat, value, both[otherSeat(seat)]);

function letGo(s: GinState, card: CardId, seat: Seat): GinState {
  return {
    ...s, hands: withSeat(s.hands, seat, without(s.hands[seat], card)), picked: withSeat(s.picked, seat, without(s.picked[seat], card)),
    discard: [...s.discard, card], took: null, turns: s.turns + 1,
  };
}

/** Play is over for hand `s.no`: the match ends, or `dealer` deals the next one. */
function afterHand(s: GinState, scorer: Seat | null, dealer: Seat, events: GinEvent[]): { state: GinState; events: GinEvent[] } {
  const [a, b] = s.score;
  const end: GinState['end'] =
    scorer !== null && s.score[scorer] >= s.rules.target ? { winner: scorer, reason: 'target' }
    : s.no >= MAX_DEALS ? { winner: a === b ? null : a > b ? 0 : 1, reason: 'worn-deck' }
    : null;
  if (end) return { state: { ...s, phase: 'over', end }, events: [...events, { t: 'over', winner: end.winner, score: s.score, reason: end.reason }] };
  const state = dealHand(s, s.no + 1, dealer);
  return { state, events: [...events, dealEvent(state)] };
}

function knock(s: GinState, m: Knock, seat: Seat): { state: GinState; events: GinEvent[] } {
  const other = otherSeat(seat);
  const down = letGo(s, m.card, seat);
  const r = resolveShowdown(down.hands[seat], down.hands[other], m.melds ?? best(down.hands[seat]).melds, s.rules, s.mult);
  const to = r.how === 'undercut' ? other : seat;
  const show: Showdown = {
    no: s.no, how: r.how, by: seat, to, melds: pair(seat, r.meldsK, r.meldsD), loose: pair(seat, r.looseK, r.looseD), laid: r.laid,
    left: pair(seat, r.leftK, r.leftD), diff: r.diff, bonus: r.bonus, mult: s.mult, points: r.points, before: s.score,
  };
  const score = withSeat(s.score, to, s.score[to] + r.points);
  const state: GinState = { ...down, score, last: show, lines: [...s.lines, { no: s.no, how: r.how, by: seat, to, points: r.points }] };
  return afterHand(state, to, to, [
    { t: 'knock', seat, card: m.card, gin: r.how === 'gin', total: r.leftK },
    { t: 'show', show },
    { t: 'score', seat: to, how: r.how, points: r.points, score },
  ]);
}

function apply(s: GinState, m: GinMove, seat: Seat): { state: GinState; events: GinEvent[] } {
  const no = problem(s, m, seat);
  if (no) throw new IllegalMoveError(no);
  const other = otherSeat(seat);
  switch (m.t) {
    case 'pass': {
      const passes = s.passes === 0 ? 1 : 2;
      return { state: { ...s, passes, turn: other, phase: passes === 2 ? 'draw' : 'offer' }, events: [{ t: 'pass', seat }] };
    }
    case 'take': {
      const card = topOf(s.discard)!;
      const state: GinState = {
        ...s, hands: withSeat(s.hands, seat, [...s.hands[seat], card]), discard: s.discard.slice(0, -1), took: card,
        picked: withSeat(s.picked, seat, [...s.picked[seat], card]), phase: 'shed',
      };
      return { state, events: [{ t: 'take', seat, card }] };
    }
    case 'draw': {
      const { drawn, rest } = drawTop(s.stock);
      const card = drawn[0]!;
      const hand = [...s.hands[seat], card];
      const helped = Math.min(...hand.map((c) => leaves(hand, c))) < best(s.hands[seat]).total;
      const t = s.tally[seat];
      const tally = withSeat(s.tally, seat, { ...t, draws: t.draws + 1, helped: t.helped + (helped ? 1 : 0) });
      return {
        state: { ...s, hands: withSeat(s.hands, seat, hand), stock: rest, took: null, phase: 'shed', tally },
        events: [{ t: 'draw', seat, left: rest.length, secret: { card } }],
      };
    }
    case 'discard': {
      const state = letGo(s, m.card, seat);
      const event: GinEvent = { t: 'discard', seat, card: m.card };
      if (state.stock.length > LAST_CARDS && state.turns < MAX_TURNS) return { state: { ...state, turn: other, phase: 'draw' }, events: [event] };
      const washed: GinState = { ...state, lines: [...s.lines, { no: s.no, how: 'void', by: null, to: null, points: 0 }] };
      return afterHand(washed, null, s.dealer, [event, { t: 'void', no: s.no }]);
    }
    case 'knock':
      return knock(s, m, seat);
  }
}

// ---- moves as text -------------------------------------------------------------------------------------------

export function encode(m: GinMove): string {
  if (m.t === 'discard') return `x:${cardCode(m.card)}`;
  if (m.t === 'knock') return [`k:${cardCode(m.card)}`, ...(m.melds ?? []).map((meld) => meld.map(cardCode).join(''))].join('|');
  return { pass: 'p', take: 't', draw: 'd' }[m.t];
}

export function decode(text: string): GinMove {
  if (text === 'p') return { t: 'pass' };
  if (text === 't') return { t: 'take' };
  if (text === 'd') return { t: 'draw' };
  const [head = '', ...groups] = text.split('|');
  const card = parseCards(head.slice(2))[0];
  if (card === undefined || !/^[xk]:/.test(head)) throw new SyntaxError(`not a Gin Rummy move: ${text}`);
  if (head[0] === 'x') return { t: 'discard', card };
  return groups.length ? { t: 'knock', card, melds: groups.map((g) => parseCards(g.replace(/../g, '$& '))) } : { t: 'knock', card };
}

// ---- words ---------------------------------------------------------------------------------------------------

const SEP = ', ';
export const listCards = (cards: readonly CardId[]): string => {
  const shorts = cards.map(cardShort);
  return shorts.length < 2 ? shorts.join('') : `${shorts.slice(0, -1).join(SEP)} and ${shorts.at(-1)!}`;
};

function describe(e: GinEvent, names: [string, string]): string {
  switch (e.t) {
    case 'pass': return LOG.pass(names[e.seat]);
    case 'take': return LOG.take(names[e.seat], cardShort(e.card));
    case 'draw': return LOG.draw(names[e.seat], e.left);
    case 'discard': return LOG.discard(names[e.seat], cardShort(e.card));
    case 'knock': return e.gin ? LOG.gin(names[e.seat]) : LOG.knock(names[e.seat], e.total);
    case 'show': return e.show.laid.length ? LOG.laysOff(names[otherSeat(e.show.by)], listCards(e.show.laid.map((l) => l.card))) : LOG.show;
    case 'score': {
      const line = { knock: LOG.scoreKnock, gin: LOG.scoreGin, undercut: LOG.scoreUndercut }[e.how];
      return line(names[e.seat], e.points);
    }
    case 'void': return LOG.washedOut;
    case 'deal': return LOG.deal(names[e.dealer], e.no, cardShort(e.up));
    case 'over': {
      const [high, low] = [Math.max(...e.score), Math.min(...e.score)];
      if (e.winner === null) return LOG.wornLevel(high);
      return (e.reason === 'target' ? LOG.target : LOG.worn)(names[e.winner], high, low);
    }
  }
}

// ---- the contract --------------------------------------------------------------------------------------------

const EMPTY: Tally = { open: 0, deals: 0, draws: 0, helped: 0 };
const HIDDEN_TALLY: Tally = { open: HIDDEN, deals: HIDDEN, draws: HIDDEN, helped: HIDDEN };

export const game: TableGame<GinState, GinMove, GinEvent, GinRules> = {
  id: 'table-gin-rummy',
  version: 1,

  setup(rules, seed, { firstSeat, headStart }) {
    const all = { ...CLASSIC, ...rules };
    // there is nothing to race to in a single hand
    const ahead = headStart && all.target > 1 ? headStart.forSeat : null;
    const blank: GinState = {
      rules: { target: all.target, ginBonus: all.ginBonus, undercut: all.undercut, upcard: all.upcard },
      base: { seed: seed.seed, n: seed.n }, no: 0, dealer: otherSeat(firstSeat), turn: firstSeat, phase: 'offer', passes: 0, turns: 0,
      hands: [[], []], stock: [], discard: [], took: null, picked: [[], []], limit: KNOCK_LIMIT, mult: 1,
      score: [ahead === 0 ? HEAD_START : 0, ahead === 1 ? HEAD_START : 0], lines: [], last: null, tally: [{ ...EMPTY }, { ...EMPTY }], end: null,
    };
    return dealHand(blank, 1, blank.dealer);
  },

  toMove: (s) => (s.end ? null : s.turn),

  legalMoves(s, seat) {
    if (s.end || s.turn !== seat) return [];
    if (s.phase === 'offer') return [{ t: 'take' }, { t: 'pass' }];
    if (s.phase === 'draw') return mayTake(s) ? [{ t: 'draw' }, { t: 'take' }] : [{ t: 'draw' }];
    // nobody but the owner can tell what may be let go
    if (isHiddenHand(s.hands[seat])) return [];
    return [...shedable(s, seat).map((card): GinMove => ({ t: 'discard', card })), ...knockOptions(s, seat)];
  },

  apply,

  outcome(s) {
    if (!s.end) return null;
    const { winner, reason } = s.end;
    const out: Outcome = winner === null ? { kind: 'draw', reason } : { kind: 'win', winner, reason, margin: Math.abs(s.score[0] - s.score[1]) };
    return out;
  },

  scores: (s) => [s.score[0], s.score[1]],

  viewFor(s, viewer) {
    if (s.end) return s;
    const hand = (seat: Seat): CardId[] => maskZone(s.hands[seat], seat === viewer);
    const tally = (seat: Seat): Tally => (seat === viewer ? s.tally[seat] : HIDDEN_TALLY);
    return { ...s, hands: [hand(0), hand(1)], stock: maskZone(s.stock, false), tally: [tally(0), tally(1)] };
  },

  /** Draws, takes and passes are single labelled taps; a discard may be taken back until it has been seen (spec 4.8). */
  reveals(s, m) {
    if (m.t !== 'discard') return true;
    return s.stock.length <= LAST_CARDS || s.turns >= MAX_TURNS - 1;
  },

  explainIllegal(s, attempt, seat) {
    if (s.end || s.turn !== seat || typeof attempt !== 'object' || attempt === null || !('t' in attempt)) return null;
    const m = attempt as GinMove;
    if ((m.t === 'knock' || m.t === 'discard') && s.phase === 'shed' && isHiddenHand(s.hands[seat])) return null;
    return problem(s, m, seat);
  },

  describe,
  encode,
  decode,
};
