// One phone, passed back and forth (spec 4.8, behind FLAGS.onePhone). Nothing is written until finishPlay: the
// session and both partners' answers live in this module-level store.
import { useSyncExternalStore } from 'react';
import { buildEntry } from './sealed-logic';
import type { AnySealed } from './sealed-logic';
import { revealedStepsOf, sortedUnique, stepsOf, toPartySession } from './session-logic';
import { PartyError } from './types';
import type { Cursor, MemberId, PartySession, ServerTime, StoredSession } from './types';

export interface OnePhone {
  readonly stored: StoredSession;
  readonly session: PartySession;
  readonly members: readonly MemberId[];
  readonly entries: Readonly<Record<MemberId, readonly AnySealed[]>>;
}

const store = new Map<string, OnePhone>();
const listeners = new Set<() => void>();
const subscribe = (cb: () => void): (() => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};

function put(id: string, next: OnePhone | null): void {
  if (next) store.set(id, next);
  else store.delete(id);
  for (const fn of [...listeners]) fn();
}

function derive(prev: OnePhone, patch: Partial<Pick<StoredSession, 'sealed' | 'watched'>>, now: ServerTime,
  entries = prev.entries): OnePhone {
  const stored = { ...prev.stored, ...patch };
  const { id, createdBy, createdAt } = prev.session;
  return { ...prev, stored, entries, session: toPartySession(stored, { id, createdBy, createdAt, updatedAt: now }, now) };
}

function need(id: string): OnePhone {
  const rec = store.get(id);
  if (!rec) throw new PartyError('missing', id);
  return rec;
}

export const onePhone = {
  get: (id: string | null | undefined): OnePhone | undefined => (id ? store.get(id) : undefined),
  add(id: string, stored: StoredSession, members: readonly MemberId[], me: MemberId, now: ServerTime): PartySession {
    const session = toPartySession(stored, { id, createdBy: me, createdAt: now, updatedAt: now }, now);
    put(id, { stored, session, members, entries: {} });
    return session;
  },
  remove: (id: string): void => put(id, null),
  seal(id: string, step: number, as: MemberId, answer: unknown, now: ServerTime,
    extra?: { prediction?: unknown; note?: string }): void {
    const rec = need(id);
    if (!rec.members.includes(as)) throw new PartyError('invalid', 'as');
    if (!Number.isInteger(step) || step < 0 || step >= rec.stored.steps.length) throw new PartyError('invalid', 'step');
    const own = rec.entries[as] ?? [];
    if (own.some((e) => e.step === step)) return;
    const list = [...own, buildEntry(step, as, answer, now, extra)].sort((a, b) => a.step - b.step);
    put(id, derive(rec, { sealed: { ...rec.stored.sealed, [as]: list.map((e) => e.step) } }, now, { ...rec.entries, [as]: list }));
  },
  unseal(id: string, step: number, as: MemberId, now: ServerTime): void {
    const rec = need(id);
    const own = rec.entries[as] ?? [];
    if (!own.some((e) => e.step === step)) return;
    if (rec.members.some((m) => m !== as && (rec.entries[m] ?? []).some((e) => e.step === step))) throw new PartyError('too-late');
    const list = own.filter((e) => e.step !== step);
    put(id, derive(rec, { sealed: { ...rec.stored.sealed, [as]: list.map((e) => e.step) } }, now, { ...rec.entries, [as]: list }));
  },
  /** Both are looking at the same screen, so both have watched it. */
  markWatched(id: string, steps: readonly number[] | undefined, now: ServerTime): void {
    const rec = need(id);
    const revealed = revealedStepsOf(rec.session);
    const seen = (steps ?? revealed).filter((i) => revealed.includes(i));
    if (seen.every((i) => rec.members.every((m) => stepsOf(rec.stored.watched, m).includes(i)))) return;
    const watched = Object.fromEntries(rec.members.map((m) => [m, sortedUnique([...stepsOf(rec.stored.watched, m), ...seen])]));
    put(id, derive(rec, { watched }, now));
  },
};

export function useOnePhone(id: string | null | undefined): OnePhone | undefined {
  return useSyncExternalStore(subscribe, () => onePhone.get(id), () => undefined);
}

/** The phone's next step: whoever is due answers, then both watch. */
export function onePhoneCursor(rec: OnePhone): Cursor {
  const { session: s, members } = rec;
  const watched = stepsOf(s.watched, members[0]);
  const has = (m: MemberId, i: number): boolean => stepsOf(s.sealed, m).includes(i);
  if (s.reveal === 'per-session') {
    for (const m of members) {
      for (let i = 0; i < s.steps.length; i++) if (!has(m, i)) return { phase: 'answer', step: i };
    }
    return s.revealedSteps.every((i) => watched.includes(i)) ? { phase: 'done', step: -1 } : { phase: 'reveal', step: 0 };
  }
  for (let i = 0; i < s.steps.length; i++) {
    if (members.some((m) => !has(m, i))) return { phase: 'answer', step: i };
    if (!watched.includes(i)) return { phase: 'reveal', step: i };
  }
  return { phase: 'done', step: -1 };
}

/** One member's view of one step on the shared phone. */
export function onePhoneView(rec: OnePhone, step: number, as: MemberId): {
  mine?: AnySealed; partner?: AnySealed; partnerSealed: boolean; revealed: boolean;
} {
  const of = (m: MemberId | undefined): AnySealed | undefined => (m ? rec.entries[m]?.find((e) => e.step === step) : undefined);
  const mine = of(as);
  const other = of(rec.members.find((m) => m !== as));
  const revealed = rec.session.revealedSteps.includes(step);
  return {
    ...(mine ? { mine } : {}),
    ...(revealed && other ? { partner: other } : {}),
    partnerSealed: Boolean(other),
    revealed,
  };
}
