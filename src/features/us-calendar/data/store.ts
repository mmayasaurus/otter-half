// Every write to plans and Someday ideas (spec 4.4–4.7, 5.7). Plain optimistic writes only: all of it works offline.
import { db, newId, now, type BatchOp } from '@/core/sdk';
import { notify } from '@/core/services';
import { keep, moment, unkeep, type KeepInput } from '@/kits/us-common-kit';
import { addDays, keyAt, keyBetween, restore, softDelete, sortByPos } from '@/kits/us-plan-kit';
import {
  EVENTS, EXCEPTIONS, SENT, SOMEDAY, eventRef, exceptionId, isWrapped, occRef, occRoute, routes,
  type CalEvent, type CalException, type EventFields, type LocalDay, type Occ, type OccState, type Row, type Rule, type SentMark, type SomedayIdea,
} from '../model';
import { buildOcc, nextOccDay, planPatternChange, type PatternChange } from '../logic/expand';
import { diffFields, exceptionPatch } from '../logic/change';
import { ledgerPrefix } from '../logic/remind';
import { background, json, type Actor } from './core';
import { digestKey, queueDigest } from './digest';

/** A rule as a merge patch that replaces the old one: parts it does not have are cleared. */
const ruleJson = (r: Rule | null): Rule | null =>
  r && ({ mode: 'schedule', every: r.every, unit: r.unit, anchor: r.anchor, weekdays: r.weekdays ?? null, monthDay: r.monthDay ?? null, until: r.until ?? null } as unknown as Rule);

const strip = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0))) as T;

const eventRow = (id: string): Row<CalEvent> | undefined => {
  const d = db.get<CalEvent>(EVENTS, id);
  return d?.data ? { id, data: d.data } : undefined;
};
const exceptionRow = (id: string): Row<CalException> | undefined => {
  const d = db.get<CalException>(EXCEPTIONS, id);
  return d?.data ? { id, data: d.data } : undefined;
};
/** How an occurrence reads right now, straight from the documents. */
export function currentOcc(eventId: string, occDay: LocalDay | null): Occ | null {
  const ev = eventRow(eventId);
  return ev ? buildOcc(ev, occDay, occDay ? exceptionRow(exceptionId(eventId, occDay)) : undefined) : null;
}

// ── create ─────────────────────────────────────────────────────────────────────────────────────────────────

export function createEvent(data: CalEvent, ideaId?: string): string {
  const id = newId();
  // `title` stays even when empty: only a wrapped surprise has no title, and those are written elsewhere.
  const doc = json({ ...strip(data), title: data.title, allDay: data.allDay, ...(ideaId ? { fromSomeday: ideaId } : {}) });
  background('adding a plan', ideaId
    ? db.batch([{ op: 'set', coll: EVENTS, id, data: doc }, { op: 'merge', coll: SOMEDAY, id: ideaId, patch: { scheduledAs: id, scheduledOn: data.day } }])
    : db.set(EVENTS, id, doc));
  moment('calendar.planned', { about: eventRef(id, data.title), quiet: true });
  const first = data.repeat ? data.day : null;
  queueDigest(id, null, buildOcc({ id, data }, first), routes.event(id));
  return id;
}

/** One occurrence's own document. After a reset it starts afresh: a merge would stay deleted, or revive old changes. */
function writeException(eventId: string, occDay: LocalDay, patch: object): Promise<unknown> {
  const id = exceptionId(eventId, occDay);
  const base = { v: 1, eventId, occDay };
  return db.get<CalException>(EXCEPTIONS, id)?.data?.deletedAt != null
    ? db.set(EXCEPTIONS, id, json(strip({ ...base, ...patch })))
    : db.merge(EXCEPTIONS, id, json({ ...base, ...patch }));
}

/** What the scrapbook gets from a date night or a trip. */
export const keepsakeOf = (o: Occ): KeepInput =>
  ({ day: o.day, kind: o.kind === 'trip' ? 'trip' : 'date', title: o.title, by: o.kind === 'trip' ? o.who : 'both', source: occRef(o) });

// ── edit ───────────────────────────────────────────────────────────────────────────────────────────────────

const sameTime = (a: EventFields, b: EventFields): boolean => a.allDay === b.allDay && a.day === b.day && (a.start ?? null) === (b.start ?? null) && (a.tz ?? null) === (b.tz ?? null);

/**
 * What a change means for something that already happened. A new day, or another kind of plan, starts it afresh: its
 * answer goes, and so does the keepsake of the day it did not happen on. A trip that now ends in the days ahead has not
 * finished either. Returns the state to clear.
 */
function startAfresh(occ: Occ, before: EventFields, after: EventFields, today: LocalDay): OccState {
  const s = occ.state;
  const longer = (after.endDay ?? after.day) !== (before.endDay ?? before.day) && (after.endDay ?? after.day) >= today;
  if (before.day === after.day && before.kind === after.kind && !longer) return {};
  if (!s.outcome && !s.happenedAt && !s.keptAt) return {};
  dropKeepsake(occ);
  return { outcome: null, happenedAt: null, keptAt: null, memorySentAt: null, ...(s.keptAt ? { packingSentAt: null, dismissed: null } : {}) };
}

/** Save a one-off. `before` is what the editor loaded; only the fields that changed are written. */
export function saveOneOff(occ: Occ, before: EventFields, after: EventFields, repeat: Rule | null, by: Actor): void {
  const was = currentOcc(occ.eventId, null) ?? occ;
  const live = eventRow(occ.eventId)?.data;
  // My partner made it repeat while I was typing: what I typed belongs to the day I was looking at, its first one.
  if (live?.repeat && !repeat) {
    saveThisOne(currentOcc(occ.eventId, live.day) as Occ & { occDay: LocalDay }, live, before, after, by);
    return;
  }
  const patch: Record<string, unknown> = { ...diffFields(before, after), ...startAfresh(was, before, after, by.today) };
  if (repeat) Object.assign(patch, { repeat: ruleJson(repeat), firstRef: live?.firstRef ?? 'event' });
  if (Object.keys(patch).length === 0) return;
  background('saving a plan', db.merge(EVENTS, occ.eventId, json(patch)));
  if (!sameTime(before, after)) forgetReminders(occ.eventId);
  const ev = eventRow(occ.eventId);
  queueDigest(occ.eventId, was, ev ? buildOcc(ev, repeat ? ev.data.day : null) : null, routes.event(occ.eventId));
}

/** "Just this one": the changes live on the occurrence's own document. */
export function saveThisOne(occ: Occ & { occDay: LocalDay }, series: EventFields, before: EventFields, after: EventFields, by: Actor): void {
  const patch = exceptionPatch(series, before, after);
  if (Object.keys(patch).length === 0) return;
  const was = currentOcc(occ.eventId, occ.occDay) ?? occ;
  const cleared = startAfresh(was, before, after, by.today);
  background('saving one day', writeException(occ.eventId, occ.occDay, { patch }));
  if (Object.keys(cleared).length > 0) patchOccState(was, cleared);
  if (!sameTime(before, after)) forgetReminders(occ.eventId, (id) => id.startsWith(ledgerPrefix(occ.eventId, occ.occDay)));
  queueDigest(occ.key, was, currentOcc(occ.eventId, occ.occDay), occRoute(occ));
}

/** What "Every one" would do to the pattern, so the editor can ask before one-day changes are dropped. */
export function previewSeries(
  ev: Row<CalEvent>, occDay: LocalDay, after: EventFields, repeat: Rule | null, exceptions: readonly Row<CalException>[], today: LocalDay,
): { plan: PatternChange; drops: number } {
  const plan = planPatternChange(ev, exceptions, { occDay, day: after.day, endDay: after.endDay ?? null, repeat }, today);
  const resets = new Set('resets' in plan ? plan.resets : []);
  const drops = exceptions.filter((x) => resets.has(x.id) && (x.data.cancelled || Object.keys(x.data.patch ?? {}).length > 0)).length;
  return { plan, drops };
}

/** "Every one". Resolves the event to open afterwards: a running series carries on as a new one. */
export function saveSeries(ev: Row<CalEvent>, occDay: LocalDay, before: EventFields, after: EventFields, plan: PatternChange, by: Actor): string {
  const { day: _d, endDay: _e, ...fields } = diffFields(before, after);
  const was = currentOcc(ev.id, occDay) ?? buildOcc(ev, occDay);
  const resets: BatchOp[] = !('resets' in plan) ? []
    : plan.resets.map((id) => ({ op: 'merge', coll: EXCEPTIONS, id, patch: { deletedAt: now(), deletedBy: by.me.id } }));
  const shown = (id: string): Occ | null => {
    const row = eventRow(id);
    if (!row) return null;
    return buildOcc(row, !row.data.repeat ? null : after.day >= row.data.day ? after.day : row.data.day);
  };

  if (plan.mode === 'split') {
    const id = newId();
    // Everything the old plan was and the form changed, but none of what happened to it.
    const { fromSomeday: _s, outcome: _o, happenedAt: _h, keptAt: _k, memorySentAt: _m, packingSentAt: _p, dismissed: _x, repeat: _r, firstRef: _f, ...old } = ev.data;
    const data = strip({ ...old, ...after, day: plan.day, endDay: plan.endDay, repeat: plan.repeat });
    background('changing a series', db.batch([
      { op: 'merge', coll: EVENTS, id: ev.id, patch: { repeat: { until: plan.until } } },
      { op: 'set', coll: EVENTS, id, data: json({ ...data, title: after.title, allDay: after.allDay }) },
      ...resets,
    ]));
    forgetReminders(ev.id, (x) => markedDay(x, ev.id) > plan.until);
    queueDigest(ev.id, was, shown(id), routes.event(id));
    return id;
  }

  const patch: Record<string, unknown> = { ...fields };
  if (plan.mode === 'place') {
    if (plan.day !== ev.data.day) patch.day = plan.day;
    if ((plan.endDay ?? null) !== (ev.data.endDay ?? null)) patch.endDay = plan.endDay;
    if (JSON.stringify(plan.repeat) !== JSON.stringify(ev.data.repeat ?? null)) patch.repeat = ruleJson(plan.repeat);
    // What is left of a series is the opened day: it keeps that day's comments, and what is known about it.
    if (!plan.repeat && !was.own) Object.assign(patch, { firstRef: occDay, ...was.state });
  }
  if (Object.keys(patch).length === 0 && resets.length === 0) return ev.id;
  background('saving a series', db.batch([{ op: 'merge', coll: EVENTS, id: ev.id, patch: json(patch) }, ...resets]));
  if (!sameTime(before, after) || resets.length > 0) forgetReminders(ev.id);
  queueDigest(ev.id, was, shown(ev.id), routes.event(ev.id));
  return ev.id;
}

/** Per-occurrence state: on the event when the occurrence is its own (see `Occ.own`), else on the occurrence's document. */
export function patchOccState(occ: Pick<Occ, 'eventId' | 'occDay' | 'own'>, patch: OccState): void {
  if (occ.own || occ.occDay === null) background('saving how it went', db.merge(EVENTS, occ.eventId, json(patch)));
  else background('saving how it went', writeException(occ.eventId, occ.occDay, patch));
}

// ── delete ─────────────────────────────────────────────────────────────────────────────────────────────────

const quietDown = (key: string): void => background('clearing a notice', notify.clear(digestKey(key)));

const markedDay = (id: string, eventId: string): string => id.slice(ledgerPrefix(eventId).length).split('.')[0];
/**
 * Takes the reminders of a plan out of both inboxes: it moved, or it is off the calendar. A mark that nobody has seen
 * goes as well, so that a plan which comes back in time can still remind.
 */
export function forgetReminders(eventId: string, which: (id: string) => boolean = () => true): void {
  const prefix = ledgerPrefix(eventId);
  for (const d of db.list<SentMark>(SENT)) {
    if (!d.id.startsWith(prefix) || !which(d.id)) continue;
    background('clearing a reminder', notify.clear(d.id));
    if (!d.data?.shown && !d.data?.closed) background('forgetting a reminder', db.del(SENT, d.id));
  }
}

function dropKeepsake(o: Occ): void {
  if (o.state.happenedAt || o.state.keptAt) background('taking back a keepsake', unkeep(occRef(o)));
}
/** After Undo, or "Put it back": what was in the scrapbook returns to it. */
function keepAgain(o: Occ | null): void {
  if (!o) return;
  if (o.kind === 'date' && o.state.happenedAt) background('keeping a date', keep(keepsakeOf(o)));
  if (o.kind === 'trip' && o.state.keptAt) background('keeping a trip', keep(keepsakeOf(o)));
}
/** Every occurrence of a plan that has something of its own in the scrapbook. */
function keptOccs(ev: Row<CalEvent>): Occ[] {
  const changed = db.list<CalException>(EXCEPTIONS).filter((x) => x.data?.eventId === ev.id && x.data.deletedAt == null).map((x): Row<CalException> => ({ id: x.id, data: x.data }));
  const first = changed.find((x) => x.data.occDay === ev.data.day);
  const own = !ev.data.repeat ? [buildOcc(ev, null)] : ev.data.firstRef && !first?.data.cancelled ? [buildOcc(ev, ev.data.day, first)] : [];
  const days = ev.data.repeat ? changed.filter((x) => !x.data.cancelled).map((x) => buildOcc(ev, x.data.occDay, x)).filter((o) => !o.own) : [];
  return [...own, ...days].filter((o) => o.state.happenedAt || o.state.keptAt);
}

/** The occurrence a notice about a whole plan talks about: for a series, the next one from today. */
function spokenOcc(ev: Row<CalEvent>, today: LocalDay): Occ {
  if (!ev.data.repeat) return buildOcc(ev, null);
  const exceptions = db.list<CalException>(EXCEPTIONS).filter((x) => x.data?.eventId === ev.id).map((x) => ({ id: x.id, data: x.data }));
  const day = nextOccDay(ev, exceptions, today) ?? ev.data.day;
  return buildOcc(ev, day, exceptions.find((x) => x.data.occDay === day));
}

/** A whole plan. Returns its undo. */
export function removeEvent(id: string, by: Actor): () => void {
  const ev = eventRow(id);
  if (!ev) return () => undefined;
  const shown = spokenOcc(ev, by.today);
  const kept = keptOccs(ev);
  background('removing a plan', softDelete(EVENTS, id, by.me.id));
  const idea = ev.data.fromSomeday ? db.get<SomedayIdea>(SOMEDAY, ev.data.fromSomeday) : undefined;
  const linked = idea?.data?.scheduledAs === id;
  if (idea && linked) background('returning an idea', db.merge(SOMEDAY, idea.id, { scheduledAs: null, scheduledOn: null }));
  kept.forEach(dropKeepsake);
  quietDown(id);
  forgetReminders(id);
  queueDigest(id, shown, null, routes.day(shown.day));
  return () => {
    background('putting a plan back', restore(EVENTS, id));
    if (idea && linked) background('scheduling an idea', db.merge(SOMEDAY, idea.id, { scheduledAs: id, scheduledOn: ev.data.day }));
    kept.forEach(keepAgain);
    queueDigest(id, null, currentOcc(id, shown.occDay), routes.event(id));
  };
}

/** One day of a series. Returns its undo. */
export function cancelOcc(occ: Occ & { occDay: LocalDay }): () => void {
  const id = exceptionId(occ.eventId, occ.occDay);
  background('taking one day off', writeException(occ.eventId, occ.occDay, { cancelled: true }));
  dropKeepsake(occ);
  quietDown(occ.key);
  forgetReminders(occ.eventId, (x) => x.startsWith(ledgerPrefix(occ.eventId, occ.occDay)));
  queueDigest(occ.key, occ, null, routes.day(occ.day));
  return () => {
    background('putting a day back', db.merge(EXCEPTIONS, id, { cancelled: null }));
    keepAgain(currentOcc(occ.eventId, occ.occDay));
    queueDigest(occ.key, null, currentOcc(occ.eventId, occ.occDay), occRoute(occ));
  };
}
/** From Settings, or from the page of a plan that is gone. */
export function restoreOcc(eventId: string, occDay: LocalDay): void {
  if (!exceptionRow(exceptionId(eventId, occDay))?.data.cancelled) return;
  background('putting a day back', db.merge(EXCEPTIONS, exceptionId(eventId, occDay), { cancelled: null }));
  keepAgain(currentOcc(eventId, occDay));
}

/** This day and everything after it. Returns its undo. */
export function endSeriesBefore(occ: Occ & { occDay: LocalDay }, by: Actor): () => void {
  const ev = eventRow(occ.eventId);
  if (!ev?.data.repeat) return () => undefined;
  if (occ.occDay === ev.data.day) return removeEvent(occ.eventId, by);
  const until = ev.data.repeat.until ?? null;
  // Ending it on a day gone by still frees the days ahead, and those are the news.
  const spoken = occ.day < by.today ? spokenOcc(ev, by.today) : occ;
  const kept = keptOccs(ev).filter((o) => o.occDay !== null && o.occDay >= occ.occDay);
  background('ending a series', db.merge(EVENTS, occ.eventId, { repeat: { until: addDays(occ.occDay, -1) } }));
  kept.forEach(dropKeepsake);
  forgetReminders(occ.eventId, (x) => markedDay(x, occ.eventId) >= occ.occDay);
  queueDigest(spoken.key, spoken, null, routes.day(spoken.day));
  return () => {
    background('extending a series', db.merge(EVENTS, occ.eventId, { repeat: { until } }));
    kept.forEach(keepAgain);
    queueDigest(spoken.key, null, currentOcc(spoken.eventId, spoken.occDay), occRoute(spoken));
  };
}

export function restoreEvent(id: string): void {
  background('putting a plan back', restore(EVENTS, id));
  const ev = eventRow(id);
  if (!ev) return;
  keptOccs(ev).forEach(keepAgain);
  // The idea it was made from has its day again, unless it has found another one meanwhile.
  const idea = ev.data.fromSomeday ? db.get<SomedayIdea>(SOMEDAY, ev.data.fromSomeday) : undefined;
  const other = idea?.data?.scheduledAs && idea.data.scheduledAs !== id ? eventRow(idea.data.scheduledAs) : undefined;
  if (idea?.data && !(other && other.data.deletedAt == null)) {
    background('scheduling an idea', db.merge(SOMEDAY, idea.id, { scheduledAs: id, scheduledOn: ev.data.day }));
  }
}

// ── date nights ────────────────────────────────────────────────────────────────────────────────────────────

/** "Yes, it did". Returns true when this was the first yes, which is the one that makes the keepsake. */
export function sayYes(occ: Occ, by: Actor): boolean {
  const live = currentOcc(occ.eventId, occ.occDay) ?? occ;
  const first = Object.keys(live.state.outcome?.yes ?? {}).length === 0;
  const at = now();
  patchOccState(occ, { outcome: { yes: { [by.me.id]: at }, no: null }, ...(first ? { happenedAt: at } : {}) });
  if (first) {
    background('keeping a date', keep(keepsakeOf(occ)));
    moment('calendar.date-kept', { about: occRef(occ), quiet: true });
  }
  return first;
}
export const sayNo = (occ: Occ, by: Actor): void => patchOccState(occ, { outcome: { no: { by: by.me.id, at: now() } } });
export function unsayYes(occ: Occ): void {
  patchOccState(occ, { outcome: null, happenedAt: null });
  background('taking back a keepsake', unkeep(occRef(occ)));
}

// ── Someday ────────────────────────────────────────────────────────────────────────────────────────────────

export interface IdeaDraft { title: string; emoji?: string | null; note?: string | null; who?: SomedayIdea['who']; from?: SomedayIdea['from'] }

/** The tray: ideas without a live plan, in their order. */
export function trayIdeas(ideas: readonly Row<SomedayIdea>[], events: readonly Row<CalEvent>[]): { open: Row<SomedayIdea>[]; placed: Row<SomedayIdea>[] } {
  const live = new Set(events.filter((e) => e.data.deletedAt == null).map((e) => e.id));
  const mine = ideas.filter((i) => i.data.deletedAt == null);
  const isPlaced = (i: Row<SomedayIdea>): boolean => !!i.data.scheduledAs && live.has(i.data.scheduledAs);
  const byPos = sortByPos(mine.filter((i) => !isPlaced(i)).map((row) => ({ id: row.id, pos: row.data.pos, row }))).map((x) => x.row);
  return { open: byPos, placed: mine.filter(isPlaced).sort((a, b) => ((a.data.scheduledOn ?? '') < (b.data.scheduledOn ?? '') ? 1 : -1)) };
}

const topKey = (): string => {
  const first = db.list<SomedayIdea>(SOMEDAY).filter((d) => d.data && d.data.deletedAt == null).map((d) => d.data.pos).sort()[0];
  return keyBetween(null, first ?? null);
};

/** A new idea goes to the top of the tray. */
export function addIdea(d: IdeaDraft, by: Actor): string {
  const id = newId();
  background('adding an idea', db.set(SOMEDAY, id, json(strip({ v: 1, ...d, pos: topKey(), addedBy: by.me.id }))));
  return id;
}
export function editIdea(id: string, d: Pick<IdeaDraft, 'title' | 'emoji' | 'note'>): void {
  background('saving an idea', db.merge(SOMEDAY, id, json({ title: d.title, emoji: d.emoji || null, note: d.note || null })));
}
/** Puts an idea at `index` of the tray. `tray` is the order on screen. */
export function moveIdea(tray: readonly Row<SomedayIdea>[], id: string, index: number): void {
  const others = tray.filter((i) => i.id !== id).map((i) => ({ id: i.id, pos: i.data.pos }));
  // Two ideas added in the same moment share a key; dropping between them gives the later one a key of its own.
  const { keys, fixes } = keyAt(others, index);
  const op = (row: string, pos: string): BatchOp => ({ op: 'merge', coll: SOMEDAY, id: row, patch: { pos } });
  background('moving an idea', db.batch([op(id, keys[0]), ...fixes.map((f) => op(f.id, f.pos))]));
}
export const ideaToTop = (id: string): void => background('moving an idea', db.merge(SOMEDAY, id, { pos: topKey() }));
export function removeIdea(id: string, by: Actor): () => void {
  background('removing an idea', softDelete(SOMEDAY, id, by.me.id));
  return () => background('putting an idea back', restore(SOMEDAY, id));
}

/** A one-off goes back to being an idea; the idea it came from is revived rather than doubled. */
export function moveToSomeday(occ: Occ, by: Actor): () => void {
  const origin = occ.fromSomeday ? db.get<SomedayIdea>(SOMEDAY, occ.fromSomeday) : undefined;
  let made: string | null = null;
  if (origin?.data) background('reviving an idea', db.merge(SOMEDAY, origin.id, { deletedAt: null, scheduledAs: null, scheduledOn: null }));
  else made = addIdea({ title: occ.title, emoji: occ.emoji, note: occ.notes?.slice(0, 280), from: occ.from }, by);
  const undo = removeEvent(occ.eventId, by);
  // Whoever puts the plan back later, from Settings, should not find it in the tray as well.
  if (made) background('linking an idea', db.merge(EVENTS, occ.eventId, { fromSomeday: made }));
  return () => {
    undo();
    if (made) {
      background('removing an idea', softDelete(SOMEDAY, made, by.me.id));
      background('unlinking an idea', db.merge(EVENTS, occ.eventId, { fromSomeday: null }));
    }
    else if (origin) background('scheduling an idea', db.merge(SOMEDAY, origin.id, { scheduledAs: occ.eventId, scheduledOn: occ.day }));
  };
}

/** May this member change the plan? The other one's wrapped surprise is hands off. */
export const canEdit = (o: Pick<Occ, 'surprise'>, me: string): boolean => !isWrapped(o) || o.surprise!.by === me;
