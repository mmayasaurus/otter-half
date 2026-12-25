import { describe, expect, it } from 'vitest';
import type { CareEntry, CareItem, Schedule } from '@/kits/pet-cove-kit';
import type { KitRow } from './today';
import {
  UNDO_WINDOW_MS, activeCount, buildToday, canSetAside, finishedOnce, focusGroup, isResting, isSetAside, lastDoneDay, notDueCue,
  partOfDay, restingItems, rowStateText, tuckedItems,
} from './today';

const TODAY = '2027-01-14'; // a Thursday
const TOMORROW = '2027-01-15';
let age = 0;

function item(id: string, schedule: Schedule = { kind: 'daily' }, more: Partial<CareItem> = {}): CareItem {
  return { id, owner: 'a', mode: 'mine', module: 'pet-goals', title: id, icon: '🐚', kind: 'goal', schedule, share: 'me', createdAt: ++age, ...more };
}
function entry(refId: string | undefined, more: Partial<CareEntry> = {}): CareEntry {
  return { id: `e-${refId}-${++age}`, by: 'a', kind: 'goal', source: 'pet-goals', refId, at: 1000, day: TODAY, warmth: 5, share: 'me', ...more };
}
function row(i: CareItem, done = 0, more: Partial<KitRow> = {}): KitRow {
  return { item: i, done, target: i.schedule.kind === 'anytime' ? 0 : 1, lane: 'me', ...more };
}
const build = (input: Partial<Parameters<typeof buildToday>[0]>) => buildToday({ rows: [], myItems: [], myEntriesToday: [], today: TODAY, ...input });

describe('partOfDay', () => {
  it('has its edges at 4, 12 and 17', () => {
    expect([3, 4, 11, 12, 16, 17, 23, 0].map(partOfDay)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'evening']);
  });
});

describe('buildToday placement', () => {
  it('puts rows in the group of their part of day', () => {
    const rows = (['morning', 'afternoon', 'evening', 'any'] as const).map((part) => row(item(part, { kind: 'daily', part })));
    rows.push(row(item('plain')));
    const { groups } = build({ rows, myItems: rows.map((r) => r.item) });
    expect(groups.morning.map((r) => r.item.id)).toEqual(['morning']);
    expect(groups.afternoon.map((r) => r.item.id)).toEqual(['afternoon']);
    expect(groups.evening.map((r) => r.item.id)).toEqual(['evening']);
    expect(groups.any.map((r) => r.item.id)).toEqual(['any', 'plain']);
  });

  it('sends every anytime goal to the shelf once, returned by the kit or not', () => {
    const a = item('a', { kind: 'anytime' });
    const b = item('b', { kind: 'anytime' });
    const v = build({ rows: [row(a, 1)], myItems: [a, b], myEntriesToday: [entry('a')] });
    expect(v.whenever.map((r) => [r.item.id, r.doneToday, r.cue])).toEqual([['a', 1, undefined], ['b', 0, undefined]]);
    expect(Object.values(v.groups).flat()).toEqual([]);
    expect(v.allDueDone).toBe(false);
  });

  it('keeps open rows before done ones, oldest first in each', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => item(id));
    const v = build({ rows: [row(d), row(a, 1), row(c, 1), row(b)], myItems: [a, b, c, d] });
    expect(v.groups.any.map((r) => r.item.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(v.openCount).toBe(2);
  });

  it('finds what was set aside, and leaves longer rests off the page', () => {
    const aside = item('aside', undefined, { pausedUntil: TOMORROW });
    const rests = item('rests', undefined, { pausedUntil: '2027-01-16' });
    const v = build({ myItems: [aside, rests] });
    expect(v.setAside).toEqual([aside]);
    expect(v.whenever).toEqual([]);
    expect(isSetAside(aside, TODAY)).toBe(true);
    expect(isResting(rests, TODAY)).toBe(true);
    // the pause ran out: it is an ordinary goal again
    expect(isSetAside(aside, TOMORROW)).toBe(false);
    expect(isResting(rests, '2027-01-16')).toBe(false);
  });

  it('shelves a weekly goal whose target is reached', () => {
    const weekly = item('w', { kind: 'times-per-week', times: 2 });
    expect(build({ myItems: [weekly] }).whenever[0]).toMatchObject({ cue: 'done for this week', doneToday: 0, lane: 'me' });
  });

  it('hides a one-off that was finished on an earlier day, and shows one dated ahead', () => {
    const past = item('past', { kind: 'once' });
    const ahead = item('ahead', { kind: 'once', date: '2027-01-20' });
    const v = build({ myItems: [past, ahead], recentEntries: [entry('past', { day: '2027-01-12' })] });
    expect(v.whenever.map((r) => [r.item.id, r.cue])).toEqual([['ahead', 'on 20 Jan']]);
  });

  it('leaves tucked-away goals out', () => {
    const v = build({ myItems: [item('x', { kind: 'anytime' }, { archivedAt: 5 })] });
    expect(v.whenever).toEqual([]);
  });
});

describe('buildToday totals', () => {
  it('says everything is done only when there was something to do', () => {
    const a = item('a');
    expect(build({}).allDueDone).toBe(false);
    expect(build({ rows: [row(a)] }).allDueDone).toBe(false);
    expect(build({ rows: [row(a, 1)] }).allDueDone).toBe(true);
    expect(build({ rows: [row(a, 2, { target: 3 })] }).allDueDone).toBe(false);
  });

  it('counts a find for each entry on a care item, archived ones and earlier ids included', () => {
    const a = item('a', undefined, { areaId: 'body', prevIds: ['old-a'] });
    const gone = item('gone', undefined, { areaId: 'rest', archivedAt: 9 });
    const v = build({
      rows: [row(a, 1)], myItems: [a, gone],
      myEntriesToday: [entry('gone', { at: 30 }), entry('old-a', { at: 10, tiny: true }), entry(undefined), entry('even-tide')],
    });
    expect(v.gathered).toBe(2);
    expect(v.finds.map((f) => [f.areaId, f.tiny])).toEqual([['body', true], ['rest', false]]);
  });

  it('knows my latest entry and until when it can be unticked', () => {
    const a = item('a');
    const [first, second] = [entry('a', { at: 100, tiny: true }), entry('a', { at: 900 })];
    const [r] = build({ rows: [row(a, 1)], myEntriesToday: [second, first] }).groups.any;
    expect(r).toMatchObject({ lastEntryId: second.id, canUntickUntil: 900 + UNDO_WINDOW_MS, tiny: false, complete: true });
    expect(build({ rows: [row(a, 1)], myEntriesToday: [first] }).groups.any[0].tiny).toBe(true);
  });

  it('opens an exercise only when its module is there', () => {
    const a = item('a', undefined, { launch: '/f/pet-calm?tool=breath' });
    const of = (installed?: (id: string) => boolean) => build({ rows: [row(a)], installed }).groups.any[0].launchable;
    expect(of((id) => id === 'pet-calm')).toBe(true);
    expect(of(() => false)).toBe(false);
    expect(of()).toBe(false);
  });

  it('carries the shared lane and the waiting paw through', () => {
    const a = item('a', undefined, { owner: 'raft', mode: 'side-by-side' });
    expect(build({ rows: [row(a, 0, { lane: 'us', awaitingMyPaw: { entryId: 'e1' } })] }).groups.any[0]).toMatchObject({ lane: 'us', awaitingMyPaw: { entryId: 'e1' } });
  });

  it('has no routines in v1', () => {
    expect(build({ routines: [{}] }).routines).toEqual([]);
  });
});

describe('notDueCue', () => {
  const cue = (schedule: Schedule, last?: string) => notDueCue({ schedule }, TODAY, last);
  it('covers every schedule kind', () => {
    expect(cue({ kind: 'daily' })).toBeUndefined();
    expect(cue({ kind: 'anytime' })).toBeUndefined();
    expect(cue({ kind: 'weekdays', weekdays: [1, 5] })).toBe('back tomorrow');
    expect(cue({ kind: 'weekdays', weekdays: [1] })).toBe('back Monday');
    expect(cue({ kind: 'weekdays', weekdays: [4] })).toBe('back in 7 days');
    expect(cue({ kind: 'weekdays', weekdays: [] })).toBeUndefined();
    expect(cue({ kind: 'times-per-week', times: 3 })).toBe('done for this week');
    expect(cue({ kind: 'every-n-days', n: 3 }, '2027-01-13')).toBe('back Saturday');
    expect(cue({ kind: 'every-n-days', n: 10 }, '2027-01-13')).toBe('back in 9 days');
    expect(cue({ kind: 'every-n-days', n: 3 })).toBeUndefined();
    expect(cue({ kind: 'once', date: '2027-02-02' })).toBe('on 2 Feb');
    expect(cue({ kind: 'once' })).toBeUndefined();
  });
  it('takes the last day before today, across a change of id', () => {
    const a = item('a', undefined, { prevIds: ['z'] });
    expect(lastDoneDay(a, [entry('z', { day: '2027-01-10' }), entry('a', { day: '2027-01-08' }), entry('a')], TODAY)).toBe('2027-01-10');
  });
});

describe('lists and rows', () => {
  it('finds finished one-offs from the log or from the kit’s own mark', () => {
    const byLog = item('log', { kind: 'once' });
    const byMark = item('mark', { kind: 'once' }, { doneOn: '2026-10-01' });
    const today = item('today', { kind: 'once' }, { doneOn: TODAY });
    const daily = item('daily');
    const done = finishedOnce([byLog, byMark, today, daily], [entry('log', { day: '2027-01-02' }), entry('daily', { day: '2027-01-02' }), entry('today')], TODAY);
    expect(done.map((i) => i.id)).toEqual(['log', 'mark']);
  });

  it('sorts the resting and the tucked away', () => {
    const r1 = item('late', undefined, { pausedUntil: '2027-02-01' });
    const r2 = item('soon', undefined, { pausedUntil: '2027-01-18' });
    const t1 = item('old', undefined, { archivedAt: 10 });
    const t2 = item('new', undefined, { archivedAt: 20 });
    const all = [r1, r2, t1, t2];
    expect(restingItems(all, TODAY).map((i) => i.id)).toEqual(['soon', 'late']);
    expect(tuckedItems(all).map((i) => i.id)).toEqual(['new', 'old']);
    expect(activeCount(all)).toBe(2);
  });

  it('speaks a row’s state', () => {
    expect(rowStateText({ done: 0, target: 1, complete: false, tiny: false })).toBe('not done yet today');
    expect(rowStateText({ done: 1, target: 1, complete: true, tiny: false })).toBe('done');
    expect(rowStateText({ done: 1, target: 1, complete: true, tiny: true })).toBe('done, tiny version');
    expect(rowStateText({ done: 2, target: 3, complete: false, tiny: false })).toBe('2 of 3');
  });

  it('offers Not today only on my own open, scheduled goals', () => {
    expect(canSetAside({ lane: 'me', complete: false, item: item('a') })).toBe(true);
    expect(canSetAside({ lane: 'us', complete: false, item: item('a') })).toBe(false);
    expect(canSetAside({ lane: 'me', complete: true, item: item('a') })).toBe(false);
    expect(canSetAside({ lane: 'me', complete: false, item: item('a', { kind: 'anytime' }) })).toBe(false);
  });

  it('brings the current part of day into view, or the next one with rows', () => {
    const { groups } = build({ rows: [row(item('m', { kind: 'daily', part: 'morning' })), row(item('e', { kind: 'daily', part: 'evening' }))] });
    expect(focusGroup(groups, 'morning')).toBe('morning');
    expect(focusGroup(groups, 'afternoon')).toBe('evening');
    expect(focusGroup(build({}).groups, 'evening')).toBeNull();
  });
});
