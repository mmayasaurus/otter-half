// Surprise events (spec 4.8). Two rules keep them safe: the plan is always created private, and nothing real is
// written into the shared event before the planner reveals it.
import { db, newId, now } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify } from '@/core/services';
import { moment } from '@/kits/us-common-kit';
import { softDelete } from '@/kits/us-plan-kit';
import {
  EVENTS, FEATURE, SURPRISES, eventRef, routes, type CalEvent, type Clock, type LocalDay, type Occ, type SurpriseMark, type SurprisePlan,
} from '../model';
import { buildOcc } from '../logic/expand';
import { background, json, type Actor } from './core';
import { digestKey, queueDigest } from './digest';
import { currentOcc, forgetReminders } from './store';

/** What the partner may know. */
export interface PublicFace {
  day: LocalDay;
  endDay?: LocalDay | null;
  keep: 'hours' | 'day';
  start?: Clock | null;
  end?: Clock | null;
  tz: string;
  dress?: string;
  hint?: string;
  remind?: number[] | null;
}

/** The shared document of a wrapped surprise. It takes only the public face, so a real field cannot slip in. */
export function publicDoc(f: PublicFace, by: string): CalEvent {
  const hours = f.keep === 'hours' && !!f.start;
  const mark: SurpriseMark = { by, keep: hours ? 'hours' : 'day', ...(f.dress ? { dress: f.dress } : {}), ...(f.hint ? { hint: f.hint } : {}) };
  return {
    v: 1, title: '', kind: 'plain', who: 'both', allDay: !hours, day: f.day,
    ...(f.endDay && f.endDay > f.day ? { endDay: f.endDay } : {}),
    ...(hours ? { start: f.start, ...(f.end ? { end: f.end } : {}), tz: f.tz } : {}),
    ...(f.remind?.length ? { remind: f.remind } : {}),
    surprise: mark,
  };
}

export async function createSurprise(plan: SurprisePlan, face: PublicFace, by: Actor): Promise<string> {
  const id = newId();
  // The private plan first: if it cannot be written, nothing is shared.
  await db.set(SURPRISES, id, json(plan), { private: true });
  const data = publicDoc(face, by.me.id);
  await db.set(EVENTS, id, json(data));
  moment('calendar.planned', { about: eventRef(id, ''), quiet: true });
  queueDigest(id, null, buildOcc({ id, data }, null), routes.event(id));
  return id;
}

/** Merges into the private plan only when it exists and really is private: a merge never makes a shared copy. */
export function writePlan(eventId: string, patch: Partial<SurprisePlan>): boolean {
  const doc = db.get<SurprisePlan>(SURPRISES, eventId);
  if (!doc?.data || !doc.private) return false;
  background('saving a surprise', db.merge(SURPRISES, eventId, json(patch)));
  return true;
}

export function saveSurprise(occ: Occ, plan: Partial<SurprisePlan>, face: PublicFace, by: Actor): void {
  if (!writePlan(occ.eventId, plan)) return;
  const was = currentOcc(occ.eventId, null);
  const next = publicDoc(face, by.me.id);
  if (was && (was.day !== next.day || (was.start ?? null) !== (next.start ?? null))) forgetReminders(occ.eventId);
  background('saving a surprise', db.merge(EVENTS, occ.eventId, json({
    allDay: next.allDay, day: next.day, endDay: next.endDay ?? null, start: next.start ?? null, end: next.end ?? null, tz: next.tz ?? null,
    remind: next.remind ?? null, surprise: { keep: next.surprise!.keep, dress: next.surprise!.dress ?? null, hint: next.surprise!.hint ?? null },
  })));
  queueDigest(occ.eventId, was, currentOcc(occ.eventId, null), routes.event(occ.eventId));
}

/** The planner opens it up: one merge from the private plan, then the good news. */
export function revealSurprise(occ: Occ, plan: SurprisePlan, by: Actor): void {
  const timed = !plan.allDay && !!plan.start;
  background('revealing a surprise', db.merge(EVENTS, occ.eventId, json({
    title: plan.title, kind: plan.kind, emoji: plan.emoji ?? null, place: plan.place ?? null, notes: plan.notes ?? null, from: plan.from ?? null,
    day: plan.day, endDay: plan.endDay && plan.endDay > plan.day ? plan.endDay : null,
    allDay: !timed, start: timed ? plan.start : null, end: timed ? (plan.end ?? null) : null, tz: timed ? (plan.tz ?? by.tz) : null,
    surprise: { revealedAt: now() },
  })));
  if (by.partner) {
    background('telling about a reveal', notify.partner({
      feature: FEATURE, kind: 'gift', title: `${by.me.name} revealed the surprise`, link: link(FEATURE, routes.event(occ.eventId)),
      key: `${FEATURE}:reveal:${occ.eventId}`,
    }));
  }
  moment('calendar.surprise-revealed', { about: eventRef(occ.eventId, 'A surprise', '🎁') });
}

export const markUnwrapped = (eventId: string): void =>
  background('noting the unwrap', db.merge(EVENTS, eventId, { surprise: { seenAt: now() } }));

/** Planner only. The private plan is deleted for good, so there is no undo. */
export function removeSurprise(occ: Occ, by: Actor): void {
  background('removing a surprise', softDelete(EVENTS, occ.eventId, by.me.id));
  background('removing a surprise plan', db.del(SURPRISES, occ.eventId));
  background('clearing a notice', notify.clear(digestKey(occ.eventId)));
  forgetReminders(occ.eventId);
  queueDigest(occ.eventId, occ, null, routes.day(occ.day));
}
