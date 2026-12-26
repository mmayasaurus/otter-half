// Dominoes for two: the Draw and Block games (spec section 4). Pure, plain JSON, and used by the bot's worker as well.
import { HIDDEN, IllegalMoveError, fork, otherSeat, shuffled } from '@/kits/table-core-kit';
import type { Applied, BreakdownLine, Feat, LuckReport, Outcome, Seat, SeedCursor, SetupContext, TableGame, TurnRecord } from '@/kits/table-core-kit';
import { FEATS, LOG, LUCK, SCORE_LABELS, WHY, fill, needs, points, tidy } from './content';
import { PER_NUMBER, TILES, TILE_COUNT, has, isDouble, isFace, numberWord, pipSum, pipsOf, tileName } from './tiles';

export type End = 'L' | 'R';
export interface DominoRules {
  target: 1 | 50 | 100 | 150;
  variant: 'draw' | 'block';
  blocked: 'difference' | 'total';
  opening: 'double' | 'seat';
}
/** A tile as it lies: its left half and its right half. */
export interface LineTile { id: number; l: number; r: number }
export type How = 'out' | 'stuck' | 'closed';
export interface RoundRecord {
  w: Seat | null;
  how: How;
  pts: number;
  pips: [number, number];
  /** Went out on a double. */
  dbl: boolean;
  drew: [number, number];
  /** What each hand still held. */
  left: [number[], number[]];
}
export interface DominoState {
  cur: SeedCursor;
  rules: DominoRules;
  phase: 'play' | 'between' | 'over';
  round: number;
  /** Who laid, or will lay, the first tile of this round. */
  lead: Seat;
  turn: Seat;
  /** HIDDEN entries in a view. */
  hands: [number[], number[]];
  /** The boneyard, next tile first. HIDDEN entries in a view. */
  bones: number[];
  /** The chain, left to right. */
  line: LineTile[];
  /** Index of the opening tile in `line`. */
  start: number;
  /** Bit v set: this hand is known to hold no v. */
  voids: [number, number];
  /** Tiles drawn this round. */
  drew: [number, number];
  scores: [number, number];
  rounds: RoundRecord[];
  /** The newest tile on the table. */
  last: { seat: Seat; end: End } | null;
  winner: Seat | null;
  why?: 'target' | 'cap';
}
export type DominoMove = { t: 'play'; tile: number; end: End } | { t: 'draw' } | { t: 'pass' } | { t: 'deal' };
export type DominoEvent =
  /** `first`: onto an empty table, so there is no left or right yet. */
  | { t: 'lay'; seat: Seat; tile: number; end: End; first?: true }
  | { t: 'draw'; seat: Seat; count: number; left: number; fits: boolean; secret?: { tiles: number[] } }
  | { t: 'pass'; seat: Seat }
  | { t: 'round'; seat: Seat; winner: Seat | null; how: How; pts: number; pips: [number, number] }
  | { t: 'deal'; seat: Seat; round: number };

export const HAND = 7;
/** Tiles of the boneyard that are never drawn. */
export const FLOOR = 2;
/** A match ends after this many rounds, whatever the score. */
export const CAP = 30;
export const CLASSIC: DominoRules = { target: 100, variant: 'draw', blocked: 'difference', opening: 'double' };
export const HEAD_START_ID = 'points';

const SEATS = [0, 1] as const;
const bit = (n: number): number => 1 << n;

// ---- reading a position (works on masked views too) --------------------------------------------------------------

/** The two open numbers, or null on an empty table. */
export function ends(s: Pick<DominoState, 'line'>): [number, number] | null {
  const { line } = s;
  return line.length ? [line[0]!.l, line[line.length - 1]!.r] : null;
}
export const canDraw = (s: Pick<DominoState, 'rules' | 'bones'>): boolean => s.rules.variant === 'draw' && s.bones.length > FLOOR;

/** Where a tile may go: '', 'L', 'R' or 'LR'. On an empty table every tile goes 'R'. */
export function fitsAt(s: Pick<DominoState, 'line'>, tile: number): '' | 'L' | 'R' | 'LR' {
  if (!isFace(tile)) return '';
  const e = ends(s);
  if (!e) return 'R';
  return `${has(tile, e[0]) ? 'L' : ''}${has(tile, e[1]) ? 'R' : ''}` as '' | 'L' | 'R' | 'LR';
}

/** The end to use when both show the same number: the arm with fewer tiles, right on a tie. */
export const shorterArm = (s: Pick<DominoState, 'line' | 'start'>): End => (s.start < s.line.length - 1 - s.start ? 'L' : 'R');

function toMove(s: DominoState): Seat | null {
  return s.phase === 'over' ? null : s.turn;
}

function legalMoves(s: DominoState, seat: Seat): DominoMove[] {
  if (toMove(s) !== seat) return [];
  if (s.phase === 'between') return [{ t: 'deal' }];
  const plays = s.hands[seat].flatMap((tile): DominoMove[] => [...fitsAt(s, tile)].map((end) => ({ t: 'play', tile, end: end as End })));
  if (plays.length) return plays;
  return [canDraw(s) ? { t: 'draw' } : { t: 'pass' }];
}

/** Every open number has all seven of its tiles on the table. */
function isClosed(line: readonly LineTile[]): boolean {
  const e = ends({ line: line as LineTile[] });
  return e !== null && e.every((n) => line.filter((t) => has(t.id, n)).length === PER_NUMBER);
}
/** A hidden tile might fit. */
const mightFit = (s: DominoState, tile: number): boolean => tile === HIDDEN || fitsAt(s, tile) !== '';

/** The jam test: closed first, because everybody can see it. */
function jam(s: DominoState): 'closed' | 'stuck' | null {
  if (isClosed(s.line)) return 'closed';
  return !canDraw(s) && !SEATS.some((seat) => s.hands[seat].some((tile) => mightFit(s, tile))) ? 'stuck' : null;
}

// ---- dealing -------------------------------------------------------------------------------------------------------

interface Dealt { hands: [number[], number[]]; bones: number[] }

const sorted = (ids: readonly number[]): number[] => [...ids].sort((a, b) => a - b);

function dealFrom(cur: SeedCursor, label: string, shortSeat?: Seat): Dealt {
  const [all] = shuffled(fork(cur, label), Array.from({ length: TILE_COUNT }, (_, id) => id));
  const hands: [number[], number[]] = [all.slice(0, HAND), all.slice(HAND, 2 * HAND)];
  const bones = all.slice(2 * HAND);
  if (shortSeat !== undefined) bones.push(hands[shortSeat].pop()!);
  return { hands: [sorted(hands[0]), sorted(hands[1])], bones };
}

/** The highest double; without one the heaviest tile, and among equals the one with the higher half. */
function opener(hands: [number[], number[]]): { seat: Seat; tile: number } {
  const all = SEATS.flatMap((seat) => hands[seat].map((tile) => ({ seat, tile })));
  const doubles = all.filter((x) => isDouble(x.tile));
  const worth = (tile: number): number => pipsOf(tile) * 10 + TILES[tile]!.hi;
  return (doubles.length ? doubles : all).reduce((best, x) => (worth(x.tile) > worth(best.tile) ? x : best));
}

function setup(rules: DominoRules, cur: SeedCursor, ctx: SetupContext): DominoState {
  const lifted = ctx.headStart?.forSeat;
  const short = lifted !== undefined && rules.target === 1 ? lifted : undefined;
  const scores: [number, number] = [0, 0];
  if (lifted !== undefined && rules.target !== 1) scores[lifted] = rules.target === 50 ? 10 : 20;

  const base = (dealt: Dealt): DominoState => ({
    cur, rules, phase: 'play', round: 1, lead: ctx.firstSeat, turn: ctx.firstSeat, hands: dealt.hands, bones: dealt.bones,
    line: [], start: 0, voids: [0, 0], drew: [0, 0], scores, rounds: [], last: null, winner: null,
  });
  if (rules.opening === 'seat') return base(dealFrom(cur, 'round1', short));

  for (let n = 1; ; n++) {
    const dealt = dealFrom(cur, n === 1 ? 'round1' : `round1-${n}`, short);
    const { seat, tile } = opener(dealt.hands);
    const { hi, lo } = TILES[tile]!;
    dealt.hands[seat] = dealt.hands[seat].filter((id) => id !== tile);
    const s: DominoState = {
      ...base(dealt), lead: seat, turn: otherSeat(seat), line: [{ id: tile, l: hi, r: lo }], last: { seat, end: 'R' },
    };
    // a Block round that jams before anybody has moved is no round at all
    if (rules.variant === 'draw' || SEATS.some((x) => s.hands[x].some((id) => fitsAt(s, id) !== ''))) return s;
  }
}

// ---- playing -------------------------------------------------------------------------------------------------------

/** The chain with one more tile, turned so that the touching halves match. */
export function withTile(s: Pick<DominoState, 'line' | 'start'>, tile: number, end: End): Pick<DominoState, 'line' | 'start'> {
  const { hi, lo } = TILES[tile]!;
  const e = ends(s);
  if (!e) return { line: [{ id: tile, l: hi, r: lo }], start: 0 };
  if (end === 'L') return { line: [{ id: tile, l: hi === e[0] ? lo : hi, r: e[0] }, ...s.line], start: s.start + 1 };
  return { line: [...s.line, { id: tile, l: e[1], r: hi === e[1] ? lo : hi }], start: s.start };
}

const setAt = <T>(pair: readonly [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, pair[1]] : [pair[0], value]);

function endRound(s: DominoState, seat: Seat, how: How, dbl: boolean): Applied<DominoState, DominoEvent> {
  const pips: [number, number] = [pipSum(s.hands[0]), pipSum(s.hands[1])];
  const w: Seat | null = how === 'out' ? seat : pips[0] === pips[1] ? null : pips[0] < pips[1] ? 0 : 1;
  const other = w === null ? null : pips[otherSeat(w)];
  const pts = w === null || other === null ? 0 : how === 'out' || s.rules.blocked === 'total' ? other : other - pips[w];
  const record: RoundRecord = { w, how, pts, pips, dbl, drew: s.drew, left: [s.hands[0], s.hands[1]] };
  const scores = w === null ? s.scores : setAt(s.scores, w, s.scores[w] + pts);
  const rounds = [...s.rounds, record];
  const next: DominoState = { ...s, phase: 'between', turn: w ?? otherSeat(s.lead), scores, rounds };
  if (w !== null && (s.rules.target === 1 || scores[w] >= s.rules.target)) {
    next.phase = 'over';
    next.winner = w;
    next.why = 'target';
  } else if (rounds.length >= CAP) {
    next.phase = 'over';
    next.winner = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
    next.why = 'cap';
  }
  return { state: next, events: [{ t: 'round', seat, winner: w, how, pts, pips }] };
}

function lay(s: DominoState, m: { tile: number; end: End }, seat: Seat): Applied<DominoState, DominoEvent> {
  const placed: DominoState = {
    ...s, ...withTile(s, m.tile, m.end), hands: setAt(s.hands, seat, s.hands[seat].filter((id) => id !== m.tile)), last: { seat, end: m.end },
  };
  const event: DominoEvent = { t: 'lay', seat, tile: m.tile, end: m.end, ...(s.line.length ? {} : { first: true as const }) };
  const how: How | null = placed.hands[seat].length === 0 ? 'out' : jam(placed);
  if (!how) return { state: { ...placed, turn: otherSeat(seat) }, events: [event] };
  const done = endRound(placed, seat, how, how === 'out' && isDouble(m.tile));
  return { state: done.state, events: [event, ...done.events] };
}

function draw(s: DominoState, seat: Seat): Applied<DominoState, DominoEvent> {
  const [a, b] = ends(s)!;
  let count = 0;
  let fits = false;
  while (!fits && s.bones.length - count > FLOOR) {
    fits = fitsAt(s, s.bones[count]!) !== '';
    count += 1;
  }
  const tiles = s.bones.slice(0, count);
  const kept = fits ? count - 1 : count;
  const next: DominoState = {
    ...s, hands: setAt(s.hands, seat, sorted([...s.hands[seat], ...tiles])), bones: s.bones.slice(count),
    drew: setAt(s.drew, seat, s.drew[seat] + count),
    // a tile that stayed says nothing about older missing numbers, but it holds neither end
    voids: setAt(s.voids, seat, (kept > 0 ? 0 : s.voids[seat]) | bit(a) | bit(b)),
  };
  const event: DominoEvent = { t: 'draw', seat, count, left: next.bones.length, fits, secret: { tiles } };
  const how = fits ? null : jam(next);
  if (!how) return { state: next, events: [event] };
  const done = endRound(next, seat, how, false);
  return { state: done.state, events: [event, ...done.events] };
}

function deal(s: DominoState, seat: Seat): Applied<DominoState, DominoEvent> {
  const round = s.round + 1;
  return {
    state: {
      ...s, ...dealFrom(s.cur, `round${round}`), phase: 'play', round, lead: seat, turn: seat, line: [], start: 0,
      voids: [0, 0], drew: [0, 0], last: null,
    },
    events: [{ t: 'deal', seat, round }],
  };
}

function apply(s: DominoState, m: DominoMove, seat: Seat): Applied<DominoState, DominoEvent> {
  const no = explainIllegal(s, m, seat);
  if (no !== null) throw new IllegalMoveError(no);
  switch (m.t) {
    case 'play': return lay(s, m, seat);
    case 'draw': return draw(s, seat);
    case 'deal': return deal(s, seat);
    case 'pass': {
      const [a, b] = ends(s)!;
      return { state: { ...s, voids: setAt(s.voids, seat, s.voids[seat] | bit(a) | bit(b)), turn: otherSeat(seat) }, events: [{ t: 'pass', seat }] };
    }
  }
}

/** Why not? Takes a move, or the id of a tile somebody tapped. Null when it is fine. */
function explainIllegal(s: DominoState, attempt: unknown, seat: Seat): string | null {
  if (s.phase === 'over') return WHY.over;
  if (s.turn !== seat) return s.phase === 'between' ? WHY.theyDeal : WHY.turn;
  const m = (typeof attempt === 'number' ? { t: 'tile', tile: attempt } : attempt) as { t?: unknown; tile?: unknown; end?: unknown } | null;
  if (typeof m !== 'object' || m === null) return WHY.odd;
  if (s.phase === 'between') return m.t === 'deal' ? null : WHY.dealFirst;

  const mine = s.hands[seat];
  const anyFits = mine.some((id) => fitsAt(s, id) !== '');
  switch (m.t) {
    case 'draw':
      if (anyFits) return WHY.noDraw;
      if (s.rules.variant === 'block') return WHY.block;
      return canDraw(s) ? null : WHY.floor;
    case 'pass': return anyFits ? WHY.noPass : canDraw(s) ? WHY.drawFirst : null;
    case 'tile':
    case 'play': {
      const tile = m.tile;
      if (typeof tile !== 'number' || !isFace(tile) || !mine.includes(tile)) return WHY.notYours;
      const at = fitsAt(s, tile);
      if (at === '') {
        const [a, b] = ends(s)!;
        return anyFits ? needs(a, b) : canDraw(s) ? WHY.drawFirst : WHY.nothing;
      }
      if (m.t === 'tile') return null;
      if (m.end !== 'L' && m.end !== 'R') return WHY.odd;
      if (at.includes(m.end)) return null;
      return s.line.length ? WHY.otherEnd : WHY.odd;
    }
    default: return m.t === 'deal' ? WHY.stillPlaying : WHY.odd;
  }
}

// ---- hidden hands --------------------------------------------------------------------------------------------------

const mask = (ids: readonly number[]): number[] => ids.map(() => HIDDEN);

function viewFor(s: DominoState, viewer: Seat | 'spectator'): DominoState {
  if (s.phase !== 'play') return s;
  return { ...s, hands: [viewer === 0 ? s.hands[0] : mask(s.hands[0]), viewer === 1 ? s.hands[1] : mask(s.hands[1])], bones: mask(s.bones) };
}

/** True for a draw, a pass, a deal, and any lay that ends the round. */
function reveals(s: DominoState, m: DominoMove): boolean {
  if (m.t !== 'play') return true;
  if (s.phase !== 'play' || fitsAt(s, m.tile) === '') return false;
  const hand = s.hands[s.turn].filter((id) => id !== m.tile);
  return hand.length === 0 || jam({ ...s, ...withTile(s, m.tile, m.end), hands: setAt(s.hands, s.turn, hand) }) !== null;
}

function outcome(s: DominoState): Outcome | null {
  if (s.phase !== 'over') return null;
  if (s.winner === null) return { kind: 'draw', reason: 'cap' };
  return { kind: 'win', winner: s.winner, reason: s.why ?? 'target', margin: Math.abs(s.scores[0] - s.scores[1]) };
}

// ---- words and codes -----------------------------------------------------------------------------------------------

function describe(e: DominoEvent, names: [string, string]): string {
  const S = names[e.seat];
  const line = (): string => {
    switch (e.t) {
      case 'lay': return fill(e.first ? LOG.lead : LOG.lay, { S, tile: tileName(e.tile), side: e.end === 'L' ? 'left' : 'right' });
      case 'draw': return fill(e.fits ? LOG.draw : LOG.drawNothing, { S, n: e.count, left: e.left });
      case 'pass': return fill(LOG.pass, { S });
      case 'deal': return fill(LOG.deal, { S, round: e.round });
      case 'round':
        if (e.winner === null) return LOG.level;
        return fill(e.how === 'out' ? LOG.out : LOG.jam, { W: names[e.winner], pts: points(e.pts) });
    }
  };
  return tidy(line());
}

export const encodeMove = (m: DominoMove): string => (m.t === 'play' ? `${m.tile}${m.end}` : m.t === 'deal' ? 'n' : m.t === 'draw' ? 'd' : 'p');

export function decodeMove(text: string): DominoMove {
  if (text === 'd') return { t: 'draw' };
  if (text === 'p') return { t: 'pass' };
  if (text === 'n') return { t: 'deal' };
  const found = /^(\d{1,2})([LR])$/.exec(text);
  const tile = found ? Number(found[1]) : -1;
  if (!found || !isFace(tile) || String(tile) !== found[1]) throw new Error(`Not a domino move: ${text}`);
  return { t: 'play', tile, end: found[2] as End };
}

export const game: TableGame<DominoState, DominoMove, DominoEvent, DominoRules> = {
  id: 'table-dominoes',
  version: 1,
  setup, toMove, legalMoves, apply, outcome, viewFor, reveals, explainIllegal, describe,
  encode: encodeMove,
  decode: decodeMove,
  scores: (s) => s.scores,
  forced: (s, seat) => {
    const all = legalMoves(s, seat);
    return all.length === 1 && all[0]!.t === 'pass' ? all[0]! : null;
  },
};

// ---- playback ------------------------------------------------------------------------------------------------------

/** The masked position one event later. A round's end and a deal show things an event does not carry: the next view has them. */
export function step(s: DominoState, e: DominoEvent): DominoState {
  const mine = s.hands[e.seat];
  switch (e.t) {
    case 'lay': {
      const at = mine.includes(e.tile) ? mine.indexOf(e.tile) : 0;
      return { ...s, ...withTile(s, e.tile, e.end), hands: setAt(s.hands, e.seat, mine.filter((_, i) => i !== at)), last: { seat: e.seat, end: e.end } };
    }
    case 'draw': {
      const tiles = e.secret?.tiles ?? Array.from({ length: e.count }, () => HIDDEN);
      return {
        ...s, hands: setAt(s.hands, e.seat, [...mine, ...tiles]), bones: s.bones.slice(0, e.left),
        drew: setAt(s.drew, e.seat, s.drew[e.seat] + e.count),
      };
    }
    default: return s;
  }
}

// ---- after the match -----------------------------------------------------------------------------------------------

const jammed = (r: RoundRecord): boolean => r.how !== 'out';

export function scoreLines(s: DominoState): BreakdownLine[] {
  const count = (test: (r: RoundRecord, seat: Seat) => boolean): [number, number] =>
    [s.rounds.filter((r) => test(r, 0)).length, s.rounds.filter((r) => test(r, 1)).length];
  return [
    { label: SCORE_LABELS.points, values: [s.scores[0], s.scores[1]] },
    { label: SCORE_LABELS.rounds, values: count((r, seat) => r.w === seat) },
    { label: SCORE_LABELS.jams, values: count((r, seat) => r.w === seat && jammed(r)) },
  ];
}

type Turns = readonly TurnRecord<DominoMove, DominoEvent>[];

/** Who led each round, oldest first; null when the move list that would tell is gone. */
function leaders(final: DominoState, turns: Turns): Seat[] | null {
  if (final.round === 1) return [final.lead];
  const first = turns[0]?.n === 1 ? turns[0].events[0] : undefined;
  if (!first) return null;
  const out: Seat[] = [final.rules.opening === 'double' ? otherSeat(first.seat) : first.seat];
  for (const r of final.rounds.slice(0, final.round - 1)) out.push(r.w ?? otherSeat(out[out.length - 1]!));
  return out;
}

export function luck(turns: Turns, final: DominoState, names: [string, string]): LuckReport | null {
  if (final.rules.variant === 'block') return null;
  const open: [number, number] = final.phase === 'play' ? final.drew : [0, 0];
  const drew = SEATS.map((seat) => final.rounds.reduce((sum, r) => sum + r.drew[seat], open[seat])) as [number, number];
  const most: Seat = drew[1] > drew[0] ? 1 : 0;
  const less = otherSeat(most);
  const best = SEATS.map((seat) => final.rounds.reduce((top, r) => (r.w === seat ? Math.max(top, r.pts) : top), 0));
  const led = leaders(final, turns);
  return {
    headline: drew[0] === drew[1]
      ? LUCK.same
      : tidy(fill(LUCK.headline, { S: names[most], n: drew[most], tiles: drew[most] === 1 ? 'tile' : 'tiles', other: names[less], m: drew[less] })),
    lines: [
      { label: LUCK.drawn, values: [String(drew[0]), String(drew[1])] },
      { label: LUCK.biggest, values: [String(best[0]), String(best[1])] },
      ...(led ? [{ label: LUCK.led, values: [String(led.filter((x) => x === 0).length), String(led.filter((x) => x === 1).length)] as [string, string] }] : []),
    ],
  };
}

export function featsOf(final: DominoState, turns: Turns): Feat[] {
  const { rounds, winner, scores } = final;
  const feats: Feat[] = [];
  if (final.phase === 'over' && winner !== null) {
    if (rounds.some((r) => r.w === winner && jammed(r) && Math.abs(r.pips[0] - r.pips[1]) === 1)) {
      feats.push({ id: 'one-pip', line: FEATS.onePip, seat: winner, feed: true });
    }
    const other = otherSeat(winner);
    const won = (seat: Seat, upTo: number): number => rounds.slice(0, upTo).reduce((sum, r) => sum + (r.w === seat ? r.pts : 0), 0);
    const from = SEATS.map((seat) => scores[seat] - won(seat, rounds.length)); // a Head Start
    const behind = Math.max(0, ...rounds.map((_, i) => from[other]! + won(other, i + 1) - from[winner]! - won(winner, i + 1)));
    if (behind >= 40) feats.push({ id: 'comeback', line: fill(FEATS.comeback, { n: behind }), seat: winner, feed: true });
    const end = rounds[rounds.length - 1];
    if (end?.w === winner && end.dbl) {
      const lays = turns.flatMap((t) => t.events).filter((e) => e.t === 'lay');
      const tile = lays[lays.length - 1]?.tile;
      const line = tile !== undefined && isDouble(tile) ? fill(FEATS.doubleOut, { n: numberWord(TILES[tile]!.hi) }) : FEATS.doubleOutPlain;
      feats.push({ id: 'double-out', line, seat: winner, feed: true });
    }
  }
  const haul = rounds.reduce<RoundRecord | null>((top, r) => (r.pts > (top?.pts ?? 0) ? r : top), null);
  if (haul && haul.w !== null && haul.pts >= 40) feats.push({ id: 'big-haul', line: fill(FEATS.bigHaul, { pts: haul.pts }), seat: haul.w, feed: false });
  return feats;
}
