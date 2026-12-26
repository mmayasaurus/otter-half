// The engine (spec section 4): two people hide a code for each other, crack them each at their own pace, compare afterwards. Pure.
import { HIDDEN, IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Applied, Outcome, Seat, TableEvent, TableGame } from '@/kits/table-core-kit';
import { ILLEGAL, LOG, SYMBOLS } from './content';

/** Symbol indices, one per slot. */
export type Code = number[];
export interface CbRules {
  rounds: 1 | 3;
  size: 'classic' | 'hard';
  repeats: boolean;
}
export const CLASSIC: CbRules = { rounds: 3, size: 'classic', repeats: true };

/** A guess and its marks: `e` snug (right thing, right spot), `n` adrift (right thing, wrong spot). */
export interface Row {
  c: Code;
  e: number;
  n: number;
}
/** 'sealed' exists only in views: finished, but the result is not for you yet. */
export type End = 'cracked' | 'held' | 'sealed';

export interface RoundState {
  /** codes[s]: hidden BY seat s. */
  codes: [Code | null, Code | null];
  notes: [string | null, string | null];
  /** rows[s]: guesses MADE BY seat s, against the other seat's code. */
  rows: [Row[], Row[]];
  ends: [End | null, End | null];
}
export interface Shape {
  slots: number;
  symbols: number;
  repeats: boolean;
}
export interface CbState extends Shape {
  /** True in everything `viewFor` returns. */
  masked: boolean;
  slots: 4 | 5;
  symbols: 6 | 8;
  /** Guesses per round, before any Head Start. */
  base: 10 | 12;
  free: [number, number];
  rounds: RoundState[];
  points: [number, number];
  over: null | { kind: 'win'; winner: Seat; reason: 'points' | 'guesses'; margin: number } | { kind: 'draw'; reason: 'level' };
}

export type CbMove = { t: 'set'; code: Code; note?: string } | { t: 'guess'; code: Code };

export type CbEvent = TableEvent &
  (
    | { t: 'set'; seat: Seat; round: number; note: string | null }
    | { t: 'guess'; seat: Seat; round: number; row?: Row; secret?: { row: Row } }
    | { t: 'done'; seat: Seat; round: number; end?: 'cracked' | 'held'; used?: number; secret?: { end: 'cracked' | 'held'; used: number } }
    | { t: 'round'; round: number; winner: Seat | 'shared'; counted: [number, number]; held: [boolean, boolean]; points: [number, number] }
    | { t: 'match'; winner: Seat | null; reason: 'points' | 'guesses' | 'level'; points: [number, number] }
  );

export type Step = { t: 'set' | 'guess'; round: number } | null;

export const NOTE_MAX = 60;

// ---- codes and marks -------------------------------------------------------------------------------------------

export function feedback(secret: readonly number[], guess: readonly number[]): { e: number; n: number } {
  const counts = new Map<number, [number, number]>();
  let e = 0;
  secret.forEach((sym, i) => {
    if (sym === guess[i]) e += 1;
    counts.set(sym, [(counts.get(sym)?.[0] ?? 0) + 1, counts.get(sym)?.[1] ?? 0]);
  });
  for (const sym of guess) counts.set(sym, [counts.get(sym)?.[0] ?? 0, (counts.get(sym)?.[1] ?? 0) + 1]);
  let common = 0;
  for (const [a, b] of counts.values()) common += Math.min(a, b);
  return { e, n: common - e };
}

export const sameCode = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
export const digits = (code: readonly number[]): string => code.join('');
export const fromDigits = (text: string): Code => [...text].map(Number);

const codeLists = new Map<string, readonly Code[]>();
/** Every allowed code in ascending numeric order. Built once per shape. */
export function allCodes({ slots, symbols, repeats }: Shape): readonly Code[] {
  const key = `${slots}/${symbols}/${repeats}`;
  let list = codeLists.get(key);
  if (!list) {
    let grown: Code[] = [[]];
    for (let i = 0; i < slots; i++) {
      grown = grown.flatMap((head) => Array.from({ length: symbols }, (_, sym) => sym).filter((sym) => repeats || !head.includes(sym)).map((sym) => [...head, sym]));
    }
    list = grown;
    codeLists.set(key, list);
  }
  return list;
}
const moveLists = new Map<string, CbMove[]>();
/** The same codes as moves, built once too. */
function allMoves(shape: Shape, t: CbMove['t']): CbMove[] {
  const key = `${t}/${shape.slots}/${shape.symbols}/${shape.repeats}`;
  let list = moveLists.get(key);
  if (!list) moveLists.set(key, (list = allCodes(shape).map((code): CbMove => ({ t, code }))));
  return list;
}

// ---- where a seat stands ---------------------------------------------------------------------------------------

/** What this seat does next: hide 1, crack 1, hide 2, crack 2 … Null while it waits, and once it is over. */
export function step(s: CbState, seat: Seat): Step {
  if (s.over) return null;
  for (let r = 0; r < s.rounds.length; r++) {
    const q = s.rounds[r]!;
    if (q.codes[seat] === null) return { t: 'set', round: r };
    if (q.ends[seat] === null) return q.codes[otherSeat(seat)] !== null ? { t: 'guess', round: r } : null;
  }
  return null;
}

export const limitOf = (s: Pick<CbState, 'base' | 'free'>, seat: Seat): number => s.base + s.free[seat];
const complete = (q: RoundState): boolean => q.ends.every((end) => end === 'cracked' || end === 'held');
/** Rounds both have finished. They finish in order. */
export const completeRounds = (s: CbState): number => s.rounds.filter(complete).length;

export interface RoundScore {
  counted: [number, number];
  held: [boolean, boolean];
  winner: Seat | 'shared';
}
/** Null until both have finished it. */
export function roundScore(s: CbState, round: number): RoundScore | null {
  const q = s.rounds[round];
  if (!q || !complete(q)) return null;
  const count = (seat: Seat): number => (q.ends[seat] === 'held' ? s.base + 1 : Math.max(1, q.rows[seat].length - s.free[seat]));
  const counted: [number, number] = [count(0), count(1)];
  return { counted, held: [q.ends[0] === 'held', q.ends[1] === 'held'], winner: counted[0] === counted[1] ? 'shared' : counted[0] < counted[1] ? 0 : 1 };
}

function settle(s: CbState): CbState['over'] {
  const done = completeRounds(s);
  const lead = s.points[0] - s.points[1];
  const winner: Seat = lead > 0 ? 0 : 1;
  if (done === s.rounds.length ? lead !== 0 : Math.abs(lead) > s.rounds.length - done) return { kind: 'win', winner, reason: 'points', margin: Math.abs(lead) };
  if (done < s.rounds.length) return null;
  const [a, b] = totals(s);
  return a === b ? { kind: 'draw', reason: 'level' } : { kind: 'win', winner: a < b ? 0 : 1, reason: 'guesses', margin: Math.abs(a - b) };
}
/** Counted guesses over all finished rounds. */
export function totals(s: CbState): [number, number] {
  const sum: [number, number] = [0, 0];
  s.rounds.forEach((_, r) => {
    const score = roundScore(s, r);
    if (score) score.counted.forEach((n, seat) => (sum[seat as Seat] += n));
  });
  return sum;
}

// ---- moves -----------------------------------------------------------------------------------------------------

function explain(s: CbState, attempt: unknown, seat: Seat): string | null {
  if (s.over) return ILLEGAL.over;
  const now = step(s, seat);
  if (!now) return ILLEGAL.nothing;
  const m = attempt as Partial<CbMove> | null;
  if (m?.t !== now.t) return now.t === 'set' ? ILLEGAL.hideFirst : ILLEGAL.hidden;
  const code = m.code;
  if (!Array.isArray(code) || code.length !== s.slots || code.some((sym) => !Number.isInteger(sym) || sym < 0 || sym >= s.symbols)) return ILLEGAL.short(s.slots);
  if (!s.repeats && new Set(code).size !== code.length) return ILLEGAL.twins;
  if (now.t === 'guess') {
    const before = s.rounds[now.round]!.rows[seat].findIndex((row) => sameCode(row.c, code));
    if (before >= 0) return ILLEGAL.again(before + 1);
  }
  return null;
}

export const tidyNote = (note: string | undefined): string | null => [...(note ?? '').replace(/\s+/g, ' ').trim()].slice(0, NOTE_MAX).join('').trim() || null;

const put = <T>(pair: readonly [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, pair[1]] : [pair[0], value]);
const withRound = (s: CbState, round: number, q: RoundState): CbState => ({ ...s, rounds: s.rounds.map((old, i) => (i === round ? q : old)) });

function apply(s: CbState, m: CbMove, seat: Seat): Applied<CbState, CbEvent> {
  const problem = explain(s, m, seat);
  if (problem) throw new IllegalMoveError(problem);
  const { round } = step(s, seat)!;
  const q = s.rounds[round]!;
  const other = otherSeat(seat);
  if (m.t === 'set') {
    const note = tidyNote(m.note);
    return { state: withRound(s, round, { ...q, codes: put(q.codes, seat, [...m.code]), notes: put(q.notes, seat, note) }), events: [{ t: 'set', seat, round, note }] };
  }

  // once my partner has finished this round, nothing I do can influence them any more
  const open = q.ends[other] !== null;
  const row: Row = { c: [...m.code], ...feedback(q.codes[other]!, m.code) };
  const rows = [...q.rows[seat], row];
  const events: CbEvent[] = [{ t: 'guess', seat, round, ...(open ? { row } : { secret: { row } }) }];
  const end = row.e === s.slots ? 'cracked' : rows.length === limitOf(s, seat) ? 'held' : null;
  let state = withRound(s, round, { ...q, rows: put(q.rows, seat, rows), ends: put(q.ends, seat, end) });
  if (!end) return { state, events };

  const result = { end, used: rows.length } as const;
  events.push({ t: 'done', seat, round, ...(open ? result : { secret: result }) });
  const score = roundScore(state, round);
  if (score) {
    const points: [number, number] = [state.points[0] + (score.winner === 1 ? 0 : 1), state.points[1] + (score.winner === 0 ? 0 : 1)];
    state = { ...state, points };
    events.push({ t: 'round', round, ...score, points });
    const over = settle(state);
    if (over) {
      state = { ...state, over };
      events.push({ t: 'match', winner: over.kind === 'win' ? over.winner : null, reason: over.reason, points });
    }
  }
  return { state, events };
}

// ---- who may see what --------------------------------------------------------------------------------------------

function viewFor(s: CbState, viewer: Seat | 'spectator'): CbState {
  const seats = [0, 1] as const;
  return {
    ...s,
    masked: true,
    rounds: s.rounds.map((q) => {
      const open = s.over !== null || (viewer === 'spectator' ? complete(q) : q.ends[viewer] !== null);
      if (open) return q;
      const mine = (seat: Seat): boolean => seat === viewer;
      return {
        notes: q.notes,
        codes: seats.map((seat) => (mine(seat) || !q.codes[seat] ? q.codes[seat] : q.codes[seat].map(() => HIDDEN))) as RoundState['codes'],
        rows: seats.map((seat) => (mine(seat) ? q.rows[seat] : [])) as unknown as RoundState['rows'],
        ends: seats.map((seat) => (mine(seat) || !q.ends[seat] ? q.ends[seat] : 'sealed')) as RoundState['ends'],
      };
    }),
  };
}

function eventFor(e: CbEvent, viewer: Seat | 'spectator'): CbEvent | null {
  if ((e.t !== 'guess' && e.t !== 'done') || !e.secret || viewer === e.seat) return e;
  return e.t === 'guess' ? null : { t: 'done', seat: e.seat, round: e.round };
}

// ---- words and move codes ------------------------------------------------------------------------------------------

export const spell = (code: readonly number[]): string => code.map((sym) => SYMBOLS[sym]?.name ?? '?').join(', ');

function describe(e: CbEvent, names: [string, string]): string {
  switch (e.t) {
    case 'set':
      return LOG.set(names[e.seat], names[otherSeat(e.seat)], e.note);
    case 'guess': {
      const row = e.row ?? e.secret?.row;
      return row ? LOG.guess(names[e.seat], spell(row.c), row.e, row.n, row.c.length) : LOG.puzzling(names[e.seat], names[otherSeat(e.seat)]);
    }
    case 'done': {
      const known = e.end && e.used ? { end: e.end, used: e.used } : e.secret;
      if (!known) return LOG.finished(names[e.seat], names[otherSeat(e.seat)]);
      return known.end === 'cracked' ? LOG.cracked(names[e.seat], known.used) : LOG.held(names[otherSeat(e.seat)], known.used);
    }
    case 'round':
      return LOG.round(e.round + 1, e.winner === 'shared' ? null : names[e.winner], e.winner === 1 ? [e.counted[1], e.counted[0]] : e.counted, e.winner === 1 ? [e.held[1], e.held[0]] : e.held);
    case 'match':
      return LOG.match(e.winner === null ? null : names[e.winner], e.reason, e.winner === 1 ? [e.points[1], e.points[0]] : e.points);
  }
}

export const encode = (m: CbMove): string => `${m.t === 'set' ? 's' : 'g'}${digits(m.code)}${m.t === 'set' && m.note ? ` ${m.note}` : ''}`;
export function decode(text: string): CbMove {
  const parts = /^(?:g([0-7]{4,5})|s([0-7]{4,5})(?: ([^]+))?)$/.exec(text);
  if (!parts) throw new Error(`not a Code Breaker move: ${text}`);
  if (parts[1]) return { t: 'guess', code: fromDigits(parts[1]) };
  return { t: 'set', code: fromDigits(parts[2]!), ...(parts[3] ? { note: parts[3] } : {}) };
}

// ---- the contract ----------------------------------------------------------------------------------------------------

const FREE: Record<string, number> = { 'free-2': 2, 'free-1': 1 };

export const game: TableGame<CbState, CbMove, CbEvent, CbRules> = {
  id: 'table-code-breaker',
  version: 1,
  setup(rules, _seed, ctx) {
    const { rounds, size, repeats } = { ...CLASSIC, ...rules };
    const hard = size === 'hard';
    const free: [number, number] = [0, 0];
    if (ctx.headStart) free[ctx.headStart.forSeat] = FREE[ctx.headStart.optionId] ?? 0;
    return {
      masked: false, slots: hard ? 5 : 4, symbols: hard ? 8 : 6, repeats, base: hard ? 12 : 10, free,
      rounds: Array.from({ length: rounds }, () => ({ codes: [null, null], notes: [null, null], rows: [[], []], ends: [null, null] })),
      points: [0, 0], over: null,
    };
  },
  toMove(s) {
    const [a, b] = [step(s, 0), step(s, 1)];
    return a && b ? 'both' : a ? 0 : b ? 1 : null;
  },
  legalMoves(s, seat) {
    const now = step(s, seat);
    if (!now) return [];
    if (now.t === 'set') return allMoves(s, 'set');
    const rows = s.rounds[now.round]!.rows[seat];
    return allMoves(s, 'guess').filter((m) => !rows.some((row) => sameCode(row.c, m.code)));
  },
  apply,
  outcome: (s): Outcome | null => s.over && { ...s.over },
  scores: (s) => s.points,
  viewFor,
  eventFor,
  reveals: (_s, m) => m.t === 'guess',
  explainIllegal: explain,
  describe,
  encode,
  decode,
};
