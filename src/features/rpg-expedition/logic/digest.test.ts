import { describe, expect, it } from 'vitest';
import type { ExpeditionMap, ItemInstance, YarnEntry } from '@/kits/rpg-engine';
import type { ExpeditionDoc, GrantReceipt, RunDoc } from '@/kits/rpg-save';
import { digestOf } from './digest';
import type { DigestInput } from './digest';
import { diffKit } from './kitlog';

const ROWS = 9;
const map: ExpeditionMap = { genV: 1, start: ['n0'], finale: `n${ROWS - 1}`, nodes: Array.from({ length: ROWS }, (_, row) => (
  { id: `n${row}`, row, lane: 1 as const, kind: row === ROWS - 1 ? 'snarl' as const : 'untangle' as const, defId: `enc-of-some-length-${row}`, next: row === ROWS - 1 ? [] : [`n${row + 1}`] })) };
const path = map.nodes.map((n) => n.id);
const exp = { id: 'x', map, path, status: 'done' } as ExpeditionDoc;
const run = (row: number, result = 'settled', id = `r${row}`): RunDoc =>
  ({ id, status: 'done', openedAt: row, origin: { expeditionId: 'x', nodeId: `n${row}` }, outcome: { result, bundleKey: 'k' } }) as RunDoc;
const receipt = (xp: number, items: number): GrantReceipt => ({
  key: 'k', duplicate: false, xp, level: { from: 1, to: 1 }, unlocks: [], items: { a: Array.from({ length: items }, (_, i) => `a${i}`), b: ['b0'] },
  mats: { a: { 'spare-line': 2 }, b: { 'spare-line': 1 } }, flags: {}, codexNew: [], took: [], joint: false });
const yarn = (id: string, runId: string, data: YarnEntry['data'], kind = 'run.untangle'): YarnEntry => ({ id, at: 1, by: 'a', kind, chapterId: 'c', data: { runId, ...data } });
const base: DigestInput = {
  exp, trip: { claims: {}, follow: {} }, runs: path.map((_, i) => run(i)), receiptOf: () => receipt(10, 1),
  itemOf: () => ({ baseId: 'a-rather-long-item-base-id', rarity: 1 }), yarn: [], waymarks: [], seats: { a: 'a', b: 'b' },
};

describe('digestOf', () => {
  it('adds up the way, the XP and what each of us found', () => {
    const d = digestOf({ ...base, runs: [...base.runs, run(3, 'regroup', 'again')], trip: { claims: { 'sync.2': 1, 'split.4.b': 1 }, follow: { n8: 'tie' } } });
    expect(d.xp).toBe(100);
    expect(d.route).toHaveLength(9);
    expect(d.route[2]).toMatchObject({ sync: 1, kind: 'untangle' });
    expect(d.route[4]).toMatchObject({ split: 'b' });
    expect(d.mats).toEqual({ a: { 'spare-line': 20 }, b: { 'spare-line': 10 } });
    expect(d.finds.b).toHaveLength(10);
  });
  it('stays under 4 KB and 24 finds each', () => {
    const d = digestOf({ ...base, receiptOf: () => receipt(10, 20), trip: { claims: { 'sync.1': 1, 'sync.2': 1, 'sync.3': 1 }, follow: {} } });
    expect(d.finds.a).toHaveLength(24);
    expect(JSON.stringify(d).length).toBeLessThan(4096);
  });
  it('tells at most three moments, one of a kind, in order', () => {
    const list = [
      yarn('1', 'r1', { closest: 9, fray: 1 }), yarn('2', 'r2', { splice: 'Knot and Lantern' }), yarn('3', 'r3', { splice: 'Another' }),
      yarn('4', 'r4', { band: 'flourish' }, 'run.scene'), yarn('5', 'other-run', { band: 'setback' }),
    ];
    const d = digestOf({ ...base, yarn: list, trip: { claims: { 'sync.1': 1, 'sync.2': 1, 'sync.3': 1 }, follow: {} } });
    expect(d.highlights).toEqual([{ id: 'splice', v: { splice: 'Knot and Lantern' } }, { id: 'clean', v: {} }, { id: 'insync', v: { n: 3 } }]);
    expect(digestOf(base).highlights).toEqual([]);
    expect(digestOf({ ...base, yarn: [yarn('1', 'r1', { closest: 3 }, 'run.regroup')] }).highlights).toEqual([]);
  });
  it('still draws the way when the runs are long gone', () => {
    const d = digestOf({ ...base, runs: [], receiptOf: () => undefined });
    expect(d).toMatchObject({ xp: 0, finds: { a: [], b: [] }, highlights: [] });
    expect(d.route.map((s) => s.nodeId)).toEqual(path);
  });
});

describe('diffKit', () => {
  const item = (uid: string, over: Partial<ItemInstance> = {}): ItemInstance =>
    ({ v: 1, uid, baseId: 'b', ilvl: 1, rarity: 1, plus: 2, stat: { id: 'power', value: 3 }, ownerId: 'a', foundBy: 'a', foundAt: 1, ...over });
  const first = diffKit(undefined, [item('1'), item('2'), item('3', { ownerId: 'b' })], 'a', 10)!;
  it('only remembers the first time, and only mine', () => {
    expect(Object.keys(first.items)).toEqual(['1', '2']);
    expect(first.lately).toEqual([]);
    expect(JSON.stringify(first)).not.toContain('foundAt');
  });
  it('notices what was broken down, and not what was given away', () => {
    const next = diffKit(first, [item('2', { ownerId: 'b' })], 'a', 20)!;
    expect(next.lately).toMatchObject([{ uid: '1', at: 20, item: { plus: 2 } }]);
    expect(diffKit(next, [item('2', { ownerId: 'b' })], 'a', 30)).toBeNull();
  });
  it('has nothing to say when nothing changed', () => expect(diffKit(first, [item('2'), item('1')], 'a', 20)).toBeNull());
  it('leaves Storied things and Twins alone, and keeps five', () => {
    const rare = diffKit(undefined, [item('s', { rarity: 3 }), item('t', { twinOf: 'x' })], 'a', 1)!;
    expect(rare.items).toEqual({});
    const many = diffKit(undefined, Array.from({ length: 90 }, (_, i) => item(`m${i}`, { foundAt: i })), 'a', 1)!;
    expect(Object.keys(many.items)).toHaveLength(80);
    expect(many.items.m89).toBeDefined();
    expect(diffKit(many, [], 'a', 2)!.lately).toHaveLength(5);
  });
});
