import { describe, expect, it } from 'vitest';
import type { ExpeditionDoc, GrantReceipt, RunDoc } from '@/kits/rpg-save';
import { sinceLast } from './since';
import type { SinceInput } from './since';
import { andList, foeLine, isClose, nameOf } from './names';

const run = (nodeId: string, result = 'cleared'): RunDoc => ({ id: `r-${nodeId}-${result}`, status: 'done', openedAt: 1, origin: { expeditionId: 'x', nodeId }, outcome: { result, bundleKey: '' } }) as unknown as RunDoc;
const receipt = (took: string[], items: string[] = []): GrantReceipt => ({ took, items: { me: items } }) as unknown as GrantReceipt;
const base = (over: Partial<SinceInput> = {}): SinceInput => ({
  before: { stops: 1, done: false, marks: 0 }, exp: { id: 'x', status: 'active', path: ['a', 'b', 'c'] } as unknown as ExpeditionDoc, me: 'me', partnerName: 'Wren',
  runs: [run('a'), run('b', 'regroup'), run('b'), run('c')], receiptOf: () => receipt(['them'], ['i']), unread: 0, ...over,
});

describe('since your last look', () => {
  it('counts stops played without me, and what turned up for me', () => {
    expect(sinceLast(base())).toEqual([{ id: 'since.stops', v: { hero: 'Wren', n: 2 } }, { id: 'since.items', v: { n: 2 } }]);
  });
  it('says nothing on a first look, about stops I played, or when nothing moved', () => {
    expect(sinceLast(base({ before: undefined }))).toEqual([]);
    expect(sinceLast(base({ receiptOf: () => receipt(['me', 'them'], ['i']) }))).toEqual([]);
    expect(sinceLast(base({ before: { stops: 3, done: false, marks: 0 } }))).toEqual([]);
  });
  it('still knows that the marker moved when the runs are swept, and when the top was reached', () => {
    expect(sinceLast(base({ runs: [], receiptOf: () => undefined }))).toEqual([{ id: 'since.both', v: { n: 2 } }]);
    const done = { id: 'x', status: 'done', path: ['a', 'b', 'c'] } as unknown as ExpeditionDoc;
    expect(sinceLast(base({ exp: done }))[0]!.id).toBe('since.done');
  });
  it('counts new Waymarks only', () => {
    expect(sinceLast(base({ before: { stops: 3, done: false, marks: 1 }, unread: 3 }))).toEqual([{ id: 'since.marks', v: { n: 2 } }]);
  });
});

describe('names', () => {
  it('lists foes once each', () => {
    expect(foeLine([{ name: 'Kink' }, { name: 'Stray Thread' }, { name: 'Kink' }])).toBe('Kink ×2 and Stray Thread');
    expect(andList(['a', 'b', 'c'])).toBe('a, b and c');
    expect(andList([])).toBe('');
  });
  it('knows what is near', () => {
    const map = { nodes: [{ id: 'a', row: 0 }, { id: 'b', row: 1 }, { id: 'c', row: 2 }, { id: 'd', row: 3 }], finale: 'd', start: ['a'], genV: 1 } as unknown as ExpeditionDoc['map'];
    const near = (at: string | null) => map.nodes.filter((n) => isClose(n, { map, at, path: at ? [at] : [] })).map((n) => n.id);
    expect(near(null)).toEqual(['a', 'd']);
    expect(near('a')).toEqual(['a', 'b', 'd']);
  });
  it('falls back to the kind without a pack', () => {
    expect(nameOf(null, null, { kind: 'untangle', defId: 'x' })).toBe('Untangling');
    expect(nameOf(null, null, { kind: 'tieup' })).toBe('The tie-up');
  });
});
