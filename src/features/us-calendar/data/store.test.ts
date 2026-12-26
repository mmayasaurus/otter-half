// What the writes leave behind, over a small in-memory store with the real merge-patch rules.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Data = { [key: string]: unknown };
const docs = vi.hoisted(() => new Map<string, { id: string; data: Record<string, unknown>; private: boolean; updatedAt: number }>());
const calls = vi.hoisted(() => ({ keep: [] as unknown[], unkeep: [] as unknown[], clear: [] as string[], n: 0 }));

vi.mock('@/core/sdk', async (original) => {
  const patched = (target: unknown, patch: unknown): unknown => {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) return patch;
    const out: Data = typeof target === 'object' && target !== null && !Array.isArray(target) ? { ...target } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete out[k];
      else out[k] = patched(out[k], v);
    }
    return out;
  };
  const set = (coll: string, id: string, data: unknown, opts?: { private?: boolean }): void =>
    void docs.set(`${coll}/${id}`, { id, data: data as Data, private: opts?.private ?? false, updatedAt: 1 });
  const merge = (coll: string, id: string, patch: unknown): void => {
    const old = docs.get(`${coll}/${id}`);
    set(coll, id, patched(old?.data, patch), { private: old?.private });
  };
  const db = {
    get: (coll: string, id: string) => docs.get(`${coll}/${id}`),
    list: (coll: string) => [...docs].filter(([k]) => k.startsWith(`${coll}/`)).map(([, d]) => d),
    set: async (...a: Parameters<typeof set>) => set(...a),
    merge: async (...a: Parameters<typeof merge>) => merge(...a),
    del: async (coll: string, id: string) => void docs.delete(`${coll}/${id}`),
    batch: async (ops: { op: string; coll: string; id: string; data?: unknown; patch?: unknown }[]) => {
      for (const o of ops) {
        if (o.op === 'del') docs.delete(`${o.coll}/${o.id}`);
        else if (o.op === 'set') set(o.coll, o.id, o.data);
        else merge(o.coll, o.id, o.patch);
      }
    },
  };
  return { ...(await original<object>()), db, newId: () => `new${++calls.n}`, now: () => Date.UTC(2026, 5, 10, 12) };
});
vi.mock('@/core/services', async (original) => {
  const real = await original<{ notify: object }>();
  return { ...real, notify: { ...real.notify, clear: async (key: string) => void calls.clear.push(key), partner: async () => undefined } };
});
vi.mock('@/kits/us-common-kit', async (original) => ({
  ...(await original<object>()), moment: () => undefined, keep: async (k: unknown) => calls.keep.push(k), unkeep: async (r: unknown) => calls.unkeep.push(r),
}));

import { EVENTS, EXCEPTIONS, SENT, SOMEDAY, SURPRISES, eventRef, exceptionId, occRef, type CalEvent, type CalException, type EventFields, type Occ, type Row, type SomedayIdea } from '../model';
import { keyBetween } from '@/kits/us-plan-kit';
import { buildOcc, expand } from '../logic/expand';
import { ME, YOU, event, weekly } from '../logic/testkit';
import { addIdea, cancelOcc, createEvent, currentOcc, endSeriesBefore, moveIdea, moveToSomeday, previewSeries, removeEvent, restoreEvent, restoreOcc, sayYes, saveOneOff, saveSeries, saveThisOne, trayIdeas } from './store';
import { createSurprise, revealSurprise, saveSurprise } from './surprise';
import type { Actor } from './core';

const TODAY = '2026-06-10'; // a Wednesday
const member = (id: string, name: string) => ({ id, name, color: 'x', otter: {}, joinedAt: 1 }) as unknown as Actor['me'];
const me: Actor = { me: member(ME, 'Ana'), partner: member(YOU, 'Bo'), today: TODAY, tz: 'UTC' };
const rows = <T,>(coll: string): Row<T>[] => [...docs].filter(([k]) => k.startsWith(`${coll}/`)).map(([, d]) => ({ id: d.id, data: d.data as T }));
const ev = (id: string): Row<CalEvent> => rows<CalEvent>(EVENTS).find((e) => e.id === id)!;
const days = (id?: string): string[] => expand(rows<CalEvent>(EVENTS), rows<CalException>(EXCEPTIONS), '2026-05-01', '2026-07-31').filter((o) => !id || o.eventId === id).map((o) => o.day);
const put = (id: string, data: Partial<CalEvent> & { day: string }): Row<CalEvent> => {
  docs.set(`${EVENTS}/${id}`, { id, data: { ...event(id, data).data }, private: false, updatedAt: 1 });
  return ev(id);
};
const fieldsOf = (o: Occ): EventFields => ({
  title: o.title, kind: o.kind, who: o.who, emoji: o.emoji ?? null, allDay: o.allDay, day: o.day, endDay: o.endDay > o.day ? o.endDay : null, start: o.start ?? null, end: o.end ?? null, tz: o.tz ?? null,
  place: o.place ?? null, notes: o.notes ?? null, remind: o.remind, remindWho: null,
});
const one = (id: string, day: string): Occ & { occDay: string } => currentOcc(id, day) as Occ & { occDay: string };

beforeEach(() => {
  docs.clear();
  calls.keep.length = 0;
  calls.unkeep.length = 0;
  calls.clear.length = 0;
});

describe('a one-off', () => {
  it('writes only what changed, so the other one keeps theirs', () => {
    put('a', { title: 'Dinner', day: '2026-06-13', allDay: true });
    const occ = currentOcc('a', null)!;
    const before = fieldsOf(occ);
    docs.get(`${EVENTS}/a`)!.data.notes = 'from Bo';
    saveOneOff(occ, before, { ...before, place: 'Harbour street' }, null, me);
    expect(ev('a').data).toMatchObject({ notes: 'from Bo', place: 'Harbour street' });
  });
  it('comes back after Undo', () => {
    put('a', { day: '2026-06-13' });
    const undo = removeEvent('a', me);
    expect(days()).toEqual([]);
    undo();
    expect(days()).toEqual(['2026-06-13']);
  });
});

describe('a series', () => {
  const series = { title: 'Walk', day: '2026-06-03', allDay: true, repeat: weekly('2026-06-03', [3]) };
  it('takes off one day, or the rest, and puts them back', () => {
    put('w', series);
    const all = days();
    const undoOne = cancelOcc(one('w', '2026-06-17'));
    expect(days()).not.toContain('2026-06-17');
    undoOne();
    expect(days()).toEqual(all);
    const undoRest = endSeriesBefore(one('w', '2026-06-17'), me);
    expect(days()).toEqual(['2026-06-03', '2026-06-10']);
    undoRest();
    expect(days()).toEqual(all);
  });
  it('moves from today on and leaves the past alone', () => {
    put('w', series);
    const occ = one('w', '2026-06-17');
    const base = fieldsOf(occ);
    saveThisOne(occ, base, base, { ...base, place: 'The dunes' }, me);
    const after = { ...base, day: '2026-06-18' };
    const { plan, drops } = previewSeries(ev('w'), '2026-06-17', after, weekly('2026-06-18', [4]), rows(EXCEPTIONS), TODAY);
    expect(drops).toBe(1);
    const id = saveSeries(ev('w'), '2026-06-17', base, after, plan, me);
    expect(id).not.toBe('w');
    expect(days('w')).toEqual(['2026-06-03']);
    expect(days(id).slice(0, 3)).toEqual(['2026-06-11', '2026-06-18', '2026-06-25']);
    expect(rows<CalException>(EXCEPTIONS)[0].data.deletedAt).toBeTypeOf('number');
  });
  it('starts afresh on a day whose changes were reset', () => {
    put('w', series);
    const id = exceptionId('w', '2026-06-17');
    docs.set(`${EXCEPTIONS}/${id}`, { id, data: { v: 1, eventId: 'w', occDay: '2026-06-17', patch: { title: 'Old' }, deletedAt: 5 }, private: false, updatedAt: 1 });
    const base = fieldsOf(buildOcc(ev('w'), '2026-06-17'));
    saveThisOne(one('w', '2026-06-17'), base, base, { ...base, place: 'The dunes' }, me);
    expect(one('w', '2026-06-17')).toMatchObject({ title: 'Walk', place: 'The dunes' });
  });
});

describe('Someday', () => {
  const tray = () => trayIdeas(rows<SomedayIdea>(SOMEDAY), rows<CalEvent>(EVENTS));
  it('lends an idea to the calendar and takes it back', () => {
    const idea = addIdea({ title: 'Kites' }, me);
    const id = createEvent({ v: 1, title: 'Kites', kind: 'plain', who: 'both', allDay: true, day: '2026-06-13' }, idea);
    expect(tray().open).toEqual([]);
    expect(tray().placed.map((i) => i.id)).toEqual([idea]);
    const undo = moveToSomeday(currentOcc(id, null)!, me);
    expect(tray().open.map((i) => i.id)).toEqual([idea]);
    undo();
    expect(tray().placed.map((i) => i.id)).toEqual([idea]);
  });
});

describe('a date night', () => {
  it('is kept by the first yes only', () => {
    put('d', { title: 'Cinema', kind: 'date', day: '2026-06-09' });
    expect(sayYes(currentOcc('d', null)!, me)).toBe(true);
    expect(sayYes(currentOcc('d', null)!, { ...me, me: me.partner!, partner: me.me })).toBe(false);
    expect(calls.keep).toHaveLength(1);
    expect(Object.keys(ev('d').data.outcome!.yes!)).toHaveLength(2);
    const undo = removeEvent('d', me);
    expect(calls.unkeep).toHaveLength(1);
    undo();
    expect(calls.keep).toHaveLength(2);
  });
  it('starts afresh on a new day, and gives its keepsake back', () => {
    put('d', { title: 'Cinema', kind: 'date', day: '2026-06-09' });
    sayYes(currentOcc('d', null)!, me);
    const occ = currentOcc('d', null)!;
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), day: '2026-06-12' }, null, me);
    expect(calls.unkeep).toHaveLength(1);
    expect(currentOcc('d', null)!.state).toMatchObject({ outcome: null, happenedAt: null });
  });
});

describe('a trip', () => {
  it('gets its keepsake back when the plan comes back', () => {
    put('t', { title: 'Dunes', kind: 'trip', day: '2026-06-01', endDay: '2026-06-03', keptAt: 5 });
    removeEvent('t', me);
    expect(calls.unkeep).toHaveLength(1);
    restoreEvent('t');
    expect(calls.keep).toEqual([expect.objectContaining({ kind: 'trip', title: 'Dunes' })]);
  });
});

describe('a surprise', () => {
  const plan = { v: 1 as const, title: 'Balloon', kind: 'date' as const, day: '2026-06-13', allDay: false, start: '17:00', tz: 'UTC', place: 'Meadow', notes: 'Pilot' };
  const face = { day: '2026-06-13', keep: 'hours' as const, start: '16:00', end: '20:00', tz: 'UTC', dress: 'warm' };
  it('shares nothing real before the reveal, not even after an edit', async () => {
    const id = await createSurprise(plan, face, me);
    saveSurprise(currentOcc(id, null)!, { ...plan, title: 'Balloon ride' }, { ...face, day: '2026-06-14', keep: 'day' }, me);
    expect(docs.get(`${SURPRISES}/${id}`)).toMatchObject({ private: true, data: { title: 'Balloon ride' } });
    expect(JSON.stringify(ev(id))).not.toMatch(/Balloon|Meadow|Pilot|date"/);
    expect(ev(id).data).toMatchObject({ day: '2026-06-14', allDay: true });
    revealSurprise(currentOcc(id, null)!, { ...plan, title: 'Balloon ride', day: '2026-06-14' }, me);
    expect(ev(id).data).toMatchObject({ title: 'Balloon ride', kind: 'date', start: '17:00', place: 'Meadow', allDay: false });
    expect(ev(id).data.end).toBeUndefined();
  });
});

describe('a plan that starts to repeat', () => {
  const again = weekly('2026-06-09', [2]);
  const repeatIt = (id: string): void => {
    const occ = currentOcc(id, null)!;
    saveOneOff(occ, fieldsOf(occ), fieldsOf(occ), again, me);
  };
  it('keeps its comments, its answer and its keepsake on the first day', () => {
    put('d', { title: 'Cinema', kind: 'date', day: '2026-06-09' });
    sayYes(currentOcc('d', null)!, me);
    const ref = occRef(currentOcc('d', null)!);
    repeatIt('d');
    const first = one('d', '2026-06-09');
    expect(occRef(first)).toEqual(ref);
    expect(first.state.happenedAt).toBeTypeOf('number');
    expect(occRef(one('d', '2026-06-16')).id).toBe('d.2026-06-16');
    expect(one('d', '2026-06-16').state.happenedAt).toBeNull();
    expect([calls.keep.length, calls.unkeep.length]).toEqual([1, 0]);
    // The second yes joins the first one, instead of making a second keepsake.
    expect(sayYes(first, { ...me, me: me.partner!, partner: me.me })).toBe(false);
    expect(calls.keep).toHaveLength(1);
  });
  it('takes that one keepsake along when it goes, and brings it back', () => {
    put('d', { title: 'Cinema', kind: 'date', day: '2026-06-09' });
    sayYes(currentOcc('d', null)!, me);
    repeatIt('d');
    const undo = removeEvent('d', me);
    expect(calls.unkeep).toEqual([eventRef('d', 'Cinema', expect.anything())]);
    undo();
    expect(calls.keep).toHaveLength(2);
  });
  it('is the opened day again when the repeating stops', () => {
    put('w', { title: 'Walk', day: '2026-06-12', allDay: true, repeat: weekly('2026-06-12', [5]) });
    const occ = one('w', '2026-06-19');
    const base = fieldsOf(occ);
    const { plan } = previewSeries(ev('w'), '2026-06-19', base, null, rows(EXCEPTIONS), TODAY);
    saveSeries(ev('w'), '2026-06-19', base, base, plan, me);
    expect(days('w')).toEqual(['2026-06-19']);
    expect(occRef(currentOcc('w', null)!)).toEqual(occRef(occ));
  });
  it('takes the words of someone who was still typing on the single plan', () => {
    put('a', { title: 'Walk', day: '2026-06-09' });
    const occ = currentOcc('a', null)!;
    repeatIt('a');
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), place: 'The pier' }, null, me);
    expect(one('a', '2026-06-09').place).toBe('The pier');
    expect(one('a', '2026-06-16').place).toBeUndefined();
  });
});

describe('something that happened, on another day', () => {
  const trip = { title: 'Dunes', kind: 'trip' as const, allDay: true, day: '2026-06-01', endDay: '2026-06-03', keptAt: 5, packingSentAt: 4, memorySentAt: 6 };
  const change = (patch: Partial<EventFields>): void => {
    const occ = currentOcc('t', null)!;
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), ...patch }, null, me);
  };
  it('lets a moved trip finish afresh', () => {
    put('t', trip);
    change({ day: '2026-07-01', endDay: '2026-07-03' });
    expect(calls.unkeep).toHaveLength(1);
    for (const k of ['keptAt', 'packingSentAt', 'memorySentAt']) expect(ev('t').data).not.toHaveProperty(k);
  });
  it('does the same for a trip that goes on, and for one that is no trip any more', () => {
    put('t', trip);
    change({ endDay: '2026-06-12' });
    expect(calls.unkeep).toHaveLength(1);
    put('t', trip);
    change({ kind: 'plain' });
    expect(calls.unkeep).toHaveLength(2);
  });
  it('leaves the keepsake alone for a new name, place or earlier end', () => {
    put('t', trip);
    change({ title: 'The dunes', place: 'North', endDay: '2026-06-02' });
    expect(calls.unkeep).toHaveLength(0);
    expect(ev('t').data.keptAt).toBe(5);
  });
  it('keeps the packing nudge of a trip that has not begun', () => {
    put('t', { ...trip, day: '2026-06-20', endDay: '2026-06-22', keptAt: undefined });
    change({ day: '2026-06-21', endDay: '2026-06-23' });
    expect(ev('t').data.packingSentAt).toBe(4);
  });
  it('works for one day of a series', () => {
    put('s', { title: 'Away', kind: 'trip', allDay: true, day: '2026-06-01', repeat: weekly('2026-06-01', [1]) });
    const id = exceptionId('s', '2026-06-08');
    docs.set(`${EXCEPTIONS}/${id}`, { id, data: { v: 1, eventId: 's', occDay: '2026-06-08', keptAt: 5 }, private: false, updatedAt: 1 });
    const occ = one('s', '2026-06-08');
    saveThisOne(occ, fieldsOf(occ), fieldsOf(occ), { ...fieldsOf(occ), day: '2026-06-11' }, me);
    expect(calls.unkeep).toHaveLength(1);
    expect(one('s', '2026-06-08')).toMatchObject({ day: '2026-06-11', state: { keptAt: null } });
  });
});

describe('reminders of a plan that goes or moves', () => {
  const mark = (id: string, data: object = {}): void => void docs.set(`${SENT}/${id}`, { id, data: { at: 1, ...data }, private: false, updatedAt: 1 });
  it('leave the inbox with it, and only its own', () => {
    put('a', { day: '2026-06-13' });
    mark('r.a.0.x.60.0', { shown: true });
    mark('r.a.0.x.60.1');
    mark('r.ab.0.x.60.1');
    removeEvent('a', me);
    expect(calls.clear.filter((k) => k.startsWith('r.')).sort()).toEqual(['r.a.0.x.60.0', 'r.a.0.x.60.1']);
    expect(rows(SENT).map((r) => r.id).sort()).toEqual(['r.a.0.x.60.0', 'r.ab.0.x.60.1']);
  });
  it('go day by day for a series', () => {
    put('w', { day: '2026-06-03', allDay: true, repeat: weekly('2026-06-03', [3]) });
    for (const d of ['2026-06-10', '2026-06-17', '2026-06-24']) mark(`r.w.${d}.${d}.0.1`);
    cancelOcc(one('w', '2026-06-10'));
    expect(calls.clear.filter((k) => k.startsWith('r.'))).toEqual(['r.w.2026-06-10.2026-06-10.0.1']);
    endSeriesBefore(one('w', '2026-06-24'), me);
    expect(rows(SENT).map((r) => r.id)).toEqual(['r.w.2026-06-17.2026-06-17.0.1']);
  });
  it('go when it moves, and stay for anything else', () => {
    put('a', { day: '2026-06-13' });
    mark('r.a.0.2026-06-13.0.1');
    const occ = currentOcc('a', null)!;
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), place: 'Pier' }, null, me);
    expect(calls.clear).toEqual([]);
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), day: '2026-06-14' }, null, me);
    expect(calls.clear).toEqual(['r.a.0.2026-06-13.0.1']);
  });
});

describe('putting things back', () => {
  const tray = () => trayIdeas(rows<SomedayIdea>(SOMEDAY), rows<CalEvent>(EVENTS));
  it('takes the idea off the tray again', () => {
    const idea = addIdea({ title: 'Kites' }, me);
    const id = createEvent({ v: 1, title: 'Kites', kind: 'plain', who: 'both', allDay: true, day: '2026-06-13' }, idea);
    removeEvent(id, me);
    expect(tray().open).toHaveLength(1);
    restoreEvent(id);
    expect(tray().open).toEqual([]);
    expect(tray().placed.map((i) => i.id)).toEqual([idea]);
  });
  it('leaves an idea with the plan it has found meanwhile', () => {
    const idea = addIdea({ title: 'Kites' }, me);
    const make = () => createEvent({ v: 1, title: 'Kites', kind: 'plain', who: 'both', allDay: true, day: '2026-06-13' }, idea);
    const old = make();
    removeEvent(old, me);
    const next = make();
    restoreEvent(old);
    expect(rows<SomedayIdea>(SOMEDAY)[0].data.scheduledAs).toBe(next);
  });
  it('does the same for a plan that was moved to the tray', () => {
    put('a', { title: 'Kites', day: '2026-06-13' });
    moveToSomeday(currentOcc('a', null)!, me);
    expect(tray().open).toHaveLength(1);
    restoreEvent('a');
    expect(tray().open).toEqual([]);
  });
  it('writes nothing for a day that was never taken off', () => {
    put('w', { day: '2026-06-03', repeat: weekly('2026-06-03', [3]) });
    restoreOcc('w', '2026-06-10');
    expect(rows(EXCEPTIONS)).toEqual([]);
  });
});

describe('the order of the tray', () => {
  it('sorts ideas that were added in the same moment', () => {
    for (const id of ['a', 'b', 'c']) docs.set(`${SOMEDAY}/${id}`, { id, data: { v: 1, title: id, pos: keyBetween(null, null), by: ME }, private: false, updatedAt: 1 });
    const order = () => trayIdeas(rows<SomedayIdea>(SOMEDAY), []).open;
    const ids = () => order().map((i) => i.id);
    expect(ids()).toEqual(['a', 'b', 'c']);
    moveIdea(order(), 'c', 1);
    expect(ids()).toEqual(['a', 'c', 'b']);
    moveIdea(order(), 'a', 2);
    expect(ids()).toEqual(['c', 'b', 'a']);
    moveIdea(order(), 'b', 0);
    expect(ids()).toEqual(['b', 'c', 'a']);
  });
});
