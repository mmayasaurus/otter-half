// The rules of a crossing (spec 4 and 5). Pure: no React, no storage, no clock.
import { IllegalMove } from '@/core/match/game';
import type { MatchResult } from '@/core/match/game';
import type { Dictionary, MemberId, Word } from '@/kits/word-kit';
import { isLadderStep } from '@/kits/word-puzzle-kit';

export type Len = 4 | 5;
export type DistTier = 'short' | 'middle' | 'long' | 'custom';
export type PlayTier = Exclude<DistTier, 'custom'>;
export type Grade = 'dry' | 'damp' | 'splashy' | 'soggy' | 'swam';
export type EarsRead = 'warmer' | 'colder' | 'same' | 'lost';
export type Distances = ReadonlyMap<Word, number>;

export const LENGTHS: readonly Len[] = [4, 5];
export const TIERS: readonly PlayTier[] = ['short', 'middle', 'long'];
export const GEN_ATTEMPTS = 12;
export const DRAW_WINDOW_MS = 15_000;
export const TOSS_MAX = 1;
export const MEET_SIDE_MAX = 16;
export const GIFTS_MAX = 2;
export const NOTE_MAX = 140;
export const AUTHOR_PAR = { min: 2, max: 10 } as const;
export const OPEN_MAX = { relay: 3, versus: 3, meet: 2, mail: 5 } as const;
export const PUT_AWAY_MS = 24 * 3_600_000;
export const NUDGE_GAP_MS = 3_600_000;
export const NUDGE_MAX = 2;
export const RECENT = 30;
/** The step counter turns into a warning this many steps before the cap. */
export const CAP_WARNING = 3;

export interface Crossing {
  v: 1;
  len: Len;
  tier: DistTier;
  start: Word;
  target: Word;
  par: number;
  /** The otter's everyday crossing: leaves out the start, ends with the target; [] when somebody wrote the banks. */
  route: Word[];
  dictVersion: string;
  genVersion: number;
}

// ---- one walker (spec 4.3) ------------------------------------------------------------------------------------------

export interface Run {
  /** Stones standing, oldest first; never includes the start. */
  path: Word[];
  steps: number;
  backs: number;
  ears: boolean;
  gifts: number;
  startedAt: number | null;
  endedAt: number | null;
  end: null | 'across' | 'swam' | 'cap';
}
export type RunAction =
  | { t: 'start'; at: number }
  | { t: 'lay'; w: Word; at: number; ears?: boolean; gift?: boolean }
  | { t: 'back'; at: number; ears?: boolean }
  | { t: 'swim'; at: number };

export const newRun = (): Run => ({ path: [], steps: 0, backs: 0, ears: false, gifts: 0, startedAt: null, endedAt: null, end: null });

/** A stored run. Merge patches drop null fields, so a run read back may lack them. */
export const readRun = (stored: Partial<Run> | undefined): Run => ({ ...newRun(), ...stored });

export const capFor = (par: number): number => Math.min(2 * par + 8, 28);
export const tipOf = (x: Pick<Crossing, 'start'>, path: readonly Word[]): Word => path[path.length - 1] ?? x.start;
export const changedAt = (from: Word, to: Word): number => [...to].findIndex((ch, i) => ch !== from[i]);

/** Why a stone may not be laid here; null when it may. The dictionary has its own say, elsewhere. */
export function stoneProblem(x: Crossing, path: readonly Word[], w: Word): 'step' | 'repeat' | null {
  if (w === x.start || path.includes(w)) return 'repeat';
  return w.length === x.len && isLadderStep(tipOf(x, path), w) ? null : 'step';
}

/** Throws RangeError on an action the board would never offer. A finished run never changes. */
export function stepRun(run: Run, a: RunAction, x: Crossing): Run {
  if (run.end) return run;
  if (a.t === 'start') return run.startedAt === null ? { ...run, startedAt: a.at } : run;
  if (a.t === 'swim') return { ...run, end: 'swam', endedAt: a.at };
  let next: Run;
  if (a.t === 'back') {
    if (run.path.length === 0) throw new RangeError('Nothing to step back from.');
    next = { ...run, path: run.path.slice(0, -1), backs: run.backs + 1 };
  } else {
    const problem = stoneProblem(x, run.path, a.w);
    if (problem) throw new RangeError(problem === 'repeat' ? 'Already a stone.' : 'Change exactly one letter.');
    next = { ...run, path: [...run.path, a.w], gifts: run.gifts + (a.gift ? 1 : 0) };
  }
  next = { ...next, steps: run.steps + 1, ears: run.ears || a.ears === true };
  const end = a.t === 'lay' && a.w === x.target ? 'across' : next.steps >= capFor(x.par) ? 'cap' : null;
  return end ? { ...next, end, endedAt: a.at } : next;
}

export function gradeOf(steps: number, par: number, crossed: boolean): Grade {
  if (!crossed) return 'swam';
  const over = steps - par;
  return over <= 0 ? 'dry' : over <= 2 ? 'damp' : over <= 5 ? 'splashy' : 'soggy';
}

// ---- finding the way (spec 4.4 and 4.5) -------------------------------------------------------------------------------

export function earsRead(D: Distances, prev: Word, cur: Word): EarsRead {
  const now = D.get(cur);
  const before = D.get(prev);
  if (now === undefined) return 'lost';
  if (before === undefined || now < before) return 'warmer';
  return now > before ? 'colder' : 'same';
}

/** The next stone on a shortest way: an everyday word when there is one, else the alphabetically first. */
export function nextStone(dict: Pick<Dictionary, 'neighbours' | 'isCommon'>, D: Distances, tip: Word, exclude: ReadonlySet<Word>): Word | null {
  const far = D.get(tip);
  if (far === undefined) return null;
  const nearer = dict.neighbours(tip, 'all').filter((n) => D.get(n) === far - 1 && !exclude.has(n)).sort();
  return nearer.find((n) => dict.isCommon(n)) ?? nearer[0] ?? null;
}

const NOTHING: ReadonlySet<Word> = new Set();

/** The words after `from`, ending with the far bank; null when there is no known way. */
export function shortestPath(dict: Pick<Dictionary, 'neighbours' | 'isCommon'>, D: Distances, from: Word): Word[] | null {
  const far = D.get(from);
  if (far === undefined) return null;
  const path: Word[] = [];
  for (let tip = from; path.length < far; ) {
    const next = nextStone(dict, D, tip, NOTHING);
    if (!next) return null;
    path.push(next);
    tip = next;
  }
  return path;
}

// ---- Versus (spec 4.7) ------------------------------------------------------------------------------------------------

export interface VersusRound {
  v: 1;
  x: Crossing;
  clock: boolean;
  by: MemberId;
  createdAt: number;
  closedAt?: number;
  closedBy?: MemberId;
}
export interface RunDoc { v: 1; run: Run }
export interface VersusResult {
  crossed: boolean;
  steps: number;
  backs: number;
  ms: number;
  path: Word[];
  ears: boolean;
  gifts: number;
  endedAt: number;
}
export type VersusOutcome =
  | { kind: 'win'; winner: 'me' | 'them'; how: 'crossed' | 'steps' | 'time'; margin: number }
  | { kind: 'in-step' }
  | { kind: 'both-swam' };

export function versusOutcome(mine: VersusResult, theirs: VersusResult, clock: boolean): VersusOutcome {
  const win = (iWin: boolean, how: 'crossed' | 'steps' | 'time', margin: number): VersusOutcome =>
    ({ kind: 'win', winner: iWin ? 'me' : 'them', how, margin });
  if (mine.crossed !== theirs.crossed) return win(mine.crossed, 'crossed', 0);
  if (!mine.crossed) return { kind: 'both-swam' };
  if (mine.steps !== theirs.steps) return win(mine.steps < theirs.steps, 'steps', Math.abs(mine.steps - theirs.steps));
  const gap = Math.abs(mine.ms - theirs.ms);
  return !clock || gap <= DRAW_WINDOW_MS ? { kind: 'in-step' } : win(mine.ms < theirs.ms, 'time', gap);
}

export function resultOf(run: Run): VersusResult {
  const endedAt = run.endedAt ?? 0;
  return {
    crossed: run.end === 'across', steps: run.steps, backs: run.backs, ms: Math.max(0, endedAt - (run.startedAt ?? endedAt)),
    path: run.path, ears: run.ears, gifts: run.gifts, endedAt,
  };
}

/** 72_000 → "1:12" */
export function formatMs(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

// ---- Solo, flags, tally (spec 5.2) --------------------------------------------------------------------------------------

export interface SoloRun { x: Crossing; run: Run; reported?: boolean }
export interface SoloTotals { played: number; crossed: number; atPar: number; steps: number; par: number }
export interface PracticeDoc {
  v: 1;
  n: Record<string, number>;
  cur: Record<string, SoloRun | null>;
  totals: Record<string, SoloTotals>;
  recent: Record<string, Word[]>;
}
export const soloKey = (len: Len, tier: PlayTier): string => `${len}.${tier}`;

export function addToTotals(before: SoloTotals | undefined, run: Run, x: Crossing): SoloTotals {
  const t = before ?? { played: 0, crossed: 0, atPar: 0, steps: 0, par: 0 };
  const crossed = run.end === 'across';
  return {
    played: t.played + 1,
    crossed: t.crossed + (crossed ? 1 : 0),
    atPar: t.atPar + (crossed && run.steps <= x.par ? 1 : 0),
    // Only crossings count towards the average over par: a swim has no honest number of steps.
    steps: t.steps + (crossed ? run.steps : 0),
    par: t.par + (crossed ? x.par : 0),
  };
}

export interface Flags {
  seenAt?: number;
  reported?: boolean;
  nudgedAt?: number;
  nudges?: number;
  askedAt?: number;
  asks?: number;
  /** I have finished my side: lets the home card tell a waiting round from a played one without opening results. */
  doneAt?: number;
}
export interface Tally { crossings: number; atPar: number }

/** A nudge or a request: only after an hour, one an hour, two in all. */
export const maySend = (since: number, lastAt: number | undefined, count: number | undefined, at: number): boolean =>
  at - since >= NUDGE_GAP_MS && at - (lastAt ?? 0) >= NUDGE_GAP_MS && (count ?? 0) < NUDGE_MAX;

/** Short, stable ids: 'a' for whoever joined first. */
export function memberLetter(members: readonly { id: string; joinedAt: number }[], id: MemberId): 'a' | 'b' {
  const first = [...members].sort((p, q) => p.joinedAt - q.joinedAt || (p.id < q.id ? -1 : 1))[0];
  return !first || first.id === id ? 'a' : 'b';
}

// ---- Relay (spec 4.8) ---------------------------------------------------------------------------------------------------

export type RelaySeat = 0 | 1;
export interface RelayConfig { v: 1; x: Crossing }
export interface RelayState {
  v: 1;
  x: Crossing;
  path: { w: Word; by: RelaySeat }[];
  steps: number;
  backs: number;
  tosses: [number, number];
  lastToss: boolean;
  next: RelaySeat;
  ears: boolean;
  end: null | 'across' | 'cap';
}
export type RelayMove = { t: 'lay'; w: Word; ears?: boolean } | { t: 'back'; ears?: boolean } | { t: 'toss' };

export const relaySetup = (x: Crossing): RelayState => ({
  v: 1, x, path: [], steps: 0, backs: 0, tosses: [0, 0], lastToss: false, next: 0, ears: false, end: null,
});

export function relayMove(s: RelayState, m: RelayMove, seat: RelaySeat): RelayState {
  if (s.end) throw new IllegalMove('This crossing is over.');
  if (seat !== s.next) throw new IllegalMove('It is not your stone yet.');
  const next: RelaySeat = seat === 0 ? 1 : 0;
  if (m.t === 'toss') {
    if (s.lastToss) throw new IllegalMove('It was just tossed to you. Your stone.');
    if (s.tosses[seat] >= TOSS_MAX) throw new IllegalMove("You've already tossed one back.");
    const tosses: [number, number] = [s.tosses[0], s.tosses[1]];
    tosses[seat] += 1;
    return { ...s, tosses, lastToss: true, next };
  }
  let path = s.path;
  if (m.t === 'back') {
    if (path.length === 0) throw new IllegalMove('Nothing to step back from.');
    path = path.slice(0, -1);
  } else {
    const problem = typeof m.w === 'string' && /^[a-z]+$/.test(m.w) ? stoneProblem(s.x, path.map((p) => p.w), m.w) : 'step';
    if (problem) throw new IllegalMove(problem === 'repeat' ? 'Already a stone.' : 'Change exactly one letter.');
    path = [...path, { w: m.w, by: seat }];
  }
  const steps = s.steps + 1;
  const end = m.t === 'lay' && m.w === s.x.target ? 'across' : steps >= capFor(s.x.par) ? 'cap' : null;
  return { ...s, path, steps, backs: s.backs + (m.t === 'back' ? 1 : 0), lastToss: false, next, ears: s.ears || m.ears === true, end };
}

export function relayResult(s: RelayState): MatchResult | null {
  if (!s.end) return null;
  const scores: [number, number] = [s.steps, s.x.par];
  return s.end === 'cap' ? { winner: 'nobody', reason: 'cap', scores } : { winner: 'both', reason: s.steps <= s.x.par ? 'par' : 'across', scores };
}

// ---- written crossings (spec 5.4) ------------------------------------------------------------------------------------------

export interface LadderPub { len: Len; start: Word; target: Word; par: number; hasNote: boolean; dictVersion: string }
export interface LadderSecret { note: string }
export interface MailResult { crossed: boolean; steps: number; backs: number; path: Word[]; ears: boolean; gifts: number }

export const crossingOfMail = (pub: LadderPub): Crossing => ({
  v: 1, len: pub.len, tier: 'custom', start: pub.start, target: pub.target, par: pub.par, route: [], dictVersion: pub.dictVersion, genVersion: 0,
});
