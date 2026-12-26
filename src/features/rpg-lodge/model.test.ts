import { describe, expect, it } from 'vitest';
import type { StationDef } from '@/kits/rpg-engine';
import type { PlaqueDoc, TimerDoc } from '@/kits/rpg-save';
import {
  DAY_MS, HOUR_MS, backAt, bonusRollsAt, clampPart, costRows, docketFor, errandId, errandRows, limitsOf, lodgersOf, marigoldIndex, nextBackAt,
  notches, openPick, partTotal, pctOf, poolFor, resolveBunk, seated, slotsAt, splitPart, stationOrder, stationView, unreadDockets, warmthOf, waveBonus,
} from './model';
import type { PickList } from './model';

const COST = { shells: 60, mats: { 'weathered-plank': 3, 'spare-line': 8 } };

describe('a pile', () => {
  it('counts each row, Shells first and the materials in their order', () => {
    const rows = costRows(COST, { 'shells': 20, 'spare-line': 11 });
    expect(rows).toEqual([
      { id: 'shells', need: 60, have: 20, left: 40 }, { id: 'spare-line', need: 8, have: 8, left: 0 }, { id: 'weathered-plank', need: 3, have: 0, left: 3 },
    ]);
    // 20 + 80 of 60 + 80 + 60
    expect(pctOf(rows)).toBe(50);
  });
  it('leaves out what costs nothing and keeps what it does not know', () => {
    expect(costRows({ shells: 0, mats: { 'moon-dust': 2, 'ember-salt': 1 } }, {}).map((r) => r.id)).toEqual(['ember-salt', 'moon-dust']);
    expect(costRows(undefined, {})).toEqual([]);
    expect(pctOf([])).toBe(100);
  });
  it('allows no more than what is left and what I have', () => {
    const rows = costRows(COST, { shells: 50 });
    const limits = limitsOf(rows, { 'shells': 500, 'spare-line': 3 });
    expect(limits).toEqual({ 'shells': 10, 'spare-line': 3, 'weathered-plank': 0 });
    expect(clampPart({ 'shells': 60, 'spare-line': 2, 'weathered-plank': 1, 'tumbled-glass': 4 }, limits)).toEqual({ 'shells': 10, 'spare-line': 2 });
    expect(partTotal(clampPart({ 'weathered-plank': 2 }, limits))).toBe(0);
    expect(splitPart({ 'shells': 10, 'spare-line': 2 })).toEqual({ shells: 10, mats: { 'spare-line': 2 } });
    expect(splitPart({ 'spare-line': 2 })).toEqual({ mats: { 'spare-line': 2 } });
  });
});

const def = (id: string): StationDef => ({ id, name: id, desc: '', gives: ['1', '2', '3', '4', '5'], levels: [COST, COST, COST, COST] });
const gives = (d: StationDef, level: number): string => d.gives[level - 1] ?? '';

describe('a station', () => {
  it('shows this level and the next', () => {
    const v = stationView(def('hearth'), { level: 2, progress: { shells: 60 } }, gives);
    expect(v).toMatchObject({ level: 2, gives: '2', next: { level: 3, gives: '3', pct: 30, stuck: false } });
    expect(stationView(def('hearth'), undefined, gives).level).toBe(1);
  });
  it('is stuck when everything is in, and has no next at the top', () => {
    const full = { 'shells': 60, 'spare-line': 8, 'weathered-plank': 5 };
    expect(stationView(def('hearth'), { level: 1, progress: full }, gives).next).toMatchObject({ pct: 100, stuck: true });
    expect(stationView(def('hearth'), { level: 5, progress: full }, gives).next).toBeUndefined();
  });
  it('comes first when it is nearest to done', () => {
    const views = ['hearth', 'galley', 'workbench'].map((id) => stationView(def(id), { level: 1, progress: id === 'hearth' ? { shells: 30 } : {} }, gives));
    expect(stationOrder(views).map((v) => v.id)).toEqual(['hearth', 'workbench', 'galley']);
    expect(stationOrder(views.slice(1)).map((v) => v.id)).toEqual(['workbench', 'galley']);
  });
});

describe('the beam', () => {
  const plaque = (id: string, towardLevel: number, by: string, at: number, more: Partial<PlaqueDoc> = {}): PlaqueDoc =>
    ({ v: 1, id, stationId: 'workbench', towardLevel, by, at, mats: { 'spare-line': 2 }, ...more });
  it('has one notch per finished level, newest first', () => {
    const all = [plaque('1', 2, 'a', 10), plaque('2', 2, 'b', 20, { shells: 5 }), plaque('3', 3, 'a', 30), plaque('4', 4, 'a', 40), plaque('5', 2, 'a', 25, { stationId: 'hearth' })];
    expect(notches(all, { workbench: 3, hearth: 2 })).toEqual([
      { stationId: 'workbench', level: 3, at: 30, by: ['a'], items: { 'spare-line': 2 } },
      { stationId: 'hearth', level: 2, at: 25, by: ['a'], items: { 'spare-line': 2 } },
      { stationId: 'workbench', level: 2, at: 20, by: ['a', 'b'], items: { 'spare-line': 4, 'shells': 5 } },
    ]);
  });
  it('remembers a level made of leftovers', () => {
    expect(notches([plaque('1', 2, 'a', 10)], { workbench: 3 })[0]).toEqual({ stationId: 'workbench', level: 3, at: 10, by: [], items: {} });
    expect(notches([], {})).toEqual([]);
  });
});

const T0 = 20_000 * DAY_MS;
const timer = (id: string, ownerId: string, more: Partial<TimerDoc> = {}, slot: 1 | 2 = 1): TimerDoc => ({
  v: 1, id, ownerId, kind: 'errand', startedAt: T0, durationMs: 2 * HOUR_MS, seedKey: id, status: 'running', payload: { errandId: 'e', slot }, ...more,
});

describe('errands', () => {
  it('names a slot of a day the same way every time', () => {
    const me = '0123456789abcdef0123456789abcdef0123';
    const first = errandId(me, 1, T0 + 5, []);
    expect(first).toBe(errandId(me, 1, T0 + DAY_MS - 1, []));
    expect(first).toHaveLength(7 + 36 + 1 + 1 + 1 + 5 + 1 + 1);
    const second = errandId(me, 1, T0 + 9, [{ id: first }]);
    expect(second.endsWith('-1')).toBe(true);
    expect(errandId(me, 2, T0, [{ id: first }]).endsWith('-0')).toBe(true);
    expect(errandId(me, 1, T0 + DAY_MS, [{ id: first }]).endsWith('-0')).toBe(true);
    expect(errandId(me, 1, T0, Array.from({ length: 10 }, (_, i) => ({ id: `errand-${me}-1-20000-${i}` }))).length).toBeLessThanOrEqual(58);
  });
  it('shows every state at the door, mine first', () => {
    const rows = errandRows({
      heroes: ['b', 'a'], meId: 'a', bunkroom: 4, at: T0 + HOUR_MS,
      timers: [timer('1', 'a'), timer('2', 'b', { durationMs: 5 }), timer('3', 'b', { sendOff: { by: 'a', at: 1 } }, 2), timer('4', 'a', { status: 'claimed' }, 2)],
    });
    expect(rows.map((r) => [r.ownerId, r.slot, r.s, r.mine])).toEqual([['a', 1, 'out', true], ['a', 2, 'free', true], ['b', 1, 'back', false], ['b', 2, 'out', false]]);
    expect(rows[0]).toMatchObject({ backAt: T0 + 2 * HOUR_MS, waved: false });
    expect(rows[3]).toMatchObject({ waved: true });
  });
  it('has one slot below Bunkroom 4, and still shows a second one that is out', () => {
    const at = { heroes: ['a'], meId: 'a', bunkroom: 3, at: T0 };
    expect(errandRows({ ...at, timers: [] })).toHaveLength(1);
    expect(errandRows({ ...at, timers: [timer('1', 'a', {}, 2)] }).map((r) => r.s)).toEqual(['free', 'out']);
    expect(errandRows({ ...at, heroes: [], timers: [timer('1', 'a')] })).toEqual([]);
    expect([1, 3, 4, 5].map(slotsAt)).toEqual([1, 1, 2, 2]);
    expect([4, 5].map(bonusRollsAt)).toEqual([0, 1]);
    expect([3, 5, 8, 10].map(waveBonus)).toEqual([1, 1, 1, 2]);
  });
  it('pins what I have not read, newest first', () => {
    const ts = [timer('old', 'a', { durationMs: 1 }), timer('new', 'b', { durationMs: 9, status: 'claimed' }), timer('read', 'a', { durationMs: 2 }), timer('out', 'b')];
    expect(unreadDockets(ts, { read: 1 }, T0 + 10).map((t) => t.id)).toEqual(['new', 'old']);
    expect(nextBackAt(ts, T0 + 10)).toBe(backAt(ts[3]!));
    expect(nextBackAt([], T0)).toBeUndefined();
  });
  it('writes the same docket on both phones', () => {
    const lines = { docket: ['a', 'b', 'c', 'd', 'e'], sendOffLines: ['x', 'y', 'z'] };
    const none = { note: 'wet', sendOff: 'wave' };
    const one = docketFor('t1', true, lines, 'seed', none);
    expect(docketFor('t1', true, lines, 'seed', none)).toEqual(one);
    expect(one.number).toBeGreaterThanOrEqual(1000);
    expect(one.number).toBeLessThan(10_000);
    expect(docketFor('t1', false, lines, 'seed', none)).toEqual({ number: one.number, note: one.note });
    const pairs = new Set(Array.from({ length: 60 }, (_, i) => docketFor(`t${i}`, true, lines, 'seed', none)).map((d) => `${d.note}${d.sendOff}`));
    expect(pairs.size).toBeGreaterThan(10); // the two are picked on their own
    expect(docketFor('t1', true, { docket: [], sendOffLines: [] }, 'seed', none)).toMatchObject({ note: 'wet', sendOff: 'wave' });
    expect(docketFor('t1', true, undefined, 'seed', none)).toMatchObject({ note: 'wet', sendOff: 'wave' });
  });
});

const ORDER = ['ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5'];
const list = (chapterId: string, ...ids: string[]): PickList => ({ chapterId, options: ids.map((id, i) => ({ index: i + 1, id, name: id, blurb: '', art: id })) });
const LISTS = [list('ch0', 'hook', 'paint', 'sock'), list('ch1', 'vine', 'bowl', 'hook'), list('ch3', 'post')];

describe('lodgers', () => {
  it('settle a split the same way on both phones, and both ways over time', () => {
    expect(resolveBunk(2, 2, 's', 'ch0')).toBe(2);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => resolveBunk(1, 3, `seed${i}`, 'ch0')));
    expect([...seen].sort()).toEqual([1, 3]);
    expect(resolveBunk(1, 3, 's', 'ch0')).toBe(resolveBunk(1, 3, 's', 'ch0'));
  });
  it('are asked for one chapter at a time, earliest first', () => {
    const tied = ['ch0', 'ch1', 'ch2', 'ch3'];
    expect(openPick(LISTS, {}, tied, ORDER)?.chapterId).toBe('ch0');
    expect(openPick(LISTS, {}, [], ORDER)).toBeNull();
    const next = openPick(LISTS, { ch0: { bunk: 1 } }, tied, ORDER);
    expect(next?.chapterId).toBe('ch1');
    expect(next?.options.map((o) => [o.id, o.index])).toEqual([['vine', 1], ['bowl', 2]]); // the hook lives here already
    expect(openPick(LISTS, { ch0: { bunk: 1 }, ch1: { bunk: 2 } }, tied, ORDER)?.options).toHaveLength(1);
    expect(openPick(LISTS, { ch0: { bunk: 1 }, ch1: { bunk: 2 }, ch3: { bunk: 1 } }, tied, ORDER)).toBeNull();
  });
  it('may depend on what happened', () => {
    const picky: PickList = { chapterId: 'ch0', options: [
      { index: 1, id: 'a', name: 'a', blurb: '', art: 'a', if: [{ flag: 'met', op: 'set' }] },
      { index: 2, id: 'b', name: 'b', blurb: '', art: 'b', if: [{ flag: 'met', op: 'unset' }] },
      { index: 3, id: 'c', name: 'c', blurb: '', art: 'c', if: [{ flag: 'tea', op: 'gte', n: 2 }, { flag: 'tea', op: 'lt', n: 4 }] },
      { index: 4, id: 'd', name: 'd', blurb: '', art: 'd', if: [{ flag: 'tea', op: 'eq', n: 3, chapterId: 'ch1' }] },
    ] };
    const ids = (flags: Record<string, Record<string, number>>): string[] => openPick([picky], flags, ['ch0'], ORDER)?.options.map((o) => o.id) ?? [];
    expect(ids({ ch0: { met: 1, tea: 3 } })).toEqual(['a', 'c']);
    expect(ids({ ch1: { tea: 3 } })).toEqual(['b', 'd']);
  });
  it('warm up as more harbors are tied, and never cool down', () => {
    expect(warmthOf('ch0', ['ch0'], ORDER)).toBe(0);
    expect(warmthOf('ch0', ['ch0', 'ch1'], ORDER)).toBe(1);
    expect(warmthOf('ch0', ['ch0', 'ch1', 'ch2', 'ch3'], ORDER)).toBe(2);
    expect(warmthOf('ch3', ['ch0', 'ch1', 'ch2', 'ch3'], ORDER)).toBe(0);
  });
  it('live here newest first; an unknown index is nobody', () => {
    const here = lodgersOf(LISTS, { ch0: { bunk: 3 }, ch1: { bunk: 1 }, ch3: { bunk: 9 } }, ['ch0', 'ch1', 'ch3'], ORDER);
    expect(here.map((l) => [l.id, l.warmth])).toEqual([['vine', 1], ['sock', 2]]);
  });
  it('sit four at a time, the newest always', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ chapterId: `ch${6 - i}`, index: 1, id: `l${i}`, name: '', blurb: '', art: '', warmth: 0 as const }));
    const today = seated(many, 'seed', 100);
    expect(today).toHaveLength(4);
    expect(today[0]).toBe(many[0]);
    expect(seated(many, 'seed', 100)).toEqual(today);
    expect(new Set(Array.from({ length: 30 }, (_, d) => seated(many, 'seed', d).slice(1).map((l) => l.id).join()))).not.toHaveLength(1);
    expect(seated([], 'seed', 1)).toEqual([]);
  });
});

describe('Marigold', () => {
  it('talks about the most interesting thing', () => {
    const none = { bunk: false, built: false, docket: false, both: false };
    expect(poolFor(none)).toBe('any');
    expect(poolFor({ ...none, both: true })).toBe('both');
    expect(poolFor({ ...none, both: true, docket: true })).toBe('docket');
    expect(poolFor({ ...none, built: true, docket: true })).toBe('built');
    expect(poolFor({ bunk: true, built: true, docket: true, both: true })).toBe('bunk');
  });
  it('keeps to one line a day for each of us', () => {
    expect(marigoldIndex('s', 5, 'a', 24)).toBe(marigoldIndex('s', 5, 'a', 24));
    const differs = Array.from({ length: 40 }, (_, d) => marigoldIndex('s', d, 'a', 24) !== marigoldIndex('s', d, 'b', 24)).filter(Boolean);
    expect(differs.length).toBeGreaterThan(30);
  });
});
