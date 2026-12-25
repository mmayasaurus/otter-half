// The Pearl half state machine (spec 4.4). Pure; runs inside db.update so it may be invoked several times.
import type { LocalDay, MemberId, PearlDoc, PearlStepResult, ServerTime } from '../types';

export const EMPTY_PEARL: PearlDoc = { waiting: null, made: 0, stepped: {} };

function clean(doc: PearlDoc | undefined): PearlDoc {
  return {
    ...(doc ?? {}),
    waiting: doc?.waiting ?? null,
    made: typeof doc?.made === 'number' ? doc.made : 0,
    stepped: { ...(doc?.stepped ?? {}) },
    ...(doc?.lastMadeDay ? { lastMadeDay: doc.lastMadeDay } : {}),
  };
}

/** One member's step for one of their local days: the first care entry of that day. */
export function pearlStep(doc: PearlDoc | undefined, by: MemberId, day: LocalDay, at: ServerTime): PearlStepResult {
  const cur = clean(doc);
  const stepped = cur.stepped[by];
  if (stepped !== undefined && stepped >= day) return { next: cur, outcome: 'already', sameDay: false };
  const next: PearlDoc = { ...cur, stepped: { ...cur.stepped, [by]: day } };
  if (cur.waiting === null) {
    next.waiting = { by, day, at };
    return { next, outcome: 'set', sameDay: false };
  }
  if (cur.waiting.by === by) return { next, outcome: 'spare', sameDay: false };
  if (cur.lastMadeDay === day) return { next, outcome: 'spare', sameDay: false };
  next.waiting = null;
  next.made = cur.made + 1;
  next.lastMadeDay = day;
  const sameDay = cur.waiting.day === day;
  const pairKey = `${cur.waiting.day}_${cur.waiting.by}`;
  next.last = { by, day, sameDay, pairKey };
  return { next, outcome: 'completed', sameDay, pairKey };
}

/** Undo: take back my half if it is still waiting from that same day. A completed Pearl is never taken back. */
export function pearlWithdraw(doc: PearlDoc, by: MemberId, day: LocalDay): PearlDoc {
  const cur = clean(doc);
  if (!cur.waiting || cur.waiting.by !== by || cur.waiting.day !== day) return cur;
  const stepped = { ...cur.stepped };
  delete stepped[by];
  return { ...cur, waiting: null, stepped };
}
