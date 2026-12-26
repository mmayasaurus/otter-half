// The rules of Golf (spec section 4). Pure: no clock, no chance of its own, no React.
//
// Cells are numbered 0 1 2 over 3 4 5; the columns are {0,3}, {1,4} and {2,5}. Tops of piles are their last element.
import { HIDDEN, IllegalMoveError, fork, otherSeat } from '@/kits/table-core-kit';
import type { Applied, Outcome, Seat, SeedCursor, TableEvent, TableGame, ToMove } from '@/kits/table-core-kit';
import { cardName, deal, drawTop, freshDeck, isJoker, maskWhere, maskZone, rankOf, sameRank, topOf } from '@/kits/table-cards-kit';
import type { CardId } from '@/kits/table-cards-kit';
import { LOG, REFUSED, stroke } from './content';

export interface GolfRules {
  holes: 1 | 3 | 9;
  jokers: boolean;
  mustFlip: boolean;
  closersRisk: boolean;
}

export type GolfMove =
  | { t: 'up'; cells: [number, number] }
  | { t: 'draw' }
  | { t: 'take'; cell: number }
  | { t: 'swap'; cell: number }
  | { t: 'toss'; flip: number | null };

export interface HoleRecord {
  /** After closer's risk. */
  strokes: [number, number];
  grids: [CardId[], CardId[]];
  /** Null when the sun set. */
  closer: Seat | null;
  starter: Seat;
  turns: number;
  /** The seat that took the extra five. */
  risk: Seat | null;
}

export interface GolfState {
  rules: GolfRules;
  /** The match's seed, never moved on: each hole is dealt from a fork of its own. */
  root: SeedCursor;
  /** Head Start. */
  bonus: [number, number];
  /** Finished holes. */
  holes: HoleRecord[];
  /** The hole being played, from 1. Stays at the last one when the match is over. */
  hole: number;
  starter: Seat;
  /** Whose go it is, once both have turned up two. */
  turn: Seat;
  grids: [CardId[], CardId[]];
  up: [boolean[], boolean[]];
  stock: CardId[];
  /** Every card in here has been seen by both. */
  pile: CardId[];
  /** Drawn by `turn`, not placed yet. */
  held: CardId | null;
  closer: Seat | null;
  /** Turns finished in this hole. */
  turns: number;
  over: boolean;
}

export type GolfEvent = TableEvent & (
  | { t: 'up'; seat: Seat; cells: [number, number]; cards: [CardId, CardId] }
  | { t: 'draw'; seat: Seat; secret?: { card: CardId } }
  | { t: 'swap'; seat: Seat; cell: number; card: CardId; out: CardId; from: 'stock' | 'pile'; wasDown: boolean; pair: boolean }
  | { t: 'toss'; seat: Seat; card: CardId }
  | { t: 'flip'; seat: Seat; cell: number; card: CardId; pair: boolean }
  | { t: 'close'; seat: Seat }
  | { t: 'sunset' }
  | { t: 'reveal'; seat: Seat; cells: number[]; cards: CardId[] }
  | { t: 'score'; hole: number; strokes: [number, number]; totals: [number, number]; risk: Seat | null }
  | { t: 'deal'; hole: number; starter: Seat; first: CardId }
);

export const CLASSIC: GolfRules = { holes: 3, jokers: false, mustFlip: false, closersRisk: false };
export const HEAD_START_ID = 'five-under';
export const CELLS = [0, 1, 2, 3, 4, 5] as const;
export const COLUMNS = [[0, 3], [1, 4], [2, 5]] as const;
/** Turns in a hole before the sun sets. */
export const SUNSET = 36;
/** Two turn-ups, then at most 37 turns of two commits each. */
export const COMMITS_PER_HOLE = 2 + (SUNSET + 1) * 2;
const RISK = 5;

export const acrossFrom = (cell: number): number => (cell + 3) % 6;

// ---- scoring: the only place it lives --------------------------------------------------------------------------

export function cardStrokes(c: CardId): number {
  if (isJoker(c)) return -2;
  const rank = rankOf(c);
  return rank === 2 ? -2 : rank === 13 ? 0 : Math.min(10, rank);
}

/** Two of one rank wash each other out, twos included. Jokers have no rank. */
export function columnStrokes(a: CardId, b: CardId): number {
  return sameRank(a, b) ? 0 : cardStrokes(a) + cardStrokes(b);
}

export function gridStrokes(cells: readonly CardId[]): number {
  return COLUMNS.reduce((sum, [a, b]) => sum + columnStrokes(cells[a]!, cells[b]!), 0);
}

/** Strokes of the face-up cards only. */
export function showing(cells: readonly CardId[], up: readonly boolean[]): number {
  return COLUMNS.reduce((sum, [a, b]) => {
    if (up[a] && up[b]) return sum + columnStrokes(cells[a]!, cells[b]!);
    return sum + (up[a] ? cardStrokes(cells[a]!) : 0) + (up[b] ? cardStrokes(cells[b]!) : 0);
  }, 0);
}

/** Is this cell's column two face-up cards of one rank? */
export function isPaired(cells: readonly CardId[], up: readonly boolean[], cell: number): boolean {
  const other = acrossFrom(cell);
  return up[cell] === true && up[other] === true && sameRank(cells[cell]!, cells[other]!);
}

export const pairedColumns = (cells: readonly CardId[], up: readonly boolean[]): number[] => [0, 1, 2].filter((c) => isPaired(cells, up, c));

/** Finished holes and the Head Start, without the hole being played. */
export function totalsOf(s: Pick<GolfState, 'holes' | 'bonus'>): [number, number] {
  return s.holes.reduce<[number, number]>((t, h) => [t[0] + h.strokes[0], t[1] + h.strokes[1]], [s.bonus[0], s.bonus[1]]);
}

// ---- questions about a position (all of them give the same answer on a masked view) ------------------------------

export const hasTurnedUp = (s: GolfState, seat: Seat): boolean => s.up[seat].includes(true);
export const downCells = (s: GolfState, seat: Seat): number[] => CELLS.filter((c) => !s.up[seat][c]);
/** Somebody has closed: whoever is to move plays the last turn of the hole. */
export const isLastTurn = (s: GolfState): boolean => s.closer !== null && !s.over;

/** Would this move turn the last face-down card of whoever is to move, and so close the hole? */
export function wouldClose(s: GolfState, m: GolfMove): boolean {
  if (s.closer !== null || (m.t !== 'take' && m.t !== 'swap' && m.t !== 'toss')) return false;
  const cell = m.t === 'toss' ? m.flip : m.cell;
  const down = downCells(s, s.turn);
  return down.length === 1 && down[0] === cell;
}

function toMove(s: GolfState): ToMove {
  if (s.over) return null;
  const ready = [hasTurnedUp(s, 0), hasTurnedUp(s, 1)];
  if (!ready[0]) return ready[1] ? 0 : 'both';
  return ready[1] ? s.turn : 1;
}

const PAIRS: readonly [number, number][] = CELLS.flatMap((a) => CELLS.filter((b) => b > a).map((b): [number, number] => [a, b]));

function legalMoves(s: GolfState, seat: Seat): GolfMove[] {
  const next = toMove(s);
  if (next !== 'both' && next !== seat) return [];
  if (!hasTurnedUp(s, seat)) return PAIRS.map(([a, b]) => ({ t: 'up', cells: [a, b] }));
  if (s.held === null) return [{ t: 'draw' }, ...CELLS.map((cell): GolfMove => ({ t: 'take', cell }))];
  const last = isLastTurn(s);
  const moves: GolfMove[] = CELLS.map((cell) => ({ t: 'swap', cell }));
  if (last || !s.rules.mustFlip) moves.push({ t: 'toss', flip: null });
  if (!last) moves.push(...downCells(s, seat).map((flip): GolfMove => ({ t: 'toss', flip })));
  return moves;
}

const isCell = (c: unknown): c is number => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c <= 5;

/** Why this move cannot be played, or null when it can. */
function refusal(s: GolfState, m: GolfMove, seat: Seat): string | null {
  if (s.over) return REFUSED.over;
  const next = toMove(s);
  if (next !== 'both' && next !== seat) return hasTurnedUp(s, otherSeat(seat)) ? REFUSED.notYourGo : REFUSED.waiting;
  const turnUp = !hasTurnedUp(s, seat);
  switch (m?.t) {
    case 'up':
      if (!turnUp) return REFUSED.waiting;
      return Array.isArray(m.cells) && m.cells.length === 2 && m.cells.every(isCell) && m.cells[0] < m.cells[1] ? null : REFUSED.twoCards;
    case 'draw':
      return turnUp ? REFUSED.turnUpFirst : s.held !== null ? REFUSED.alreadyDrawn : null;
    case 'take':
      if (turnUp) return REFUSED.turnUpFirst;
      return s.held !== null ? REFUSED.alreadyDrawn : isCell(m.cell) ? null : REFUSED.unknown;
    case 'swap':
      if (turnUp) return REFUSED.turnUpFirst;
      return s.held === null ? REFUSED.drawFirst : isCell(m.cell) ? null : REFUSED.unknown;
    case 'toss':
      if (turnUp) return REFUSED.turnUpFirst;
      if (s.held === null) return REFUSED.drawFirst;
      if (m.flip === null) return s.rules.mustFlip && !isLastTurn(s) ? REFUSED.mustFlip : null;
      if (isLastTurn(s)) return REFUSED.lastToss;
      if (!isCell(m.flip)) return REFUSED.unknown;
      return s.up[seat][m.flip] ? REFUSED.alreadyUp : null;
    default:
      return REFUSED.unknown;
  }
}

// ---- dealing and playing ------------------------------------------------------------------------------------------

const noneUp = (): boolean[] => CELLS.map(() => false);
const allUp = (): boolean[] => CELLS.map(() => true);

function dealHole(rules: GolfRules, root: SeedCursor, hole: number): Pick<GolfState, 'grids' | 'up' | 'stock' | 'pile'> {
  const { hands, stock } = deal(fork(root, `hole-${hole}`), freshDeck({ jokers: rules.jokers ? 2 : 0 }), [6, 6]);
  const { drawn, rest } = drawTop(stock);
  return { grids: [hands[0]!, hands[1]!], up: [noneUp(), noneUp()], stock: rest, pile: drawn };
}

/** Everything `apply` may change, copied. Finished holes and rules are never written to, so they are shared. */
const copy = (s: GolfState): GolfState => ({
  ...s, holes: [...s.holes], grids: [[...s.grids[0]], [...s.grids[1]]], up: [[...s.up[0]], [...s.up[1]]], stock: [...s.stock], pile: [...s.pile],
});

function endHole(s: GolfState, mover: Seat, events: GolfEvent[]): void {
  for (const seat of [0, 1] as const) {
    const cells = downCells(s, seat);
    if (cells.length) events.push({ t: 'reveal', seat, cells, cards: cells.map((c) => s.grids[seat][c]!) });
  }
  const strokes: [number, number] = [gridStrokes(s.grids[0]), gridStrokes(s.grids[1])];
  const { closer } = s;
  const risk = s.rules.closersRisk && closer !== null && strokes[closer] >= strokes[otherSeat(closer)] ? closer : null;
  if (risk !== null) strokes[risk] += RISK;
  s.holes.push({ strokes, grids: [[...s.grids[0]], [...s.grids[1]]], closer, starter: s.starter, turns: s.turns, risk });
  events.push({ t: 'score', hole: s.hole, strokes: [...strokes], totals: totalsOf(s), risk });
  if (s.holes.length >= s.rules.holes) {
    s.over = true;
    s.up = [allUp(), allUp()];
    return;
  }
  s.hole += 1;
  s.starter = s.turn = otherSeat(mover);
  s.closer = null;
  s.turns = 0;
  Object.assign(s, dealHole(s.rules, s.root, s.hole));
  events.push({ t: 'deal', hole: s.hole, starter: s.starter, first: s.pile[0]! });
}

function endTurn(s: GolfState, seat: Seat, events: GolfEvent[]): void {
  s.turns += 1;
  if (s.closer !== null) return endHole(s, seat, events);
  if (!s.up[seat].includes(false)) {
    s.closer = seat;
    events.push({ t: 'close', seat });
  } else if (s.turns >= SUNSET) {
    events.push({ t: 'sunset' });
    return endHole(s, seat, events);
  }
  s.turn = otherSeat(seat);
}

function apply(before: GolfState, m: GolfMove, seat: Seat): Applied<GolfState, GolfEvent> {
  const no = refusal(before, m, seat);
  if (no) throw new IllegalMoveError(no);
  const s = copy(before);
  const events: GolfEvent[] = [];
  const cells = s.grids[seat];
  const up = s.up[seat];
  switch (m.t) {
    case 'up':
      for (const c of m.cells) up[c] = true;
      events.push({ t: 'up', seat, cells: [m.cells[0], m.cells[1]], cards: [cells[m.cells[0]]!, cells[m.cells[1]]!] });
      break;
    case 'draw':
      s.held = s.stock.pop()!;
      events.push({ t: 'draw', seat, secret: { card: s.held } });
      break;
    case 'take':
    case 'swap': {
      const card = m.t === 'take' ? s.pile.pop()! : s.held!;
      const out = cells[m.cell]!;
      const wasDown = !up[m.cell];
      cells[m.cell] = card;
      up[m.cell] = true;
      s.pile.push(out);
      s.held = null;
      events.push({ t: 'swap', seat, cell: m.cell, card, out, from: m.t === 'take' ? 'pile' : 'stock', wasDown, pair: isPaired(cells, up, m.cell) });
      endTurn(s, seat, events);
      break;
    }
    case 'toss':
      events.push({ t: 'toss', seat, card: s.held! });
      s.pile.push(s.held!);
      s.held = null;
      if (m.flip !== null) {
        up[m.flip] = true;
        events.push({ t: 'flip', seat, cell: m.flip, card: cells[m.flip]!, pair: isPaired(cells, up, m.flip) });
      }
      endTurn(s, seat, events);
  }
  return { state: s, events };
}

function outcome(s: GolfState): Outcome | null {
  if (!s.over) return null;
  const totals = totalsOf(s);
  if (totals[0] === totals[1]) return { kind: 'draw', reason: 'level' };
  const winner: Seat = totals[0] < totals[1] ? 0 : 1;
  return { kind: 'win', winner, reason: 'fewest', margin: Math.abs(totals[0] - totals[1]), value: totals[winner] };
}

function viewFor(s: GolfState, viewer: Seat | 'spectator'): GolfState {
  if (s.over) return s;
  return {
    ...s,
    grids: [maskWhere(s.grids[0], (_, i) => s.up[0][i]!), maskWhere(s.grids[1], (_, i) => s.up[1][i]!)],
    stock: maskZone(s.stock, false),
    held: s.held !== null && viewer !== s.turn ? HIDDEN : s.held,
  };
}

/** Judged from face-up flags, the closer and the count of turns alone, so a masked view gives the same answer. */
function reveals(s: GolfState, m: GolfMove): boolean {
  if (m.t === 'up' || m.t === 'draw') return true;
  if (s.closer !== null || s.turns >= SUNSET - 1) return true; // this turn ends the hole, or closes it
  return m.t === 'toss' ? m.flip !== null : !s.up[s.turn][m.cell];
}

function describe(e: GolfEvent, names: [string, string]): string {
  switch (e.t) {
    case 'up':
      return LOG.up(names[e.seat], cardName(e.cards[0]), cardName(e.cards[1]));
    case 'draw':
      return e.secret ? LOG.drew(names[e.seat], cardName(e.secret.card)) : LOG.drewACard(names[e.seat]);
    case 'swap':
      return LOG[e.from === 'pile' ? 'took' : 'placed'](names[e.seat], cardName(e.card), cardName(e.out)) + (e.pair ? LOG.pair : '');
    case 'toss':
      return LOG.toss(names[e.seat], cardName(e.card));
    case 'flip':
      return LOG.flip(names[e.seat], cardName(e.card)) + (e.pair ? LOG.pair : '');
    case 'close':
      return LOG.close(names[e.seat], names[otherSeat(e.seat)]);
    case 'sunset':
      return LOG.sunset;
    case 'reveal':
      return LOG.reveal(names[e.seat], e.cards.map(cardName).join(', '));
    case 'score':
      return LOG.score(e.hole, names[0], stroke(e.strokes[0]), names[1], stroke(e.strokes[1])) + (e.risk === null ? '' : LOG.risk(names[e.risk]));
    case 'deal':
      return LOG.deal(e.hole, names[e.starter]);
  }
}

function encode(m: GolfMove): string {
  switch (m.t) {
    case 'up':
      return `u${m.cells[0]}${m.cells[1]}`;
    case 'draw':
      return 'd';
    case 'take':
      return `t${m.cell}`;
    case 'swap':
      return `s${m.cell}`;
    case 'toss':
      return m.flip === null ? 'x' : `x${m.flip}`;
  }
}

function decode(code: string): GolfMove {
  if (code === 'd') return { t: 'draw' };
  if (code === 'x') return { t: 'toss', flip: null };
  const match = /^(?:u([0-5])([0-5])|([tsx])([0-5]))$/.exec(code);
  if (match?.[3]) {
    const cell = Number(match[4]);
    return match[3] === 't' ? { t: 'take', cell } : match[3] === 's' ? { t: 'swap', cell } : { t: 'toss', flip: cell };
  }
  if (match && match[1]! < match[2]!) return { t: 'up', cells: [Number(match[1]), Number(match[2])] };
  throw new SyntaxError(`not a Golf move: ${code}`);
}

export const game: TableGame<GolfState, GolfMove, GolfEvent, GolfRules> = {
  id: 'table-golf',
  version: 1,
  setup(rules, seed, ctx) {
    const root: SeedCursor = { seed: seed.seed, n: 0 };
    const bonus: [number, number] = [0, 0];
    if (ctx.headStart?.optionId === HEAD_START_ID) bonus[ctx.headStart.forSeat] = -5;
    return {
      rules: { holes: rules.holes, jokers: rules.jokers, mustFlip: rules.mustFlip, closersRisk: rules.closersRisk },
      root, bonus, holes: [], hole: 1, starter: ctx.firstSeat, turn: ctx.firstSeat, ...dealHole(rules, root, 1), held: null, closer: null, turns: 0,
      over: false,
    };
  },
  toMove,
  legalMoves,
  apply,
  outcome,
  scores(s) {
    const totals = totalsOf(s);
    return s.over ? totals : [totals[0] + showing(s.grids[0], s.up[0]), totals[1] + showing(s.grids[1], s.up[1])];
  },
  viewFor,
  reveals,
  explainIllegal: (s, attempt, seat) => refusal(s, attempt as GolfMove, seat),
  describe,
  encode,
  decode,
};

// ---- playback -----------------------------------------------------------------------------------------------------

/**
 * One event, played on a masked position. Folding a commit's events over the view before it gives the view after it, so
 * the table can show every step in between, including the end of a hole that `apply` has already dealt away.
 */
export function stepView(shown: GolfState, e: GolfEvent): GolfState {
  const s = copy(shown);
  const put = (seat: Seat, cell: number, card: CardId): void => {
    s.grids[seat][cell] = card;
    s.up[seat][cell] = true;
  };
  switch (e.t) {
    case 'up':
      e.cells.forEach((cell, i) => put(e.seat, cell, e.cards[i]!));
      return s;
    case 'draw':
      s.stock.pop();
      s.held = e.secret?.card ?? HIDDEN;
      return s;
    case 'swap':
      if (e.from === 'pile') s.pile.pop();
      put(e.seat, e.cell, e.card);
      s.pile.push(e.out);
      s.held = null;
      break;
    case 'toss':
      s.pile.push(e.card);
      s.held = null;
      break;
    case 'flip':
      put(e.seat, e.cell, e.card);
      return s;
    case 'close':
      s.closer = e.seat;
      return s;
    case 'sunset':
      return s;
    case 'reveal':
      e.cells.forEach((cell, i) => put(e.seat, cell, e.cards[i]!));
      return s;
    case 'score':
      s.holes.push({
        strokes: [...e.strokes], grids: [[...s.grids[0]], [...s.grids[1]]], closer: s.closer, starter: s.starter, turns: s.turns, risk: e.risk,
      });
      s.over = s.holes.length >= s.rules.holes;
      return s;
    case 'deal':
      return {
        ...s, hole: e.hole, starter: e.starter, turn: e.starter, closer: null, turns: 0, held: null, pile: [e.first],
        grids: [CELLS.map(() => HIDDEN), CELLS.map(() => HIDDEN)], up: [noneUp(), noneUp()],
        stock: Array.from({ length: s.rules.jokers ? 41 : 39 }, () => HIDDEN),
      };
  }
  // a card was let go: that is the end of a turn
  s.turns += 1;
  s.turn = otherSeat(e.seat);
  return s;
}

/** The table as it lay when hole `n` (from 1) ended: what stays in view behind the hole card. */
export function finishedHole(s: GolfState, n: number): GolfState {
  const h = s.holes[n - 1]!;
  return {
    ...s, holes: s.holes.slice(0, n), hole: n, starter: h.starter, grids: [[...h.grids[0]], [...h.grids[1]]], up: [allUp(), allUp()], held: null,
    closer: h.closer, turns: h.turns,
  };
}

/** The card on the pile, or undefined. */
export const pileTop = (s: Pick<GolfState, 'pile'>): CardId | undefined => topOf(s.pile);
