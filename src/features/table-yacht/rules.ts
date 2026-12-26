// The rules, all of them, and nothing else. Pure: it also runs in the Tide's worker.
//
// Each seat rolls from its own stream (`cur[seat]`), and the next values never depend on which dice were kept. That is
// why the View must not show a roll before the server has accepted it, and why two phones rolling at once never collide.
import { BLANK, describeRoll, rerollUnheld, rollDice, rollEvent } from '@/kits/table-dice-kit';
import { IllegalMoveError, fork, otherSeat } from '@/kits/table-core-kit';
import type { Outcome, Seat, SeedCursor, TableEvent, TableGame, ToMove } from '@/kits/table-core-kit';
import { LOG, WHY } from './content';
import { BONUS_AT, BOXES, LOWER_FROM, cardTotal, points, upper } from './points';
import type { Box, Card } from './points';

export type { Box, Card };
/** Five characters in slot order, '1' = kept. */
export type Keep = string;
/** A type and not an interface, so it fits the kits' `Record<string, unknown>`. */
export type YachtRules = { card: 'full' | 'lower'; play: 'duel' | 'duet' };
export interface Hand { dice: number[]; rolls: 0 | 1 | 2 | 3; kept: Keep }
/** `dice` are the five values read as one number: 56536. */
export type Entry = [seat: Seat, box: Box, dice: number, points: number];
export interface YachtState {
  v: 1;
  card: 'full' | 'lower';
  play: 'duel' | 'duet';
  /** 'free': both may play whenever they like. 'turns': one each, which the Tide asks for in practice. */
  pace: 'free' | 'turns';
  first: Seat;
  cur: [SeedCursor, SeedCursor];
  hands: [Hand, Hand];
  /** Thirteen entries each; two cards, or one in a Duet. */
  cards: (number | null)[][];
  /** In order of scoring. */
  log: Entry[];
  /** Head Start points. */
  extra: [number, number];
}
export type YachtMove = { t: 'roll'; keep: Keep } | { t: 'score'; box: Box } | { t: 'turns' };
export type YachtEvent = TableEvent & (
  | { t: 'roll'; seat: Seat; dice: number[]; kept?: boolean[] }
  | { t: 'score'; seat: Seat; box: Box; dice: number[]; points: number; bonus?: true }
  /** `shared`: the one card of a Duet. */
  | { t: 'full'; seat: Seat; total: number; shared?: true }
  | { t: 'turns'; seat: Seat }
);

export const NO_KEEP: Keep = '00000';
const ALL_KEPT: Keep = '11111';
const HEAD_START_POINTS = 20;
export const DUET_TIERS = [200, 250, 300] as const;

export const keepOf = (held: readonly boolean[]): Keep => held.map((on) => (on ? '1' : '0')).join('');
export const heldOf = (keep: Keep): boolean[] => [...keep].map((c) => c === '1');
export const emptyHand = (): Hand => ({ dice: [BLANK, BLANK, BLANK, BLANK, BLANK], rolls: 0, kept: NO_KEEP });
export const diceOf = (n: number): number[] => [...String(n)].map(Number);

const put = <T>(pair: readonly [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, pair[1]] : [pair[0], value]);

// ---- reading a state -------------------------------------------------------------------------------------------

export const cardIndex = (s: YachtState, seat: Seat): 0 | 1 => (s.play === 'duet' ? 0 : seat);
export const cardOf = (s: YachtState, seat: Seat): Card => s.cards[cardIndex(s, seat)]!;
/** Turns a full card takes. */
export const turnsOf = (s: YachtState): number => (s.card === 'lower' ? 7 : 13);
/** Turns this seat has finished. */
export const doneOf = (s: YachtState, seat: Seat): number => s.log.reduce((n, e) => n + (e[0] === seat ? 1 : 0), 0);
export const inPlay = (s: YachtState): readonly Box[] => (s.card === 'lower' ? BOXES.slice(LOWER_FROM) : BOXES);
export const openBoxes = (s: YachtState, seat: Seat): Box[] => inPlay(s).filter((b) => cardOf(s, seat)[b] === null);
export const isFull = (s: YachtState, seat: Seat): boolean => openBoxes(s, seat).length === 0;
export const totalOf = (s: YachtState, seat: Seat): number => cardTotal(cardOf(s, seat)) + s.extra[seat];
/** Would these points in this drawer take Ones to Sixes to 63? */
export const landsBonus = (card: Card, b: Box, value: number): boolean =>
  b < LOWER_FROM && upper(card) < BONUS_AT && upper(card) + value >= BONUS_AT;
/** The open drawer that pays most for these dice; the first one of equals. */
export function bestOpen(s: YachtState, seat: Seat, dice: readonly number[]): { box: Box; points: number } | null {
  let best: { box: Box; points: number } | null = null;
  for (const box of openBoxes(s, seat)) {
    const value = points(dice, box);
    if (!best || value > best.points) best = { box, points: value };
  }
  return best;
}

function toMove(s: YachtState): ToMove {
  if (s.play === 'duet') return isFull(s, 0) ? null : s.log.length % 2 === 0 ? s.first : otherSeat(s.first);
  const [a, b] = [isFull(s, 0), isFull(s, 1)];
  if (a && b) return null;
  if (s.pace === 'turns') {
    const [x, y] = [doneOf(s, 0), doneOf(s, 1)];
    return x === y ? s.first : x < y ? 0 : 1;
  }
  return a ? 1 : b ? 0 : 'both';
}

function outcome(s: YachtState): Outcome | null {
  if (!isFull(s, 0) || !isFull(s, 1)) return null;
  if (s.play === 'duet') {
    const score = totalOf(s, 0);
    return { kind: 'together', reason: 'points', score, tier: DUET_TIERS.filter((t) => score >= t).length as 0 | 1 | 2 | 3 };
  }
  const [a, b] = [totalOf(s, 0), totalOf(s, 1)];
  if (a === b) return { kind: 'draw', reason: 'level' };
  return { kind: 'win', winner: a > b ? 0 : 1, reason: 'points', margin: Math.abs(a - b), value: Math.max(a, b) };
}

// ---- one commit, step by step -------------------------------------------------------------------------------------

/** What the table looks like after this event. The View plays a commit with it; the dice streams are not touched. */
export function after(s: YachtState, e: YachtEvent): YachtState {
  if (e.t === 'turns') return { ...s, pace: 'turns' };
  if (e.t === 'full') return s;
  if (e.t === 'roll') {
    const { rolls } = s.hands[e.seat];
    return { ...s, hands: put(s.hands, e.seat, { dice: e.dice, rolls: Math.min(3, rolls + 1) as Hand['rolls'], kept: e.kept ? keepOf(e.kept) : NO_KEEP }) };
  }
  const at = cardIndex(s, e.seat);
  return {
    ...s,
    hands: put(s.hands, e.seat, emptyHand()),
    cards: s.cards.map((card, i) => (i === at ? card.map((v, b) => (b === e.box ? e.points : v)) : card)),
    log: [...s.log, [e.seat, e.box, Number(e.dice.join('')), e.points]],
  };
}

// ---- moves -----------------------------------------------------------------------------------------------------

/** '00000' to '11110' in binary order. */
export const REROLLS: readonly Keep[] = Array.from({ length: 31 }, (_, i) => i.toString(2).padStart(5, '0'));
const KEEP = /^[01]{5}$/;

const mayMove = (s: YachtState, seat: Seat): boolean => {
  const turn = toMove(s);
  return turn === 'both' || turn === seat;
};

function legalMoves(s: YachtState, seat: Seat): YachtMove[] {
  if (!mayMove(s, seat)) return [];
  const { rolls } = s.hands[seat];
  if (rolls === 0) return [{ t: 'roll', keep: NO_KEEP }, ...(s.play === 'duel' && s.pace === 'free' ? [{ t: 'turns' } as const] : [])];
  const scores = openBoxes(s, seat).map((box): YachtMove => ({ t: 'score', box }));
  return rolls === 3 ? scores : [...REROLLS.map((keep): YachtMove => ({ t: 'roll', keep })), ...scores];
}

/** Why this move is refused, or null when it is fine. */
function refuse(s: YachtState, attempt: unknown, seat: Seat): string | null {
  if (!mayMove(s, seat)) return isFull(s, seat) ? WHY.cardFull : WHY.notYou;
  const m = attempt as Partial<{ t: string; keep: unknown; box: unknown }> | null;
  const { rolls } = s.hands[seat];
  switch (m?.t) {
    case 'roll':
      if (typeof m.keep !== 'string' || !KEEP.test(m.keep)) return WHY.odd;
      if (rolls === 0) return m.keep === NO_KEEP ? null : WHY.nothingKept;
      if (rolls === 3) return WHY.noRolls;
      return m.keep === ALL_KEPT ? WHY.allKept : null;
    case 'score': {
      const box = BOXES.find((b) => b === m.box);
      if (box === undefined) return WHY.odd;
      if (s.card === 'lower' && box < LOWER_FROM) return WHY.lowerOnly;
      if (rolls === 0) return WHY.rollFirst;
      return cardOf(s, seat)[box] === null ? null : WHY.filled;
    }
    case 'turns':
      return s.play === 'duel' && s.pace === 'free' && rolls === 0 ? null : WHY.turns;
    default:
      return WHY.odd;
  }
}

function apply(s: YachtState, m: YachtMove, seat: Seat): { state: YachtState; events: YachtEvent[] } {
  const no = refuse(s, m, seat);
  if (no !== null) throw new IllegalMoveError(no);
  if (m.t === 'turns') return { state: { ...s, pace: 'turns' }, events: [{ t: 'turns', seat }] };

  const hand = s.hands[seat];
  if (m.t === 'roll') {
    const first = hand.rolls === 0;
    const [dice, cur] = first
      ? rollDice(s.cur[seat], 5)
      : (({ dice: d, cur: c }): [number[], SeedCursor] => [d, c])(rerollUnheld(s.cur[seat], hand.dice, heldOf(m.keep)));
    const next: Hand = { dice, rolls: (hand.rolls + 1) as Hand['rolls'], kept: m.keep };
    return {
      state: { ...s, cur: put(s.cur, seat, cur), hands: put(s.hands, seat, next) },
      events: [rollEvent(seat, dice, first ? undefined : heldOf(m.keep)) as YachtEvent],
    };
  }

  const value = points(hand.dice, m.box);
  const bonus = landsBonus(cardOf(s, seat), m.box, value);
  const scored: YachtEvent = { t: 'score', seat, box: m.box, dice: [...hand.dice], points: value, ...(bonus ? { bonus } : {}) };
  const state = after(s, scored);
  const events: YachtEvent[] = [scored];
  if (isFull(state, seat)) events.push({ t: 'full', seat, total: totalOf(state, seat), ...(s.play === 'duet' ? { shared: true as const } : {}) });
  return { state, events };
}

function describe(e: YachtEvent, names: [string, string]): string {
  const name = names[e.seat];
  switch (e.t) {
    case 'roll': return describeRoll(name, e.dice, e.kept);
    case 'score': return e.points === 0 ? LOG.gaveUp(name, e.box) : (e.bonus ? LOG.bonus : LOG.put)(name, e.points, e.box);
    case 'full': return e.shared ? LOG.sharedFull(e.total) : LOG.full(name, e.total);
    case 'turns': return LOG.turns(name);
  }
}

export const game: TableGame<YachtState, YachtMove, YachtEvent, YachtRules> = {
  id: 'table-yacht',
  version: 1,
  setup(rules, seed, ctx) {
    const { card = 'full', play = 'duel' } = (rules ?? {}) as Partial<YachtRules>;
    const start = ctx.headStart?.optionId === 'plus-20' && play === 'duel' ? ctx.headStart.forSeat : null;
    const empty = (): null[] => BOXES.map(() => null);
    return {
      v: 1, card, play, pace: 'free', first: ctx.firstSeat,
      cur: [fork(seed, 'seat0'), fork(seed, 'seat1')],
      hands: [emptyHand(), emptyHand()],
      cards: play === 'duet' ? [empty()] : [empty(), empty()],
      log: [],
      extra: [start === 0 ? HEAD_START_POINTS : 0, start === 1 ? HEAD_START_POINTS : 0],
    };
  },
  toMove, legalMoves, apply, outcome,
  scores: (s) => [totalOf(s, 0), totalOf(s, 1)],
  // `forced` is left out on purpose: pressing Roll is the fun part
  reveals: (_s, m) => m.t === 'roll',
  explainIllegal: refuse,
  describe,
  encode: (m) => (m.t === 'roll' ? `r${m.keep}` : m.t === 'score' ? `s${m.box}` : 't'),
  decode(text) {
    if (text === 't') return { t: 'turns' };
    if (/^r[01]{5}$/.test(text)) return { t: 'roll', keep: text.slice(1) };
    const box = /^s(\d|1[0-2])$/.exec(text);
    if (box) return { t: 'score', box: Number(box[1]) as Box };
    throw new Error(`table-yacht: cannot read the move "${text}"`);
  },
};
