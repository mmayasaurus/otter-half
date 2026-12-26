// The rules of Ten Thousand, all of them, and nothing else. Pure: it also runs in the Tide's worker.
//
// `keep` always means slots 0 to 5 in ascending order. "Pot" is the engine's word for what the screen calls the basket.
import { BLANK, countFaces, describeRoll, rerollUnheld, rollEvent } from '@/kits/table-dice-kit';
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { BreakdownLine, Feat, LuckReport, Outcome, Seat, SeedCursor, TableEvent, TableGame, TurnRecord } from '@/kits/table-core-kit';
import { FEATS, LOG, LUCK, SCORE_LABELS, SET_NAMES, WHY } from './content';

export type TenRules = {
  /** 5000 | 2500 | 10000 */
  target: number;
  /** Smallest first bank of the match for each seat: 0 | 500. */
  opening: number;
  threePairs: 1500 | 750 | 500;
  /** 'flat': four of a kind is 1,000. 'double': twice the triple. */
  fourKind: 'flat' | 'double';
};
export const CLASSIC: TenRules = { target: 5000, opening: 0, threePairs: 1500, fourKind: 'flat' };
export const DICE = 6;
export const TURN_CAP = 50;
const HEAD_START_POINTS = 500;

export type SetKey = 'one' | 'five' | 'three' | 'four' | 'fiveKind' | 'six' | 'straight' | 'pairs' | 'triples';
export type ScoredSet = { k: SetKey; face?: number; points: number };
export type DicePick = { keep: number[]; points: number; sets: ScoredSet[] };

export type TenState = {
  cur: SeedCursor;
  rules: TenRules;
  /** Banked. */
  scores: [number, number];
  /** Has this seat banked at least once? */
  opened: [boolean, boolean];
  first: Seat;
  turn: Seat;
  /** 'roll' = a turn starts, 'pick' = dice are waiting to be chosen. */
  phase: 'roll' | 'pick' | 'over';
  /** Six slots; BLANK before the first throw. */
  dice: number[];
  /** Set aside this turn; stays for show after the turn ends. */
  locked: boolean[];
  /** The basket, without the current pick. */
  pot: number;
  /** Hot dice so far this turn. */
  hot: number;
  /** Rolls so far in the match; the tray's rollId. */
  rollNo: number;
  /** The seat that reached the target first. */
  final: Seat | null;
  /** Completed turns. */
  turns: [number, number];
  /** How the previous turn ended. */
  last: { seat: Seat; t: 'bank' | 'bust'; points: number } | null;
  tally: {
    /** thrown[seat][n] = rolls of n dice; index 0 is unused. */
    thrown: [number[], number[]];
    busts: [number, number];
    best: [number, number];
    hots: [number, number];
    topHot: [number, number];
  };
  over: Outcome | null;
};

export type TenMove = { t: 'roll'; keep: number[] } | { t: 'bank'; keep: number[] };

export type TenEvent = TableEvent & (
  | { t: 'keep'; seat: Seat; slots: number[]; dice: number[]; sets: ScoredSet[]; points: number; pot: number }
  | { t: 'hot'; seat: Seat; pot: number }
  | { t: 'roll'; seat: Seat; dice: number[]; kept: boolean[] }
  | { t: 'bust'; seat: Seat; lost: number }
  | { t: 'bank'; seat: Seat; points: number; total: number }
  /** `seat` is who gets the last turn. */
  | { t: 'last'; seat: Seat; toBeat: number; target: number }
);

// ---- scoring ---------------------------------------------------------------------------------------------------

export interface Score { points: number; sets: ScoredSet[] }

const totalOf = (sets: ScoredSet[]): number => sets.reduce((sum, s) => sum + s.points, 0);
const tripleOf = (face: number): number => (face === 1 ? 1000 : face * 100);
const SINGLE: Record<number, { k: SetKey; points: number }> = { 1: { k: 'one', points: 100 }, 5: { k: 'five', points: 50 } };

function group(face: number, size: number, rules: TenRules): ScoredSet {
  if (size === 3) return { k: 'three', face, points: tripleOf(face) };
  if (size === 4) return { k: 'four', face, points: rules.fourKind === 'double' ? 2 * tripleOf(face) : 1000 };
  return size === 5 ? { k: 'fiveKind', face, points: 2000 } : { k: 'six', face, points: 3000 };
}

const better = (a: ScoredSet[] | null, b: ScoredSet[] | null): ScoredSet[] | null => {
  if (!a || !b) return a ?? b;
  const gap = totalOf(b) - totalOf(a);
  return gap > 0 || (gap === 0 && b.length < a.length) ? b : a;
};

/** The best way to use every one of `n` dice of one face. */
function bestOfFace(face: number, n: number, rules: TenRules): ScoredSet[] | null {
  const single = SINGLE[face];
  const singles = (count: number): ScoredSet[] => Array.from({ length: count }, () => ({ ...single!, face }));
  let best = single ? singles(n) : null;
  for (let size = 3; size <= n; size++) {
    if (size < n && !single) continue;
    best = better(best, [group(face, size, rules), ...(size < n ? singles(n - size) : [])]);
  }
  return best;
}

// There are only 923 different handfuls and six ways to score them, and every screen and every bot move asks about
// dozens, so each is worked out once. The key counts each face in base 7.
const known = new Map<number, Score | null>();
const PLACE = [1, 7, 49, 343, 2401, 16_807, 117_649];
const WAYS = { 1500: 0, 750: 1, 500: 2 } as const;

/** The best total over every way of splitting ALL these dice into sets, or null when one of them cannot be used. */
export function scoreSet(values: readonly number[], rules: TenRules): Readonly<Score> | null {
  if (values.length === 0) return null;
  let key = 0;
  for (const v of values) key += PLACE[v]!;
  key = key * 6 + WAYS[rules.threePairs] * 2 + (rules.fourKind === 'double' ? 1 : 0);
  let score = known.get(key);
  if (score === undefined) known.set(key, (score = workOut(values, rules)));
  return score;
}

function workOut(values: readonly number[], rules: TenRules): Score | null {
  const counts = countFaces(values);
  if (counts.reduce((a, b) => a + b, 0) !== values.length) return null; // a blank slot scores nothing
  let whole: ScoredSet[] | null = null;
  if (values.length === DICE) {
    const some = counts.filter((n) => n > 0);
    if (some.length === 6) whole = [{ k: 'straight', points: 1500 }];
    else if (some.length === 2 && some.every((n) => n === 3)) whole = [{ k: 'triples', points: 2500 }];
    else if (some.every((n) => n % 2 === 0)) whole = [{ k: 'pairs', points: rules.threePairs }];
  }
  let split: ScoredSet[] | null = [];
  for (let face = 1; face <= 6 && split; face++) {
    if (counts[face] === 0) continue;
    const part = bestOfFace(face, counts[face]!, rules);
    split = part && [...split, ...part];
  }
  const sets = better(whole, split);
  return sets && { points: totalOf(sets), sets };
}

// ---- picks -----------------------------------------------------------------------------------------------------

type Tray = Pick<TenState, 'dice' | 'locked' | 'rules' | 'phase'>;


const isFree = (s: Tray, i: number): boolean => s.locked[i] !== true;
const freeSlots = (s: Tray): number[] => s.dice.flatMap((_, i) => (isFree(s, i) ? [i] : []));
const valuesAt = (s: Tray, keep: readonly number[]): number[] => keep.map((i) => s.dice[i]!);
export const scoreOf = (s: Tray, keep: readonly number[]): Readonly<Score> | null => scoreSet(valuesAt(s, keep), s.rules);

/** Every legal pick, in the order of its slots read as a binary number. */
export function validPicks(s: Tray): DicePick[] {
  if (s.phase !== 'pick') return [];
  const free = freeSlots(s);
  const out: DicePick[] = [];
  for (let mask = 1; mask < 1 << free.length; mask++) {
    const keep = free.filter((_, j) => mask & (1 << j));
    const score = scoreOf(s, keep);
    if (score) out.push({ keep, ...score });
  }
  return out;
}

/** Slot `i` is part of some legal pick. */
export const canScore = (s: Tray, i: number): boolean => validPicks(s).some((p) => p.keep.includes(i));

const lowerSlots = (a: number[], b: number[]): number => {
  const at = a.findIndex((v, i) => v !== b[i]);
  return at < 0 ? 0 : a[at]! - (b[at] ?? 0);
};
const firstBy = (picks: DicePick[], order: (a: DicePick, b: DicePick) => number): DicePick | null => [...picks].sort(order)[0] ?? null;
const richest = (a: DicePick, b: DicePick): number => b.points - a.points || a.keep.length - b.keep.length || lowerSlots(a.keep, b.keep);
const smallest = (a: DicePick, b: DicePick): number => a.keep.length - b.keep.length || b.points - a.points || lowerSlots(a.keep, b.keep);

/** Most points; ties: fewer dice, then the lowest slots. */
export const bestPick = (s: Tray): number[] => firstBy(validPicks(s), richest)?.keep ?? [];

/** What the pick becomes after a tap on die `i`: always empty or legal. A die that cannot score changes nothing. */
export function tapPick(s: Tray, pick: readonly number[], i: number): number[] {
  const all = validPicks(s);
  if (pick.includes(i)) {
    const rest = pick.filter((j) => j !== i);
    return firstBy(all.filter((p) => p.keep.every((j) => rest.includes(j))), richest)?.keep ?? [];
  }
  const wanted = [...pick, i];
  return firstBy(all.filter((p) => wanted.every((j) => p.keep.includes(j))), smallest)?.keep ?? [...pick];
}

/** The least the whole basket must hold before this seat may bank. */
export function bankFloor(s: TenState, seat: Seat): number {
  const rival = otherSeat(seat);
  return Math.max(s.opened[seat] ? 0 : s.rules.opening, s.final === rival ? s.scores[rival] - s.scores[seat] : 0);
}

/** Points still missing before this pick could be banked; null when the pick itself is not legal. */
export function shortOf(s: TenState, pick: readonly number[]): number | null {
  const score = s.phase === 'pick' ? scoreOf(s, pick) : null;
  return score && Math.max(0, bankFloor(s, s.turn) - s.pot - score.points);
}
export const canBank = (s: TenState, pick: readonly number[]): boolean => shortOf(s, pick) === 0;

/** How many dice the next roll would throw. Six set aside means six fresh ones. */
export function diceAfter(s: Tray, pick: readonly number[]): number {
  return s.phase === 'pick' ? freeSlots(s).length - pick.length || DICE : DICE;
}

/** The exact chance that a roll of n dice scores nothing; the same for every rules option. Index 0 is unused. */
export const BUST_CHANCE: readonly number[] = [0, 4 / 6, 16 / 36, 60 / 216, 204 / 1296, 600 / 7776, 1080 / 46656];

// ---- the engine ------------------------------------------------------------------------------------------------

const isKeep = (keep: unknown): keep is number[] =>
  Array.isArray(keep) && keep.every((v, i) => Number.isInteger(v) && v >= 0 && v < DICE && (i === 0 || v > keep[i - 1]));

/** One die, on its own terms: why it is not on offer. */
export function whyDie(s: Tray, i: number): string | null {
  if (s.phase !== 'pick') return WHY.rollFirst;
  if (!isFree(s, i)) return WHY.kept;
  if (canScore(s, i)) return null;
  const face = s.dice[i]!;
  return freeSlots(s).filter((j) => s.dice[j] === face).length === 1 ? WHY.lone(face) : WHY.pair(face);
}

/** A friendly sentence for a move the rules refuse, or null when it is fine. */
export function whyNot(s: TenState, m: TenMove, seat: Seat): string | null {
  if (s.over) return WHY.over;
  if (s.turn !== seat) return WHY.notYou;
  if (!isKeep(m.keep) || (m.t !== 'roll' && m.t !== 'bank')) return WHY.combination;
  if (s.phase === 'roll') return m.t === 'roll' && m.keep.length === 0 ? null : WHY.rollFirst;
  if (m.keep.length === 0) return WHY.nothing;
  if (m.keep.some((i) => !isFree(s, i))) return WHY.kept;
  const score = scoreOf(s, m.keep);
  if (!score) return (m.keep.length === 1 && whyDie(s, m.keep[0]!)) || WHY.combination;
  if (m.t === 'roll') return null;
  const total = s.pot + score.points;
  const floor = bankFloor(s, seat);
  if (total >= floor) return null;
  const behind = s.final === null ? 0 : s.scores[s.final] - s.scores[seat];
  return floor === behind ? WHY.behind(floor - total) : WHY.opening(floor, floor - total);
}

/** The turn is over: whose go is it now, or who has won? Works on the copy `apply` is building. */
function endTurn(s: TenState, how: 'bank' | 'bust', points: number): void {
  const seat = s.turn;
  const other = otherSeat(seat);
  s.last = { seat, t: how, points };
  s.turns[seat] += 1;
  s.pot = 0;
  s.hot = 0;
  const reason = s.final === other ? 'target' : s.final === null && Math.min(...s.turns) >= TURN_CAP ? 'fifty-turns' : null;
  if (!reason) {
    s.turn = other;
    s.phase = 'roll';
    return;
  }
  const lead = s.scores[0] - s.scores[1];
  s.phase = 'over';
  s.over = lead === 0 ? { kind: 'draw', reason: 'level' } : { kind: 'win', winner: lead > 0 ? 0 : 1, reason, margin: Math.abs(lead) };
}

const pair = <T>(p: readonly [T, T]): [T, T] => [p[0], p[1]];
/** Everything `apply` writes to is new; it runs for every candidate of a test or a replay, so no deep clone. */
const copyOf = (s: TenState): TenState => {
  const { thrown, busts, best, hots, topHot } = s.tally;
  return {
    ...s, scores: pair(s.scores), opened: pair(s.opened), dice: [...s.dice], locked: [...s.locked], turns: pair(s.turns),
    tally: { thrown: [[...thrown[0]], [...thrown[1]]], busts: pair(busts), best: pair(best), hots: pair(hots), topHot: pair(topHot) },
  };
};

function apply(before: TenState, m: TenMove, seat: Seat): { state: TenState; events: TenEvent[] } {
  const refused = whyNot(before, m, seat);
  if (refused) throw new IllegalMoveError(refused);
  const s = copyOf(before);
  const events: TenEvent[] = [];
  const { tally } = s;

  if (s.phase === 'pick') {
    const { points, sets } = scoreOf(s, m.keep)!;
    for (const i of m.keep) s.locked[i] = true;
    s.pot += points;
    events.push({ t: 'keep', seat, slots: [...m.keep], dice: valuesAt(s, m.keep), sets: sets.map((set) => ({ ...set })), points, pot: s.pot });
  }

  if (m.t === 'bank') {
    const banked = s.pot;
    s.scores[seat] += banked;
    s.opened[seat] = true;
    tally.best[seat] = Math.max(tally.best[seat], banked);
    events.push({ t: 'bank', seat, points: banked, total: s.scores[seat] });
    if (s.final === null && s.scores[seat] >= s.rules.target) {
      s.final = seat;
      events.push({ t: 'last', seat: otherSeat(seat), toBeat: s.scores[seat], target: s.rules.target });
    }
    endTurn(s, 'bank', banked);
    return { state: s, events };
  }

  if (s.phase === 'roll') s.locked.fill(false);
  else if (s.locked.every(Boolean)) {
    s.locked.fill(false);
    s.hot += 1;
    tally.hots[seat] += 1;
    tally.topHot[seat] = Math.max(tally.topHot[seat], s.hot);
    events.push({ t: 'hot', seat, pot: s.pot });
  }
  const thrown = rerollUnheld(s.cur, s.dice, s.locked);
  s.cur = thrown.cur;
  s.dice = thrown.dice;
  s.rollNo += 1;
  s.phase = 'pick';
  tally.thrown[seat][thrown.rolled]! += 1;
  events.push({ ...rollEvent(seat, s.dice, thrown.kept), t: 'roll', seat, kept: thrown.kept });

  if (validPicks(s).length === 0) {
    tally.busts[seat] += 1;
    events.push({ t: 'bust', seat, lost: s.pot });
    endTurn(s, 'bust', s.pot);
  }
  return { state: s, events };
}

function legalMoves(s: TenState, seat: Seat): TenMove[] {
  if (s.over || s.turn !== seat) return [];
  if (s.phase === 'roll') return [{ t: 'roll', keep: [] }];
  const floor = bankFloor(s, seat);
  return validPicks(s).flatMap(({ keep, points }): TenMove[] => [
    { t: 'roll', keep },
    ...(s.pot + points >= floor ? [{ t: 'bank' as const, keep: [...keep] }] : []),
  ]);
}

export const game: TableGame<TenState, TenMove, TenEvent, TenRules> = {
  id: 'table-ten-thousand',
  version: 1,
  setup(rules, seed, ctx) {
    const scores: [number, number] = [0, 0];
    if (ctx.headStart) scores[ctx.headStart.forSeat] = HEAD_START_POINTS;
    const none = (): number[] => new Array<number>(DICE + 1).fill(0);
    return {
      cur: seed, rules: { ...CLASSIC, ...rules }, scores, opened: [false, false], first: ctx.firstSeat, turn: ctx.firstSeat, phase: 'roll',
      dice: new Array<number>(DICE).fill(BLANK), locked: new Array<boolean>(DICE).fill(false), pot: 0, hot: 0, rollNo: 0, final: null,
      turns: [0, 0], last: null, tally: { thrown: [none(), none()], busts: [0, 0], best: [0, 0], hots: [0, 0], topHot: [0, 0] }, over: null,
    };
  },
  toMove: (s) => (s.over ? null : s.turn),
  legalMoves,
  apply,
  outcome: (s) => s.over,
  scores: (s) => [s.scores[0], s.scores[1]],
  reveals: (_s, m) => m.t === 'roll',
  // No `forced`: the opening roll is the only legal move, but playing it by itself would put my partner's throw
  // inside my bank, and take away their throw and my Undo.
  explainIllegal: (s, attempt, seat) => whyNot(s, attempt as TenMove, seat),
  describe(e, names) {
    const name = names[e.seat];
    switch (e.t) {
      case 'keep': return LOG.keep(name, e.dice, e.points);
      case 'hot': return LOG.hot(name, e.pot);
      case 'roll': return describeRoll(name, e.dice.filter((_, i) => !e.kept[i]));
      case 'bust': return LOG.bust(name, e.lost);
      case 'bank': return LOG.bank(name, e.points, e.total);
      case 'last': return LOG.last(names[otherSeat(e.seat)], name, e.target, e.toBeat);
    }
  },
  encode: (m) => `${m.t === 'roll' ? 'r' : 'b'}${m.keep.map((i) => i + 1).join('')}`,
  decode(text) {
    const keep = [...text.slice(1)].map((c) => Number(c) - 1);
    if (!/^[rb][1-6]*$/.test(text) || !isKeep(keep)) throw new Error(`not a move of this game: "${text}"`);
    return { t: text.startsWith('r') ? 'roll' : 'bank', keep };
  },
};

// ---- playback --------------------------------------------------------------------------------------------------

/** What the View draws while a commit plays. */
export type Frame = Pick<TenState, 'dice' | 'locked' | 'pot' | 'scores'>;
export const frameOf = (s: TenState): Frame => ({ dice: s.dice, locked: s.locked, pot: s.pot, scores: s.scores });

/** The picture after one event. Over a whole commit it ends on the picture of the resulting state. */
export function applyEvent(f: Frame, e: TenEvent): Frame {
  switch (e.t) {
    case 'keep': return { ...f, locked: f.locked.map((on, i) => on || e.slots.includes(i)), pot: e.pot };
    case 'hot': return { ...f, locked: f.locked.map(() => false) };
    case 'roll': return { ...f, dice: e.dice, locked: e.kept };
    case 'bust': return { ...f, pot: 0 };
    case 'bank': return { ...f, pot: 0, scores: e.seat === 0 ? [e.total, f.scores[1]] : [f.scores[0], e.total] };
    case 'last': return f;
  }
}

export const nameOfSet = (set: ScoredSet): string => SET_NAMES[set.k](set.face ?? 0);

// ---- after the match -------------------------------------------------------------------------------------------

/** Notable moments of a finished match, the winner's first. A match called off has none. */
export function featsOf(final: TenState, turns: readonly TurnRecord<TenMove, TenEvent>[]): Feat[] {
  const { over, tally } = final;
  if (!over) return [];
  const winner = over.kind === 'win' ? over.winner : null;
  const sixes = turns.flatMap((t) => t.events).flatMap((e) => (e.t === 'keep' && e.sets.some((x) => x.k === 'six') ? [e.seat] : []));
  const order: Seat[] = winner === 1 ? [1, 0] : [0, 1];
  return order.flatMap((seat): Feat[] => [
    ...(seat === winner && over.reason === 'target' && final.final !== seat ? [{ id: 'last-wave', line: FEATS.lastWave, seat, feed: true }] : []),
    ...(sixes.includes(seat) ? [{ id: 'six-kind', line: FEATS.sixKind, seat, feed: true }] : []),
    ...(tally.best[seat] >= 2000 ? [{ id: 'big-basket', line: FEATS.bigBasket(tally.best[seat]), seat, feed: true }] : []),
    ...(tally.topHot[seat] >= 2 ? [{ id: 'double-hot', line: FEATS.doubleHot, seat, feed: false }] : []),
    ...(final.turns[seat] >= 5 && tally.busts[seat] === 0 ? [{ id: 'dry-paws', line: FEATS.dryPaws, seat, feed: false }] : []),
  ]);
}

export function scoreLines(s: TenState): BreakdownLine[] {
  const { best, hots, busts } = s.tally;
  return [
    { label: SCORE_LABELS.turns, values: [...s.turns] },
    { label: SCORE_LABELS.best, values: [...best] },
    { label: SCORE_LABELS.hot, values: [...hots] },
    { label: SCORE_LABELS.busts, values: [...busts] },
  ];
}

const BAND = 1.5;
const FEW_ROLLS = 10;

/** Busts against what the odds promise for the very rolls that were made. */
export function luckOf(final: TenState): LuckReport | null {
  const { thrown, busts } = final.tally;
  const rolls = thrown.map((by) => by.reduce((a, b) => a + b, 0)) as [number, number];
  if (rolls[0] + rolls[1] < FEW_ROLLS) return null;
  const expected = thrown.map((by) => by.reduce((sum, times, n) => sum + times * BUST_CHANCE[n]!, 0)) as [number, number];
  return {
    headline: luckHeadline(busts[0] - expected[0], busts[1] - expected[1]),
    lines: [
      { label: LUCK.rolls, values: [String(rolls[0]), String(rolls[1])] },
      { label: LUCK.busts, values: [String(busts[0]), String(busts[1])] },
      // its own line and not `expected`: the card puts me on the left, and a joined pair would not turn with it
      { label: LUCK.expected, values: [expected[0].toFixed(1), expected[1].toFixed(1)] },
    ],
  };
}

/** `d0`, `d1`: busts above what the odds promised each seat. */
export function luckHeadline(d0: number, d1: number): string {
  if (Math.abs(d0 - d1) >= BAND) return LUCK.choosy;
  if (d0 + d1 >= BAND) return LUCK.choppy;
  return d0 + d1 <= -BAND ? LUCK.calm : LUCK.straight;
}
