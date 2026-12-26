// The rules of a round as pure functions over plain data. No SDK, no clock, no React.
import { closeEnough } from '@/kits/party-play-kit';
import { areaOf, stageOf } from './areas';
import { MAX_ROUND, MIN_ROUND, OTHER_LABEL } from './types';
import type { AreaId, Family, KyAreas, KyCoral, KyEntry, KyPick, KyQuestion, KyRound, KyTotals, OptId } from './types';

export const OPTS: readonly OptId[] = ['a', 'b', 'c', 'd'];

/** The two member ids in the order every shared rule uses. */
export function membersInOrder(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function clampLength(n: number): number {
  return Math.min(MAX_ROUND, Math.max(MIN_ROUND, Math.round(n)));
}

/** A guess of "Something else" lands on any typed answer; two typed answers must be close enough. */
export function samePick(x: KyPick, y: KyPick): boolean {
  return x.opt === y.opt && (x.opt !== 'other' || !x.text || !y.text || closeEnough(x.text, y.text));
}

/** The option labels of a question; a 'who' question needs the names in member order. */
export function optionLabels(q: Pick<KyQuestion, 'options'>, names: [string, string]): string[] {
  return q.options === 'who' ? [names[0], names[1], 'Both of us', 'Neither of us'] : q.options;
}

export function pickLabel(q: Pick<KyQuestion, 'options'>, pick: KyPick, names: [string, string]): string {
  if (pick.opt === 'other') return pick.text?.trim() || OTHER_LABEL;
  return optionLabels(q, names)[OPTS.indexOf(pick.opt)] ?? OTHER_LABEL;
}

// ---- Dealing ----------------------------------------------------------------------------------------------

/** Lightest first; the Swim card second to last; a bottle never opens a round. */
export function arrangeSteps<T extends { depth: number; bottle: boolean }>(cards: readonly T[]): T[] {
  const out = cards.map((c, i) => ({ c, i })).sort((x, y) => x.c.depth - y.c.depth || x.i - y.i).map((x) => x.c);
  const swim = out.findIndex((c) => c.depth === 3 && !c.bottle);
  if (swim >= 0 && out.length >= 2) out.splice(out.length - 2, 0, ...out.splice(swim, 1));
  if (out.length > 1 && out[0]!.bottle) {
    const next = out.findIndex((c) => !c.bottle);
    if (next === 1) [out[0], out[1]] = [out[1]!, out[0]!];
    else if (next > 1) out.unshift(...out.splice(next, 1));
  }
  return out;
}

// ---- Resolving --------------------------------------------------------------------------------------------

export type MeKind = 'insync' | 'discovery' | 'shared' | 'void';
export type UsKind = 'twin' | 'tellings' | 'shared' | 'void';

export interface MeResult {
  family: 'me';
  step: number;
  kind: MeKind;
  subject: string;
  guesser: string;
  answer?: KyPick;
  note?: string;
  guess?: KyPick;
}
export interface UsResult {
  family: 'us';
  step: number;
  kind: UsKind;
  /** By member id; only the answers that exist. */
  views: Record<string, { pick: KyPick; note?: string }>;
}
export type KyResult = MeResult | UsResult;

export interface StepOutcome {
  step: number;
  /** Both Ways: about m0, about m1. About Us: one. Void results are left out. */
  results: KyResult[];
  /** Both answered the same about themselves (Both Ways) or about the two of them (About Us). */
  twin: boolean;
  /** Each partner gave an answer. */
  both: boolean;
}

type Entry = Pick<KyEntry, 'answer' | 'prediction' | 'note'> | undefined;

function direction(step: number, subject: string, guesser: string, own: Entry, other: Entry): MeResult {
  const answer = own?.answer ?? null;
  if (!answer) return { family: 'me', step, kind: 'void', subject, guesser };
  const out: MeResult = { family: 'me', step, kind: 'shared', subject, guesser, answer };
  if (own?.note) out.note = own.note;
  // Skipping skips the whole question: a guess without an answer of one's own does not exist.
  const guess = other?.answer ? other.prediction : undefined;
  if (guess) {
    out.guess = guess;
    out.kind = samePick(answer, guess) ? 'insync' : 'discovery';
  }
  return out;
}

export function resolveStep(family: Family, step: number, members: readonly [string, string], e0: Entry, e1: Entry): StepOutcome {
  const [m0, m1] = members;
  const a0 = e0?.answer ?? null;
  const a1 = e1?.answer ?? null;
  const both = a0 !== null && a1 !== null;
  const twin = both && samePick(a0, a1);
  if (family === 'me') {
    const results = [direction(step, m0, m1, e0, e1), direction(step, m1, m0, e1, e0)].filter((r) => r.kind !== 'void');
    return { step, results, twin, both };
  }
  const views: UsResult['views'] = {};
  if (a0) views[m0] = { pick: a0, ...(e0?.note ? { note: e0.note } : {}) };
  if (a1) views[m1] = { pick: a1, ...(e1?.note ? { note: e1.note } : {}) };
  const kind: UsKind = both ? (twin ? 'twin' : 'tellings') : a0 || a1 ? 'shared' : 'void';
  return { step, results: kind === 'void' ? [] : [{ family: 'us', step, kind, views }], twin, both };
}

/** The beats of a question in the order both phones show them. */
export function beatsOf(o: StepOutcome, members: readonly [string, string]): KyResult[] {
  if (o.step % 2 === 0) return o.results;
  const [, m1] = members;
  return [...o.results].sort((x, y) => Number(y.family === 'me' && y.subject === m1) - Number(x.family === 'me' && x.subject === m1));
}

export interface RoundOutcome {
  steps: StepOutcome[];
  totals: KyTotals;
  areas: KyAreas;
  /** Questions with at least one answer. */
  questions: number;
  /** Members who answered something, in member order. */
  participants: string[];
}

export function resolveRound(i: {
  family: Family;
  members: readonly [string, string];
  /** Live steps only: set-aside questions never reach this function. */
  live: readonly number[];
  entry: (member: string, step: number) => Entry;
  area: (step: number) => AreaId;
}): RoundOutcome {
  const [m0, m1] = i.members;
  const steps = i.live.map((s) => resolveStep(i.family, s, i.members, i.entry(m0, s), i.entry(m1, s)));
  const totals: KyTotals = { answers: 0, pieces: 0, inSync: 0, discoveries: 0, twins: 0 };
  const areas: KyAreas = {};
  for (const o of steps) {
    if (o.twin) totals.twins += 1;
    for (const r of o.results) {
      totals.pieces += 1;
      totals.answers += r.family === 'me' ? 1 : Object.keys(r.views).length;
      if (r.kind === 'insync' || r.kind === 'twin') totals.inSync += 1;
      if (r.kind === 'discovery' || r.kind === 'tellings') totals.discoveries += 1;
      const area = i.area(o.step);
      areas[area] = (areas[area] ?? 0) + 1;
    }
  }
  const answered = (m: string): boolean => i.live.some((s) => Boolean(i.entry(m, s)?.answer));
  return {
    steps, totals, areas,
    questions: steps.filter((o) => o.results.length > 0).length,
    participants: [m0, m1].filter(answered),
  };
}

export function tierFor(o: Pick<RoundOutcome, 'questions' | 'participants'>): 'standard' | 'quick' | 'none' {
  if (o.participants.length < 2 || o.questions < 2) return 'none';
  return o.questions >= 4 ? 'standard' : 'quick';
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** "3 new discoveries · 7 in sync": shared totals only, never a share or a side. */
export function totalsLine(t: Pick<KyTotals, 'discoveries' | 'inSync'>, sep = ' · '): string {
  const parts = [t.discoveries > 0 && count(t.discoveries, 'new discovery', 'new discoveries'), t.inSync > 0 && `${t.inSync} in sync`].filter(Boolean);
  return parts.length ? parts.join(sep) : 'New coral on the reef';
}
export const piecesLine = (n: number): string => count(n, 'piece of coral', 'pieces of coral');

// ---- Which view a round shows -------------------------------------------------------------------------------

export type View = { kind: 'answer'; step: number } | { kind: 'review' } | { kind: 'reveal'; step: number }
  | { kind: 'sealed' } | { kind: 'summary' };

export interface ViewState {
  live: readonly number[];
  perStep: boolean;
  sealedMine: ReadonlySet<number>;
  drafted: ReadonlySet<number>;
  revealed: ReadonlySet<number>;
  watched: ReadonlySet<number>;
}

export function nextView(s: ViewState): View {
  const pop = s.live.find((i) => s.revealed.has(i) && !s.watched.has(i));
  if (pop !== undefined) return { kind: 'reveal', step: pop };
  if (s.perStep) {
    const open = s.live.find((i) => !s.sealedMine.has(i));
    if (open !== undefined) return { kind: 'answer', step: open };
  } else {
    const open = s.live.find((i) => !s.sealedMine.has(i) && !s.drafted.has(i));
    if (open !== undefined) return { kind: 'answer', step: open };
    if (s.live.some((i) => !s.sealedMine.has(i))) return { kind: 'review' };
  }
  if (s.live.every((i) => s.revealed.has(i) && s.watched.has(i))) return { kind: 'summary' };
  return { kind: 'sealed' };
}

// ---- The follow-up --------------------------------------------------------------------------------------------

export interface Surprise { step: number; kind: 'discovery' | 'called' }

/** The one answer worth asking about, seen from `me`. */
export function pickSurprise(i: { outcomes: readonly StepOutcome[]; me: string; depth: (step: number) => number;
  mine: (step: number) => KyPick | null }): Surprise | null {
  const best = (list: { step: number; score: number }[]): number | null => {
    let top: { step: number; score: number } | null = null;
    for (const c of list) if (!top || c.score > top.score || (c.score === top.score && c.step < top.step)) top = c;
    return top?.step ?? null;
  };
  /** The partner's half of a result, or undefined when the result is about me. */
  const theirs = (r: KyResult): { pick: KyPick; note?: string } | undefined => {
    if (r.family === 'me') return r.subject !== i.me && r.answer ? { pick: r.answer, note: r.note } : undefined;
    return Object.entries(r.views).find(([m]) => m !== i.me)?.[1];
  };
  const score = (r: KyResult, half: { pick: KyPick; note?: string }): number => {
    const own = i.mine(r.step);
    const echoed = r.family === 'me' && r.guess && own && samePick(r.guess, own);
    return (half.pick.opt === 'other' ? 3 : 0) + (half.note ? 2 : 0) + i.depth(r.step) + (echoed ? 1 : 0);
  };
  const fresh: { step: number; score: number }[] = [];
  const called: { step: number; score: number }[] = [];
  for (const o of i.outcomes) {
    for (const r of o.results) {
      const half = theirs(r);
      if (!half) continue;
      if (r.kind === 'discovery' || r.kind === 'tellings') fresh.push({ step: r.step, score: score(r, half) });
      else if (half.pick.opt === 'other' || half.note) called.push({ step: r.step, score: score(r, half) });
    }
  }
  const found = best(fresh);
  if (found !== null) return { step: found, kind: 'discovery' };
  const spoken = best(called);
  return spoken === null ? null : { step: spoken, kind: 'called' };
}

// ---- The feed ---------------------------------------------------------------------------------------------------

export const REEF_MILESTONES: readonly number[] = [10, 25, 50, 100, 150, 200, 300, 400, 500];

/** At most one shared moment per round, and never a word of anyone's answer. */
export function feedFor(i: { first: boolean; before: KyAreas; after: KyAreas }): string | null {
  const sum = (a: KyAreas): number => Object.values(a).reduce((n, c) => n + (c ?? 0), 0);
  const [was, is] = [sum(i.before), sum(i.after)];
  if (i.first && is > 0) return 'planted the first coral on the Discovery Reef';
  const mark = [...REEF_MILESTONES].reverse().find((m) => was < m && is >= m);
  if (mark !== undefined) return `grew the Discovery Reef to ${mark} pieces`;
  let best: { area: AreaId; stage: number } | null = null;
  for (const area of Object.keys(i.after) as AreaId[]) {
    const [from, to] = [stageOf(i.before[area] ?? 0), stageOf(i.after[area] ?? 0)];
    const reached = from < 5 && to >= 5 ? 5 : from < 3 && to >= 3 ? 3 : 0;
    if (reached > (best?.stage ?? 0)) best = { area, stage: reached };
  }
  if (!best) return null;
  const { title } = areaOf(best.area);
  return best.stage === 5 ? `got the ${title} corner of the reef into full bloom` : `got the ${title} corner of the reef branching out`;
}

export type RoundTotals = Pick<KyRound, 'totals' | 'areas' | 'questions'>;
export type CoralMap = ReadonlyMap<string, KyCoral>;

/**
 * The view to show, given the one on screen: nobody is pulled out of an answer or a reveal, and a bubble that
 * becomes ready while "sealed" is showing waits to be popped. A view that no longer makes sense gives way to `next`.
 */
export function holdView(current: View | null, s: ViewState): View {
  const next = nextView(s);
  if (!current) return next;
  switch (current.kind) {
    case 'answer':
      return s.live.includes(current.step) && !s.sealedMine.has(current.step) ? current : next;
    case 'review':
      return !s.perStep && s.live.some((i) => !s.sealedMine.has(i)) ? current : next;
    case 'reveal':
      return s.live.includes(current.step) && s.revealed.has(current.step) ? current : next;
    case 'sealed':
      return next.kind === 'reveal' && !s.perStep ? current : next;
    case 'summary':
      return next.kind === 'summary' ? current : next;
  }
}
