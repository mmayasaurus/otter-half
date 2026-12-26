// The float card as a document: built the same way on both phones, stored as facts, worded when viewed (spec 5.3). Pure.
import { GUESS_STEP, RATE_STEP } from '../types';
import type { Entry, FloatAnswer, FloatSession, Quiz, Reading, StoredReading } from '../types';
import { chooseTry } from './compare';
import { buildWarm } from './fuzzies';
import type { WarmAnswers } from './fuzzies';
import { spotOf } from './score';
import type { Places } from './score';

export type SessionFacts = Pick<FloatSession, 'config' | 'steps' | 'seed'>;

/** The same object whichever partner builds it, and in whatever order the entries arrive. */
export function buildReading(quiz: Quiz, session: SessionFacts, one: readonly Entry[], two: readonly Entry[]): Reading {
  const said = new Map<string, Map<string, Entry>>();
  for (const e of [...one, ...two]) said.set(e.memberId, (said.get(e.memberId) ?? new Map()).set(session.steps[e.step]!, e));
  const members = [...said.keys()].sort();
  const answerOf = (m: string, step: string): FloatAnswer | null | undefined => said.get(m)?.get(step)?.answer;
  const base: Reading = {
    v: 1, quizId: quiz.id, quizRev: session.config.quizRev, at: Math.max(0, ...[...one, ...two].map((e) => e.sealedAt)), answers: {}, places: {},
  };

  if (quiz.kind === 'fuzzies') {
    const answers: Record<string, WarmAnswers> = {};
    for (const m of members) answers[m] = { rate: answerOf(m, RATE_STEP), guess: answerOf(m, GUESS_STEP) };
    return { ...base, warm: buildWarm(quiz.gestures, answers, session.seed) };
  }

  const asked = quiz.questions.filter((q) => session.steps.includes(q.id));
  for (const q of asked) {
    const entries = members.map((m) => said.get(m)!.get(q.id));
    if (entries.length < 2 || entries.some((e) => !e?.answer)) continue;
    base.answers[q.id] = Object.fromEntries(entries.map((e) => [e!.memberId, { a: e!.answer!, ...(e!.note ? { note: e!.note } : {}) }]));
  }
  const places: Places = {};
  for (const line of quiz.lines) {
    const spots = members.map((m) => spotOf(asked, line.id, (id) => answerOf(m, id)));
    if (spots.length === 2 && spots.every((s) => s !== null)) places[line.id] = Object.fromEntries(members.map((m, i) => [m, spots[i]!]));
  }
  const tryId = chooseTry(quiz, places, session.seed);
  return { ...base, places, ...(tryId ? { tryId } : {}) };
}

/** What "Let it drift off" merges over a card. */
export const BLANK = { removed: true, answers: null, places: null, warm: null, tryId: null } as const;

/** A late offline write from the other phone can put content back into a removed card; it is blanked again. */
export function needsBlanking(r: StoredReading): boolean {
  return Boolean(r.removed && (r.answers || r.places || r.warm || r.tryId));
}

export interface SavedReading { id: string; data: Reading }

/** Cards I may see: not removed, not of a resting quiz, and not one whose reveal I have yet to watch. Newest first. */
export function visibleReadings(all: readonly { id: string; data: StoredReading }[], available: ReadonlySet<string>,
  unwatched: ReadonlySet<string>): SavedReading[] {
  return all.filter((r): r is SavedReading => !r.data.removed && available.has(r.data.quizId) && !unwatched.has(r.id))
    .sort((x, y) => y.data.at - x.data.at || (x.id < y.id ? -1 : 1));
}

/** The card before this one, from a list that is newest first. */
export function earlierOf(list: readonly SavedReading[], of: SavedReading): SavedReading | undefined {
  return list.find((r) => r.id !== of.id && r.data.quizId === of.data.quizId && r.data.at < of.data.at);
}
