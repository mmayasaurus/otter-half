// What the writes leave behind, over a small in-memory store with the real merge-patch rules.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Data = { [key: string]: unknown };
const docs = vi.hoisted(() => new Map<string, { id: string; data: Record<string, unknown>; private: boolean; updatedAt: number }>());
const calls = vi.hoisted(() => ({ keep: [] as unknown[], unkeep: [] as unknown[], n: 0 }));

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
      for (const o of ops) (o.op === 'set' ? set(o.coll, o.id, o.data) : merge(o.coll, o.id, o.patch));
    },
  };
  return { ...(await original<object>()), db, newId: () => `new${++calls.n}`, now: () => Date.UTC(2026, 5, 10, 12) };
});
vi.mock('@/kits/us-common-kit', async (original) => ({
  ...(await original<object>()), moment: () => undefined, keep: async (k: unknown) => calls.keep.push(k), unkeep: async (r: unknown) => calls.unkeep.push(r),
}));

import { EVENTS, EXCEPTIONS, SOMEDAY, SURPRISES, exceptionId, type CalEvent, type CalException, type EventFields, type Occ, type Row, type SomedayIdea } from '../model';
import { buildOcc, expand } from '../logic/expand';
import { ME, YOU, event, weekly } from '../logic/testkit';
import { addIdea, cancelOcc, createEvent, currentOcc, endSeriesBefore, moveToSomeday, previewSeries, removeEvent, restoreEvent, sayYes, saveOneOff, saveSeries, saveThisOne, trayIdeas } from './store';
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
  title: o.title, kind: o.kind, who: o.who, emoji: o.emoji ?? null, allDay: o.allDay, day: o.day, endDay: null, start: o.start ?? null, end: o.end ?? null, tz: o.tz ?? null,
  place: o.place ?? null, notes: o.notes ?? null, remind: o.remind, remindWho: null,
});
const one = (id: string, day: string): Occ & { occDay: string } => currentOcc(id, day) as Occ & { occDay: string };

beforeEach(() => {
  docs.clear();
  calls.keep.length = 0;
  calls.unkeep.length = 0;
});

describe('a one-off', () => {
  it('writes only what changed, so the other one keeps theirs', () => {
    put('a', { title: 'Dinner', day: '2026-06-13', allDay: true });
    const occ = currentOcc('a', null)!;
    const before = fieldsOf(occ);
    docs.get(`${EVENTS}/a`)!.data.notes = 'from Bo';
    saveOneOff(occ, before, { ...before, place: 'Harbour street' }, null);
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
    saveThisOne(occ, base, base, { ...base, place: 'The dunes' });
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
    saveThisOne(one('w', '2026-06-17'), base, base, { ...base, place: 'The dunes' });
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
    saveOneOff(occ, fieldsOf(occ), { ...fieldsOf(occ), day: '2026-06-12' }, null);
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
