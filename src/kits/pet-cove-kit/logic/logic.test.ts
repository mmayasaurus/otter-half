import { describe, expect, it } from 'vitest';
import { COVE } from '../constants';
import { RIPPLE_TEMPLATES } from '../content/ripples';
import type { CareEntry, CareItem, CareKind, NightDoc, PearlDoc, Schedule } from '../types';
import { addDays, addMonths, daysOfWeek, diffDays, isLocalDay, monthsBetween, partOfDay, prevWeek, timeOfDayAt, weekOf, weekStart, weekdayOf } from './dates';
import { beadSummary, beadsFor, isDue, pauseNote, pausedDays, restDaySet, rhythm, rhythmLabel, targetOf } from './due';
import { patchTo } from './parse';
import { pearlStep, pearlWithdraw } from './pearlMath';
import { poolFill, poolState, poolTiers } from './poolMath';
import { inEveningWindow, lastHolder, nightKeyIn, raftHold, raftState } from './raftMath';
import { generateRipples } from './ripplesGen';
import { CARE_KINDS, categoryOf, itemIsPrivate, itemIsShown, narrower, shareFor } from './share';
import { bankWarmth, clampWarmth, computeWarmth, loftFor } from './warmthMath';
import { deriveWhereabouts, inCoveNow, roundedTime, whereaboutsLine } from './whereLogic';

const DAY = '2026-03-10'; // a Tuesday
let n = 0;
const entry = (day: string, over: Partial<CareEntry> = {}): CareEntry => ({
  id: `e${++n}`, by: 'a', kind: 'goal', source: 'pet-goals', refId: 'i1', at: n, day, warmth: 5, share: 'me', ...over,
});
const item = (schedule: Schedule, over: Partial<CareItem> = {}): CareItem => ({
  id: 'i1', owner: 'a', mode: 'mine', module: 'pet-goals', title: 'Stretch', icon: '🐚', kind: 'goal', schedule, share: 'me',
  createdAt: Date.UTC(2026, 0, 1, 12), ...over,
});
const run = (from: string, days: number): CareEntry[] => Array.from({ length: days }, (_, i) => entry(addDays(from, i)));

describe('dates', () => {
  it('does week arithmetic across year ends', () => {
    expect(weekOf('2026-01-01')).toBe('2026-W01');
    expect(weekOf('2027-01-01')).toBe('2026-W53');
    expect(weekStart('2026-W53')).toBe('2026-12-28');
    expect(prevWeek('2027-W01')).toBe('2026-W53');
    expect(daysOfWeek('2026-W11')).toEqual(['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14', '2026-03-15']);
    expect(weekdayOf(DAY)).toBe(2);
    for (let i = 0; i < 800; i++) {
      const d = addDays('2025-12-20', i);
      const start = weekStart(weekOf(d));
      expect(weekdayOf(start)).toBe(1);
      expect(diffDays(start, d)).toBeGreaterThanOrEqual(0);
      expect(diffDays(start, d)).toBeLessThan(7);
    }
  });
  it('handles months and validity', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthsBetween('2025-11-30', '2026-02-01')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(isLocalDay('2026-02-29')).toBe(false);
    expect(isLocalDay('2028-02-29')).toBe(true);
  });
  it('names parts of the day', () => {
    expect([4, 5, 11, 12, 16, 17].map(partOfDay)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening']);
    expect([4, 5, 8, 17, 20].map(timeOfDayAt)).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
  });
});

describe('Warmth', () => {
  it('follows every row of the table', () => {
    const w = (minutes: number | undefined, gentle = false, sameKindBefore = 0): number => computeWarmth({ minutes, gentle, sameKindBefore });
    expect(w(undefined)).toBe(5);
    expect(w(undefined, true)).toBe(7);
    expect(w(1)).toBe(5);
    expect(w(1.9)).toBe(5);
    expect(w(2)).toBe(6);
    expect(w(12)).toBe(15);
    expect(w(600)).toBe(15);
    expect(w(600, true)).toBe(17);
    expect(w(12, false, 2)).toBe(15);
    expect(w(12, true, 3)).toBe(1);
    expect(w(Number.NaN)).toBe(5);
    expect(w(-4)).toBe(5);
  });
  it('banks up to 90 and drops nothing', () => {
    expect(bankWarmth(0, 15)).toEqual({ add: 15, overflow: 0 });
    expect(bankWarmth(85, 15)).toEqual({ add: 5, overflow: 10 });
    expect(bankWarmth(90, 5)).toEqual({ add: 0, overflow: 5 });
    expect(bankWarmth(120, 5)).toEqual({ add: 0, overflow: 5 });
    expect(bankWarmth(Number.NaN, 5)).toEqual({ add: 5, overflow: 0 });
    expect([clampWarmth(120), clampWarmth(-3), clampWarmth('x')]).toEqual([90, 0, 0]);
    expect(loftFor(0)).toBeLessThan(loftFor(30));
    expect(loftFor(59)).toBeLessThan(loftFor(60));
  });
});

describe('isDue', () => {
  const due = (s: Schedule, entries: CareEntry[] = [], day = DAY, over: Partial<CareItem> = {}): boolean => isDue(item(s, over), day, entries);
  it('daily and times a day', () => {
    expect(due({ kind: 'daily' })).toBe(true);
    expect(due({ kind: 'daily' }, [entry(DAY)])).toBe(false);
    expect(due({ kind: 'daily', perDay: 2 }, [entry(DAY)])).toBe(true);
    expect(due({ kind: 'daily', perDay: 2 }, [entry(DAY), entry(DAY)])).toBe(false);
    expect(due({ kind: 'daily' }, [entry(DAY, { refId: 'other' })])).toBe(true);
  });
  it('weekdays', () => {
    expect(due({ kind: 'weekdays', weekdays: [2] })).toBe(true);
    expect(due({ kind: 'weekdays', weekdays: [0, 1] })).toBe(false);
  });
  it('times per week counts other done days of the Monday–Sunday week', () => {
    const s: Schedule = { kind: 'times-per-week', times: 2 };
    expect(due(s, [entry('2026-03-08'), entry('2026-03-07')])).toBe(true);
    expect(due(s, [entry('2026-03-09'), entry('2026-03-09')])).toBe(true);
    expect(due(s, [entry('2026-03-09'), entry('2026-03-11')])).toBe(false);
  });
  it('every n days', () => {
    const s: Schedule = { kind: 'every-n-days', n: 3 };
    expect(due(s)).toBe(true);
    expect(due(s, [entry('2026-03-08')])).toBe(false);
    expect(due(s, [entry('2026-03-07')])).toBe(true);
  });
  it('once stays available after its date and stays done', () => {
    expect(due({ kind: 'once', date: '2026-03-11' })).toBe(false);
    expect(due({ kind: 'once', date: '2026-02-01' })).toBe(true);
    expect(due({ kind: 'once' }, [entry('2026-01-05')])).toBe(false);
    expect(due({ kind: 'once' }, [], DAY, { doneOn: '2026-01-05' })).toBe(false);
  });
  it('respects anytime, archive, pause and creation day', () => {
    expect(due({ kind: 'anytime' })).toBe(false);
    expect(due({ kind: 'daily' }, [], DAY, { archivedAt: 5 })).toBe(false);
    expect(due({ kind: 'daily' }, [], DAY, { pausedUntil: '2026-03-11' })).toBe(false);
    expect(due({ kind: 'daily' }, [], DAY, { pausedUntil: DAY })).toBe(true);
    expect(due({ kind: 'daily' }, [], '2025-12-30')).toBe(false);
  });
  it('uses my own size on shared items and earlier ids', () => {
    const shared = item({ kind: 'daily' }, { owner: 'raft', mode: 'parallel', per: { a: { perDay: 3 }, b: { pausedUntil: '2026-04-01' } } });
    expect(targetOf(shared, 'a')).toBe(3);
    expect(targetOf(shared, 'b')).toBe(1);
    expect(isDue(shared, DAY, [entry(DAY)], { viewer: 'a' })).toBe(true);
    expect(isDue(shared, DAY, [], { viewer: 'b' })).toBe(false);
    expect(isDue(item({ kind: 'daily' }, { id: 'new', prevIds: ['i1'] }), DAY, [entry(DAY)])).toBe(false);
  });
});

describe('rhythm', () => {
  const at = (s: Schedule, entries: CareEntry[], start: string, day: string, rest?: Set<string>): number =>
    rhythm(entries, item(s), day, rest, { createdDay: start });
  it('matches the reference values', () => {
    expect(at({ kind: 'daily' }, run('2026-03-01', 14), '2026-03-01', '2026-03-14')).toBe(0.526);
    expect(at({ kind: 'daily' }, run('2026-03-01', 30), '2026-03-01', '2026-03-30')).toBe(0.798);
  });
  it('barely moves for one undone day', () => {
    const all = run('2026-03-01', 14);
    for (let skip = 0; skip < 13; skip++) {
      const s = at({ kind: 'daily' }, all.filter((_, i) => i !== skip), '2026-03-01', '2026-03-14');
      expect(0.526 - s).toBeGreaterThan(0);
      expect(0.526 - s).toBeLessThan(0.06);
    }
  });
  it('never counts today against, and freezes rest and pause', () => {
    const ten = run('2026-03-01', 10);
    const base = at({ kind: 'daily' }, ten, '2026-03-01', '2026-03-10');
    expect(at({ kind: 'daily' }, ten, '2026-03-01', '2026-03-11')).toBe(base);
    expect(at({ kind: 'daily' }, ten, '2026-03-01', '2026-03-12')).toBeLessThan(base);
    expect(at({ kind: 'daily' }, ten, '2026-03-01', '2026-03-14', new Set(['2026-03-11', '2026-03-12', '2026-03-13']))).toBe(base);
  });
  it('costs nothing to pause', () => {
    const thirty = run('2026-03-01', 30);
    const score = (day: string, over: Partial<CareItem> = {}, ctx = {}): number =>
      rhythm(thirty, item({ kind: 'daily' }, over), day, undefined, { createdDay: '2026-03-01', ...ctx });
    const before = score('2026-03-30');
    expect(before).toBe(0.798);
    // "Not today" on the last of thirty done days, seen that day and the next.
    for (const from of [{ pausedFrom: '2026-03-30' }, {}]) {
      expect(score('2026-03-30', { pausedUntil: '2026-03-31', ...from })).toBe(before);
      expect(score('2026-03-31', { pausedUntil: '2026-03-31', ...from })).toBe(before);
    }
    // A pause of nine days does not count against, and neither does an earlier one the item remembers.
    const long = { pausedFrom: '2026-03-31', pausedUntil: '2026-04-09' };
    expect(score('2026-04-09', long)).toBe(before);
    const over = item({ kind: 'daily' }, { pauses: [{ from: '2026-03-31', until: '2026-04-09' }] });
    expect(score('2026-04-09', over)).toBeLessThan(before);
    expect(score('2026-04-09', over, { paused: pausedDays(over, undefined, '2026-03-01', '2026-04-09') })).toBe(before);
    // Something done on a quiet day still counts.
    expect(rhythm([...thirty, entry('2026-04-02')], item({ kind: 'daily' }, long), '2026-04-05', undefined, { createdDay: '2026-03-01' })).toBeGreaterThan(before);
  });
  it('notes when a pause begins and keeps the ones that are over', () => {
    const one = pauseNote({}, '2026-03-11', DAY);
    expect(one).toEqual({ pausedFrom: DAY, pauses: undefined });
    const running = { pausedUntil: '2026-03-20', pausedFrom: '2026-03-08' };
    expect(pauseNote(running, '2026-04-01', DAY)).toEqual({ pausedFrom: '2026-03-08', pauses: undefined });
    expect(pauseNote(running, undefined, DAY)).toEqual({ pausedFrom: undefined, pauses: [{ from: '2026-03-08', until: DAY }] });
    // "Not today", three days running, is one pause.
    expect(pauseNote({ pausedUntil: DAY, pausedFrom: '2026-03-09', pauses: [{ from: '2026-03-08', until: '2026-03-09' }] }, '2026-03-11', DAY))
      .toEqual({ pausedFrom: DAY, pauses: [{ from: '2026-03-08', until: DAY }] });
    // Put off and taken back on the same day: nothing happened.
    expect(pauseNote({ pausedUntil: '2026-03-11', pausedFrom: DAY }, undefined, DAY)).toEqual({ pausedFrom: undefined, pauses: undefined });
    // Saving an item whose pause is over changes nothing.
    const done = { pausedUntil: '2026-03-05', pausedFrom: '2026-03-01' };
    expect(pauseNote(done, '2026-03-05', DAY)).toEqual({ pausedFrom: '2026-03-01', pauses: undefined });
    const many = Array.from({ length: 10 }, (_, i) => ({ from: `2026-02-${String(1 + 2 * i).padStart(2, '0')}`, until: `2026-02-${String(2 + 2 * i).padStart(2, '0')}` }));
    expect(pauseNote({ ...done, pauses: many }, undefined, DAY).pauses).toEqual([...many.slice(1), { from: '2026-03-01', until: '2026-03-05' }]);
  });
  it('judges weekly goals only when their week is over', () => {
    const s: Schedule = { kind: 'times-per-week', times: 3 };
    const one = [entry('2026-03-02')];
    const score = at(s, one, '2026-03-02', '2026-03-08');
    expect(score).toBe(0.052);
    expect(at(s, one, '2026-03-02', '2026-03-09')).toBeLessThan(score);
    expect(at(s, [entry('2026-03-02'), entry('2026-03-03'), entry('2026-03-04')], '2026-03-02', '2026-03-09')).toBe(0.148);
  });
  it('handles the other schedules', () => {
    const week: Schedule = { kind: 'weekdays', weekdays: [1] };
    expect(at(week, [entry('2026-03-02')], '2026-03-02', '2026-03-08')).toBe(0.052);
    expect(at(week, [entry('2026-03-02')], '2026-03-02', '2026-03-10')).toBe(0.049);
    const every: Schedule = { kind: 'every-n-days', n: 3 };
    expect(at(every, [entry('2026-03-01')], '2026-03-01', '2026-03-04')).toBe(0.052);
    expect(at(every, [entry('2026-03-01')], '2026-03-01', '2026-03-05')).toBe(0.049);
    expect(at({ kind: 'once' }, [entry('2026-03-01')], '2026-03-01', DAY)).toBe(1);
    expect(at({ kind: 'once' }, [], '2026-03-01', DAY)).toBe(0);
    expect(at({ kind: 'anytime' }, [entry('2026-03-01')], '2026-03-01', '2026-03-03')).toBe(0.051);
  });
  it('labels without a counter', () => {
    expect([0, 0.2, 0.5, 0.8].map(rhythmLabel)).toEqual(['just starting', 'finding its feet', 'steady', 'second nature']);
  });
});

describe('beads', () => {
  it('knows done, tiny, rest and open, and nothing else', () => {
    const beads = beadsFor(item({ kind: 'daily' }), [entry('2026-03-07', { tiny: true }), entry('2026-03-08', { tiny: true }), entry('2026-03-08')], DAY, 5, new Set(['2026-03-09', '2026-03-08']));
    expect(beads.map((b) => b.state)).toEqual(['open', 'tiny', 'done', 'rest', 'open']);
    expect(beads[4].day).toBe(DAY);
    expect(beadSummary(beads)).toBe('2 of the last 5 days, 1 resting');
  });
  it('rests on the days of a pause and nowhere before it', () => {
    const paused = item({ kind: 'daily' }, { pausedFrom: '2026-03-09', pausedUntil: '2026-03-12' });
    expect(beadsFor(paused, [entry('2026-03-07')], DAY, 5).map((b) => b.state)).toEqual(['open', 'done', 'open', 'rest', 'rest']);
  });
  it('collects Low Tide days', () => {
    const set = restDaySet({ lowTide: { on: true, since: '2026-03-09' }, rests: [{ from: '2026-02-26', to: '2026-03-01' }] }, '2026-03-01', DAY);
    expect([...set].sort()).toEqual(['2026-03-01', '2026-03-09', DAY]);
  });
});

describe('the Pearl half', () => {
  const start = (): PearlDoc => pearlStep(undefined, 'a', DAY, 1).next;
  it('sets, matches, and pays one pair', () => {
    const one = pearlStep(undefined, 'a', DAY, 1);
    expect(one.outcome).toBe('set');
    expect(one.next.waiting).toEqual({ by: 'a', day: DAY, at: 1 });
    const two = pearlStep(one.next, 'b', DAY, 2);
    expect(two).toMatchObject({ outcome: 'completed', sameDay: true, pairKey: `${DAY}_a`, next: { waiting: null, made: 1, lastMadeDay: DAY } });
    expect(pearlStep(start(), 'b', '2026-03-12', 2)).toMatchObject({ outcome: 'completed', sameDay: false });
  });
  it('is safe to retry', () => {
    const doc = start();
    expect(pearlStep(doc, 'a', DAY, 9)).toMatchObject({ outcome: 'already', next: doc });
    expect(pearlStep(doc, 'a', '2026-03-09', 9).outcome).toBe('already');
  });
  it('turns further halves of mine into spares', () => {
    const next = pearlStep(start(), 'a', '2026-03-11', 3);
    expect(next.outcome).toBe('spare');
    expect(next.next.waiting?.day).toBe(DAY);
  });
  it('makes at most one Pearl per day key, also across time zones', () => {
    let doc = pearlStep(start(), 'b', DAY, 2).next;
    doc = pearlStep(doc, 'a', '2026-03-11', 3).next; // a is already in tomorrow
    const again = pearlStep({ ...doc, lastMadeDay: '2026-03-11' }, 'b', '2026-03-11', 4);
    expect(again.outcome).toBe('spare');
    expect(again.next.made).toBe(1);
  });
  it('withdraws only my own waiting half of that day', () => {
    const back = pearlWithdraw(start(), 'a', DAY);
    expect(back.waiting).toBeNull();
    expect(pearlStep(back, 'a', DAY, 5).outcome).toBe('set');
    expect(pearlWithdraw(start(), 'b', DAY).waiting).not.toBeNull();
    expect(pearlWithdraw(start(), 'a', '2026-03-09').waiting).not.toBeNull();
  });
});

describe('Raft Up', () => {
  const H = 3_600_000;
  const local = (day: number, hour: number): number => new Date(2026, 2, day, hour).getTime();
  it('names a night for its evening, 05:00 to 05:00', () => {
    expect(nightKeyIn(local(10, 22))).toBe('2026-03-10');
    expect(nightKeyIn(local(11, 4) + 59 * 60_000)).toBe('2026-03-10');
    expect(nightKeyIn(local(11, 5))).toBe('2026-03-11');
    expect(nightKeyIn(Date.UTC(2026, 2, 11, 3), 'America/New_York')).toBe('2026-03-10');
  });
  it('opens in the evening', () => {
    expect([19, 20, 23, 2, 5].map((h) => inEveningWindow(local(10, h), 20))).toEqual([false, true, true, true, false]);
  });
  it('goes open, solo, anchored, rafted', () => {
    const night = DAY;
    const next = '2026-03-11';
    const solo = raftHold(undefined, night, 'a', 10, false);
    expect(raftState(undefined, ['a', 'b'], night)).toBe('open');
    expect(raftState(solo, ['a', 'b'], night)).toBe('kelp-solo');
    expect(raftState(solo, ['a'], night)).toBe('kelp-solo');
    expect(raftState(solo, ['a', 'b'], next)).toBe('anchored');
    const both: NightDoc = raftHold(solo, night, 'b', 5 * H, true);
    expect(raftState(both, ['a', 'b'], night)).toBe('rafted');
    expect(raftState(both, ['a', 'b'], next)).toBe('rafted');
    expect(lastHolder(both)).toBe('b');
  });
  it('keeps the first of two holds by one member', () => {
    const twice = raftHold(raftHold(undefined, DAY, 'a', 10, false), DAY, 'a', 20, true);
    expect(twice.holds.a).toEqual({ at: 10 });
  });
});

describe('the Tide Pool', () => {
  it('caps drops, floors the carry and never lowers what was reached', () => {
    const p = poolState({ marks: [{ by: 'a', n: 9 }, { by: 'b', n: 2 }], carried: 6, restDays: 0, paid: 0 });
    expect(p).toEqual({ drops: 5, level: 11, tiers: [10, 25, 45], reached: 1, carryOut: 2 });
    expect(poolState({ marks: [], carried: 0, restDays: 0, paid: 2 }).reached).toBe(2);
  });
  it('lowers the marks for rest', () => {
    expect(poolTiers(7)).toEqual([6, 15, 27]);
    expect(poolTiers(3)).toEqual([8, 21, 37]);
    expect(poolTiers(99)).toEqual([6, 15, 27]);
  });
  it('fills the glass without giving a number away', () => {
    expect(poolFill(0, [10, 25, 45])).toBe(0);
    expect(poolFill(10, [10, 25, 45])).toBeCloseTo(COVE.poolMarkAt[0]);
    expect(poolFill(6, [6, 15, 27])).toBeCloseTo(COVE.poolMarkAt[0]);
    expect(poolFill(99, [10, 25, 45])).toBe(1);
    for (let l = 1; l < 45; l++) expect(poolFill(l, [10, 25, 45])).toBeGreaterThan(poolFill(l - 1, [10, 25, 45]));
  });
});

describe('ripples', () => {
  it('gives both phones the same one per lane and never repeats yesterday', () => {
    const all = (): boolean => true;
    expect(RIPPLE_TEMPLATES.filter((t) => t.lane === 'me')).toHaveLength(12);
    expect(RIPPLE_TEMPLATES.filter((t) => t.lane === 'you')).toHaveLength(10);
    expect(RIPPLE_TEMPLATES.filter((t) => t.lane === 'us')).toHaveLength(8);
    let last: string[] = [];
    for (let i = 0; i < 200; i++) {
      const day = addDays(DAY, i);
      const got = generateRipples(day, 'raft-1', all);
      expect(got.map((r) => r.lane)).toEqual(['me', 'you', 'us']);
      expect(generateRipples(day, 'raft-1', all)).toEqual(got);
      for (const r of got) expect(last).not.toContain(r.id);
      last = got.map((r) => r.id);
    }
  });
  it('skips what is not installed', () => {
    for (let i = 0; i < 40; i++) for (const r of generateRipples(addDays(DAY, i), 'x', () => false)) expect(r.module).toBeUndefined();
  });
});

describe('sharing', () => {
  it('puts every kind in a category', () => {
    const expected: Record<CareKind, string> = {
      goal: 'goals', kindness: 'goals', checkin: 'checkin', reflection: 'journal', gratitude: 'journal', reframe: 'journal',
      breath: 'calm', grounding: 'calm', release: 'calm', movement: 'calm', sound: 'calm', focus: 'calm',
      winddown: 'rituals', ritual: 'rituals', rest: 'rest',
    };
    for (const k of CARE_KINDS) expect(categoryOf(k)).toBe(expected[k]);
    expect(CARE_KINDS).toHaveLength(Object.keys(expected).length);
  });
  it('derives an item’s level from its mode', () => {
    expect(shareFor({ mode: 'mine', share: 'full' })).toBe('me');
    expect(shareFor({ mode: 'mine-flagged', share: 'sky' })).toBe('sky');
    expect(shareFor({ mode: 'mine-flagged', share: 'me' })).toBe('sky');
    expect(shareFor({ mode: 'parallel', share: 'me' })).toBe('full');
    expect((['mine', 'mine-flagged', 'parallel', 'either', 'side-by-side'] as const).filter((mode) => itemIsPrivate({ mode }))).toEqual(['mine', 'mine-flagged']);
    expect(itemIsShown({ mode: 'mine-flagged', share: 'full' })).toBe(true);
    expect(itemIsShown({ mode: 'mine-flagged', share: 'sky' })).toBe(false);
  });
  it('lets a caller ask for less than the item gives, never for more', () => {
    expect(narrower('full', 'me')).toBe('me');
    expect(narrower('full', undefined)).toBe('full');
    expect(narrower('me', 'full')).toBe('me');
  });
});

describe('whereabouts', () => {
  const at = 1000;
  it('takes the first that applies', () => {
    const voyage = { state: 'voyage' as const, until: 2000, label: 'the reef' };
    const all = { where: voyage, asleepUntil: 2000, sheltering: true, resting: true };
    expect(deriveWhereabouts(all, at).state).toBe('voyage');
    expect(deriveWhereabouts({ ...all, where: { ...voyage, until: 999 } }, at).state).toBe('asleep');
    expect(deriveWhereabouts({ sheltering: true, resting: true, asleepUntil: 999 }, at).state).toBe('sheltering');
    expect(deriveWhereabouts({ sheltering: false, resting: true }, at).state).toBe('resting');
    expect(deriveWhereabouts({ sheltering: false, resting: false }, at)).toEqual({ state: 'home' });
  });
  it('words it with a rounded time', () => {
    const six = Date.UTC(2026, 2, 10, 18, 10);
    expect(roundedTime(six, 'UTC')).toBe('six');
    expect(roundedTime(six + 10 * 60_000, 'UTC')).toBe('half past six');
    expect(roundedTime(six + 40 * 60_000, 'UTC')).toBe('seven');
    const line = whereaboutsLine({ state: 'voyage', until: six, label: 'the Tall Green' }, 'Miso', 's', 'UTC');
    expect(line).toContain('Miso');
    expect(line).not.toMatch(/[{}]/);
  });
});

describe('being in the Cove', () => {
  const at = (where: string | null, state = {}) => ({ online: true, at: where, state });
  it('is known from a Cove screen, whatever the phone calls it', () => {
    for (const p of [at('cove'), at('/f/pet-calm'), at(null, { cove: true })]) expect(inCoveNow(p, false)).toBe(true);
    for (const p of [at('/f/us-chat'), at('/'), at(null), { online: false, at: 'cove' }]) expect(inCoveNow(p, false)).toBe(false);
  });
  it('is never said of someone who would rather not be seen', () => {
    expect(inCoveNow(at('unseen', { cove: true }), false)).toBe(false);
    expect(inCoveNow(at('cove', { cove: true }), true)).toBe(false);
  });
});

describe('patchTo', () => {
  it('replaces nested objects without leftovers', () => {
    expect(patchTo({ title: 'x', schedule: { kind: 'weekdays', weekdays: [1] }, tiny: 't' }, { title: 'x', schedule: { kind: 'daily' }, tiny: undefined, anchor: undefined }))
      .toEqual({ title: 'x', schedule: { kind: 'daily', weekdays: null }, tiny: null });
  });
});
