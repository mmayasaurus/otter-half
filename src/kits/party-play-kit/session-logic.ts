// The session state machine as pure functions over plain data (spec 4.1, 4.2). No SDK, no clock, no React.
import { DAY_MS, FLAGS, MAX_SESSION_JSON, MAX_STEPS, MAX_STEPS_PER_STEP, STALE_DAYS } from './config';
import { PartyError } from './types';
import type {
  Buckets, Cursor, MemberId, NewSession, PartySession, RevealPolicy, ServerTime, SessionStatus, StepSet, StoredSession,
} from './types';

/**
 * The steps one member has sealed or watched, ascending. In a document they are keys of an object, or a plain list where
 * a whole set was written at once. The maps arrive from the network: read them defensively.
 */
export function stepsOf(map: Record<string, StepSet> | undefined, member: MemberId | null | undefined): number[] {
  const set = member ? map?.[member] : undefined;
  if (Array.isArray(set)) return set;
  if (!set || typeof set !== 'object') return [];
  return Object.entries(set).filter(([, on]) => on).map(([step]) => Number(step)).filter((i) => Number.isInteger(i)).sort((a, b) => a - b);
}

const listed = (map: Record<string, StepSet> | undefined): Record<MemberId, number[]> => (
  Object.fromEntries(Object.keys(map ?? {}).map((m) => [m, stepsOf(map, m)])));

/**
 * The merge patch that adds steps to one member's set, or takes them out. Every step is a key of its own, so writes that
 * cross each other (several taps in one handler, two devices of one member, an answer on its way back) all count.
 * Writing the whole list each time would keep only the last one, and a step that is missing here blocks the round.
 */
export function stepsPatch(map: Record<string, StepSet> | undefined, member: MemberId, steps: readonly number[], on: boolean):
  Record<MemberId, Record<string, true | null>> {
  const set: Record<string, true | null> = {};
  // A patch replaces a list as a whole, so carry its steps over.
  if (Array.isArray(map?.[member])) for (const i of stepsOf(map, member)) set[i] = true;
  for (const i of steps) set[i] = on ? true : null;
  return { [member]: set };
}

export function sortedUnique(steps: Iterable<number>): number[] {
  return [...new Set(steps)].sort((a, b) => a - b);
}

export function allSteps(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

export function revealedStepsOf(s: { reveal: RevealPolicy; sealed: Record<string, StepSet>; steps: readonly unknown[] }): number[] {
  const n = s.steps.length;
  const sets = Object.keys(s.sealed ?? {}).map((m) => new Set(stepsOf(s.sealed, m)));
  const both = allSteps(n).filter((i) => sets.filter((set) => set.has(i)).length >= 2);
  if (s.reveal === 'per-session') return both.length === n ? both : [];
  return both;
}

export function sessionStatus(s: StoredSession, updatedAt: ServerTime, nowMs: ServerTime): SessionStatus {
  if (s.withdrawnAt !== undefined) return 'archived';
  if (s.finishedAt !== undefined) return 'finished';
  if (nowMs - updatedAt > STALE_DAYS * DAY_MS) return 'archived';
  return revealedStepsOf(s).length === s.steps.length ? 'revealed' : 'collecting';
}

export interface SessionMeta { id: string; createdBy: MemberId; createdAt: ServerTime; updatedAt: ServerTime }

/** Stored document + document meta → the session games see. */
export function toPartySession(s: StoredSession, meta: SessionMeta, nowMs: ServerTime): PartySession {
  const sealed = listed(s.sealed);
  const out: PartySession = {
    id: meta.id,
    moduleId: s.moduleId,
    mode: s.mode,
    createdBy: meta.createdBy,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    pace: s.pace,
    reveal: s.reveal,
    setting: s.setting,
    seed: s.seed,
    config: s.config,
    steps: s.steps,
    sealed,
    watched: listed(s.watched),
    revealedSteps: revealedStepsOf({ reveal: s.reveal, sealed, steps: s.steps }),
    status: sessionStatus(s, meta.updatedAt, nowMs),
  };
  if (Array.isArray(s.summary)) out.summary = s.summary[0];
  if (s.finishedAt !== undefined) out.finishedAt = s.finishedAt;
  if (s.launch !== undefined) out.launch = s.launch;
  if (s.quiet) out.quiet = true;
  return out;
}

/** Is this really one of our documents? Anything else in the collection is ignored rather than crashing a lobby. */
export function isStoredSession(x: unknown): x is StoredSession {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<StoredSession>;
  return typeof s.moduleId === 'string' && Array.isArray(s.steps) && s.steps.length > 0
    && (s.reveal === 'per-step' || s.reveal === 'per-session');
}

export function cursorOf(s: PartySession, me: MemberId, myDraftSteps: readonly number[] = []): Cursor {
  if (s.status === 'archived') return { phase: 'done', step: -1 };
  const revealed = revealedStepsOf(s);
  const watched = new Set(stepsOf(s.watched, me));
  const answered = new Set(stepsOf(s.sealed, me));
  if (s.reveal === 'per-session') for (const i of myDraftSteps) answered.add(i);
  const needReveal = revealed.filter((i) => !watched.has(i));
  const needAnswer = s.status === 'finished' ? [] : allSteps(s.steps.length).filter((i) => !answered.has(i));
  if (s.reveal === 'per-session') {
    if (needAnswer.length) return { phase: 'answer', step: needAnswer[0]! };
    if (needReveal.length) return { phase: 'reveal', step: 0 };
  } else if (needReveal.length || needAnswer.length) {
    const r = needReveal[0] ?? Infinity;
    const a = needAnswer[0] ?? Infinity;
    return r < a ? { phase: 'reveal', step: r } : { phase: 'answer', step: a };
  }
  const over = s.status === 'finished' || revealed.length === s.steps.length;
  return { phase: over ? 'done' : 'waiting', step: -1 };
}

export function bucketsOf(s: PartySession, me: MemberId, partner: MemberId | null): Buckets {
  if (s.status === 'archived') return { forMe: false, mineWaiting: false, toReveal: false, resumable: false, banked: false };
  const mine = stepsOf(s.sealed, me);
  const theirs = stepsOf(s.sealed, partner);
  const watched = stepsOf(s.watched, me);
  const collecting = s.status === 'collecting';
  const mineAhead = mine.some((i) => !theirs.includes(i));
  const toReveal = revealedStepsOf(s).some((i) => !watched.includes(i));
  const forMe = collecting && theirs.some((i) => !mine.includes(i));
  const mineWaiting = collecting && mineAhead && !forMe;
  const resumable = collecting && !toReveal && !forMe && !mineWaiting && cursorOf(s, me).phase === 'answer';
  const untouched = Object.keys(s.sealed).every((m) => stepsOf(s.sealed, m).length === 0);
  const banked = collecting && s.pace === 'async' && (mineWaiting || (s.createdBy === me && untouched));
  return { forMe, mineWaiting, toReveal, resumable, banked };
}

export function isQuietContent(cards: readonly { depth?: number; heat?: number }[]): boolean {
  return cards.some((c) => (c.heat ?? 0) >= 2 || c.depth === 4);
}

const MODULE_RE = /^party-[a-z0-9-]{1,40}$/;
const MODE_RE = /^[a-z0-9-]{1,24}$/;

/** Checks 1 to 4 of spec 4.1, in order. Check 5 (the bank) needs the stored sessions and lives in sessions.ts. */
export function validateNewSession(init: NewSession<unknown, unknown>): void {
  if (!MODULE_RE.test(init.moduleId)) throw new PartyError('invalid', 'moduleId');
  if (!MODE_RE.test(init.mode)) throw new PartyError('invalid', 'mode');
  const n = Array.isArray(init.steps) ? init.steps.length : 0;
  if (n < 1 || n > MAX_STEPS) throw new PartyError('invalid', 'steps');
  if (init.reveal === 'per-step' && n > MAX_STEPS_PER_STEP) throw new PartyError('invalid', 'steps: too many for per-step');
  if (JSON.stringify({ config: init.config, steps: init.steps }).length > MAX_SESSION_JSON) {
    throw new PartyError('invalid', 'config and steps are too large');
  }
  if (init.pace === 'one-phone' && !FLAGS.onePhone) throw new PartyError('one-phone-off');
}

export interface SessionLists {
  forMe: PartySession[];
  mineWaiting: PartySession[];
  toReveal: PartySession[];
  resumable: PartySession[];
  recent: PartySession[];
  banked: number;
}

const byAge = (a: PartySession, b: PartySession): number => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1);

/** Sort one module's sessions into the lists of useModuleSessions. */
export function listsOf(sessions: readonly PartySession[], me: MemberId, partner: MemberId | null): SessionLists {
  const out: SessionLists = { forMe: [], mineWaiting: [], toReveal: [], resumable: [], recent: [], banked: 0 };
  for (const s of [...sessions].sort(byAge)) {
    const b = bucketsOf(s, me, partner);
    if (b.forMe) out.forMe.push(s);
    if (b.mineWaiting) out.mineWaiting.push(s);
    if (b.toReveal) out.toReveal.push(s);
    if (b.resumable) out.resumable.push(s);
    if (b.banked) out.banked += 1;
    if (s.status === 'finished') out.recent.push(s);
  }
  out.recent.sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  out.recent = out.recent.slice(0, 20);
  return out;
}
