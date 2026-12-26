// What the components decide before they draw: toast lines, the peek's one action, the scene, Today's rows.
import { describe, expect, it } from 'vitest';
import type { CareEntry, CareItem, CareResult, TodayRow } from '../types';
import { peekAction, poolWords, sceneFor, warmthWords } from './peek';
import { withRest } from './due';
import { launchWith, steadyOrder, todayRows } from './today';
import type { TodayInput } from './today';
import { toastText } from './toast';

const DAY = '2026-03-10';
const HOUR = 3_600_000;
const NOON = new Date(2026, 2, 10, 12).getTime();
const result = (over: Partial<CareResult> = {}, entry: Partial<CareEntry> = {}): CareResult => ({
  entry: { id: 'e', by: 'a', kind: 'goal', source: 'x', at: NOON, day: DAY, warmth: 5, share: 'me', ...entry },
  warmthGained: 5, warmthNow: 5, overflow: 0, shells: 2, pearls: 0, bondXp: 2, firstOfDay: false, pearlHalf: 'none',
  tidePool: { drops: 1, level: 1 }, ripplesDone: [], gentle: false, undoUntil: 0, ...over,
});

describe('toastText', () => {
  it('names the Warmth once', () => {
    const t = toastText(result(), 'Miso', undefined);
    expect(t.lines).toHaveLength(1);
    expect(t.lines[0]).toContain('+5 Warmth');
    expect(t.warmthChip).toBe(false);
    expect(t.moment).toBe('coin');
  });
  it('always says when Warmth ran over, even next to a Pearl', () => {
    const t = toastText(result({ overflow: 4, pearlHalf: 'completed', pearls: 1 }), 'Miso', undefined);
    expect(t.lines).toHaveLength(2);
    expect(t.lines[1]).toMatch(/Tide Pool/);
    expect(t).toMatchObject({ moment: 'pearl', warmthChip: true });
  });
  it('puts growing up first and keeps to three lines', () => {
    const t = toastText(result({ stageUp: 'raftmate', pearlHalf: 'set', overflow: 1, tidePool: { drops: 1, level: 10, tierReached: 1 } }), 'Miso', 'Raft-mate');
    expect(t.lines).toHaveLength(3);
    expect(t.lines[0]).toContain('Raft-mate');
  });
  it('knows a squeeze, and a second one', () => {
    expect(toastText(result({}, { refId: 'squeeze' }), 'Miso', undefined).lines[0]).toMatch(/plenty/);
    expect(toastText(result({ warmthGained: 0, shells: 0 }, { refId: 'squeeze' }), 'Miso', undefined)).toMatchObject({ moment: 'quiet', warmthChip: false });
  });
  it('leaves no placeholder behind', () => {
    for (let i = 0; i < 60; i++) {
      const r = result({ stageUp: 'raftmate', gentle: i % 2 === 0, warmthGained: i % 3 ? 5 : 1 }, { id: `e${i}`, tiny: i % 5 === 0 });
      for (const t of [toastText(r, 'Miso', 'Pup'), toastText({ ...r, stageUp: undefined }, 'Miso', undefined)]) expect(t.lines.join()).not.toMatch(/[{}]/);
    }
  });
});

const item = (id: string, over: Partial<CareItem> = {}): CareItem => ({
  id, owner: 'a', mode: 'mine', module: 'pet-goals', title: id, icon: '🐚', kind: 'goal', schedule: { kind: 'daily' }, share: 'me',
  createdAt: Date.UTC(2026, 0, 1), ...over,
});
const row = (over: Partial<TodayRow> = {}): TodayRow => ({ item: item('i'), done: 0, target: 1, lane: 'me', due: true, ...over });

describe('peekAction', () => {
  const base = { inWindow: false, held: false, rows: [] as TodayRow[], resting: false, squeezed: false };
  it('offers the first thing that applies', () => {
    const paw = row({ awaitingMyPaw: { entryId: 'x' } });
    expect(peekAction({ ...base, inWindow: true, rows: [paw] }).kind).toBe('raft-up');
    expect(peekAction({ ...base, inWindow: true, held: true, rows: [row(), paw] })).toEqual({ kind: 'paw', row: paw });
    expect(peekAction({ ...base, rows: [row({ due: false }), row()], resting: true }).kind).toBe('tick');
    expect(peekAction({ ...base, resting: true }).kind).toBe('squeeze');
    expect(peekAction({ ...base, resting: true, squeezed: true }).kind).toBe('open');
    expect(peekAction(base).kind).toBe('open');
  });
});

describe('sceneFor', () => {
  it('draws each otter where it is', () => {
    const s = sceneFor([
      { id: 'a', name: 'Miso', where: { state: 'resting' } },
      { id: 'b', name: 'Pip', where: { state: 'voyage', until: Date.UTC(2026, 2, 10, 18), label: 'the reef' } },
    ], false, 'UTC');
    expect(s).toMatchObject({ scene: 'float', poses: ['nap-blanket', 'float'], away: ['b'], label: 'Miso is napping under a blanket. Pip is out on a voyage, back around six.' });
  });
  it('shows a rafted night together, and works for one', () => {
    const asleep = { state: 'asleep' as const };
    expect(sceneFor([{ id: 'a', name: 'M', where: asleep }, { id: 'b', name: 'P', where: asleep }], true).scene).toBe('raft-up');
    expect(sceneFor([{ id: 'a', name: 'M', where: asleep }], true).scene).toBe('float');
  });
});

it('puts Warmth and the pool into words', () => {
  expect(new Set([0, 30, 60, 90].map(warmthWords)).size).toBe(4);
  expect(poolWords(0, [10, 25, 45])).toMatch(/still water/);
  expect(poolWords(17, [10, 25, 45])).toBe('Tide Pool: past the first mark, about halfway to the second.');
  expect(poolWords(45, [10, 25, 45])).toMatch(/brim/);
  for (let l = 0; l < 60; l++) expect(poolWords(l, [10, 25, 45])).not.toMatch(/\d|[{}]/);
});

describe('todayRows', () => {
  let n = 0;
  const entry = (refId: string, by = 'a', over: Partial<CareEntry> = {}): CareEntry => ({ id: `e${++n}`, by, kind: 'goal', source: 'x', refId, at: NOON - HOUR, day: DAY, warmth: 5, share: 'full', ...over });
  const run = (items: CareItem[], entries: CareEntry[] = [], over: Partial<TodayInput> = {}): TodayRow[] =>
    todayRows({ items, entries, me: 'a', day: DAY, at: NOON, part: 'afternoon', resting: false, ...over });
  const shared = (id: string, over: Partial<CareItem>): CareItem => item(id, { owner: 'raft', share: 'full', acceptedBy: ['a', 'b'], ...over });

  it('orders by part of the day, then any time, then done', () => {
    const rows = run([
      item('done'), item('shelf', { schedule: { kind: 'anytime' } }), item('any'), item('morning', { schedule: { kind: 'daily', part: 'morning' } }),
      item('evening', { schedule: { kind: 'daily', part: 'evening' } }), item('now', { schedule: { kind: 'daily', part: 'afternoon' } }),
      item('one-thing', { module: 'pet-rituals', schedule: { kind: 'once' } }),
    ], [entry('done')]);
    expect(rows.map((r) => r.item.id)).toEqual(['one-thing', 'now', 'evening', 'morning', 'any', 'shelf', 'done']);
  });
  it('shows only what is on my list', () => {
    expect(run([item('theirs', { owner: 'b' }), shared('invite', { mode: 'parallel', acceptedBy: ['b'] }), item('gone', { archivedAt: 1 })])).toEqual([]);
  });
  it('mentions a partner only when they did something', () => {
    const both = shared('p', { mode: 'parallel' });
    expect(run([both])[0]).not.toHaveProperty('partnerDone');
    expect(run([both], [entry('p', 'b')])[0]).toMatchObject({ partnerDone: true, due: true, done: 0 });
  });
  it("finishes an 'either' item for both", () => {
    expect(run([shared('e', { mode: 'either' })], [entry('e', 'b')])[0]).toMatchObject({ due: false, done: 1, doneBy: 'b' });
  });
  it('asks for my paw for a day', () => {
    const side = shared('s', { mode: 'side-by-side' });
    const mark = entry('s', 'b', { together: true });
    expect(run([side], [mark])[0]).toMatchObject({ due: true, awaitingMyPaw: { entryId: mark.id } });
    expect(run([side], [mark, entry('s', 'a', { confirms: mark.id })])[0]).toMatchObject({ due: false });
    expect(run([side], [{ ...mark, at: NOON - 25 * HOUR, day: '2026-03-09' }])[0]).not.toHaveProperty('awaitingMyPaw');
  });
  it('folds away while resting', () => {
    expect(run([item('x'), item('y')], [entry('y')], { resting: true }).map((r) => r.item.id)).toEqual(['y']);
  });
  it('tells an activity what it is for', () => {
    expect(launchWith('/f/pet-calm?tool=breath', 'i1', '/f/pet-cove')).toBe('/f/pet-calm?tool=breath&item=i1&from=%2Ff%2Fpet-cove');
    expect(launchWith('/f/pet-calm', 'i1', '/')).toBe('/f/pet-calm?item=i1&from=%2F');
  });
});

describe('steadyOrder', () => {
  it('leaves what is on screen where it is and slots new rows in', () => {
    expect(steadyOrder([], ['a', 'b'])).toEqual(['a', 'b']);
    expect(steadyOrder(['a', 'b', 'c'], ['b', 'c', 'a'])).toEqual(['a', 'b', 'c']);
    expect(steadyOrder(['a', 'b', 'c'], ['b', 'x', 'c', 'a'])).toEqual(['a', 'b', 'x', 'c']);
    expect(steadyOrder(['a', 'b'], ['n', 'b'])).toEqual(['n', 'b']);
  });
});

describe('withRest', () => {
  it('joins periods of one kind that touch, and keeps shown and hidden apart', () => {
    const old = [{ from: '2026-03-01', to: '2026-03-03' }, { from: '2026-03-06', to: '2026-03-06', visible: true }];
    expect(withRest(old, { from: '2026-03-04', to: '2026-03-08' })).toEqual([{ from: '2026-03-01', to: '2026-03-08' }, old[1]]);
    expect(withRest(old, { from: '2026-03-06', to: '2026-03-06', visible: true })).toEqual(old);
    expect(withRest(old, { from: '2026-03-05', to: '2026-03-05' })).toHaveLength(3);
  });
});
