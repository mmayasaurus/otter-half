import { describe, expect, it } from 'vitest';
import { testContent } from '@/kits/rpg-save/testing';
import { addSupplies, fillable, packCounts, putBack, spentBuffs, total, unpack, takeOne, refusalOf } from './supplies';
import { suppliesIn } from './adapt';

describe('pockets', () => {
  it('packs no more than I own', () => {
    expect(packCounts(['p', 'p', 'q'], { p: 1, q: 5 })).toEqual({ p: 1, q: 1 });
    expect(packCounts(['p', null, 'p'], { p: 5 })).toEqual({ p: 2 });
    expect(fillable(['p', 'p', null], { p: 1 })).toEqual(['p', null, null]);
  });
  it('holds nine of a kind aboard', () => expect(addSupplies({ p: 8 }, { p: 3, q: 1 })).toEqual({ p: 9, q: 1 }));
});

describe('using one', () => {
  const e = { supplies: { p: 1 }, buffs: [] as string[], openRunId: null };
  it('takes one from the bag and turns the help on, and back again', () => {
    const on = takeOne(e, 'p', 'patched')!;
    expect(on).toEqual({ supplies: {}, buffs: ['patched'] });
    expect(putBack({ ...e, ...on }, 'p', 'patched')).toEqual({ supplies: { p: 1 }, buffs: [] });
  });
  it.each([
    ['none-left', { supplies: {} }], ['run-open', { openRunId: 'r' }], ['already-on', { buffs: ['patched'] }],
    ['full-hands', { buffs: ['1', '2', '3', '4', '5', '6', '7', '8'] }],
  ] as const)('says no: %s', (why, over) => {
    expect(refusalOf({ ...e, ...over, buffs: [...((over as { buffs?: readonly string[] }).buffs ?? [])] }, 'p', 'patched')).toBe(why);
  });
  it('leaves an open run alone when putting back', () => {
    expect(putBack({ supplies: {}, buffs: ['patched'], openRunId: 'r' }, 'p', 'patched')).toBeNull();
  });
});

describe('spentBuffs', () => {
  const defs: Record<string, { charges?: number; scope?: string }> = {
    patched: { charges: 1, scope: 'untangling' }, story: { charges: 1, scope: 'check' }, meal: { scope: 'untangling' }, scouted: {},
  };
  const all = [...Object.keys(defs), 'from-the-future'];
  const go = (kind: Parameters<typeof spentBuffs>[1]['kind'], result = 'settled', rolled = false) => spentBuffs(all, { kind, result, rolled }, (id) => defs[id]);
  it.each(['untangle', 'knotty', 'snarl'] as const)('%s spends help for untanglings', (kind) => expect(go(kind)).toEqual(['patched']));
  it('a scene spends help for checks only when one was rolled', () => {
    expect(go('scene', 'done')).toEqual([]);
    expect(go('scene', 'done', true)).toEqual(['story']);
    expect(go('tieup', 'done', true)).toEqual(['story']);
  });
  it('other stops, a regroup and a withdrawal spend nothing', () => {
    for (const kind of ['camp', 'trader', 'cache'] as const) expect(go(kind, 'done', true)).toEqual([]);
    expect(go('untangle', 'regroup')).toEqual([]);
    expect(go('untangle', 'withdrew')).toEqual([]);
  });
});

describe('unpack', () => {
  const sum = (r: Record<string, Record<string, number>>, id: string) => Object.values(r).reduce((n, c) => n + (c[id] ?? 0), 0);
  const packed = { a: { counts: { p: 2 }, state: 'aboard' as const }, b: { counts: { p: 1, q: 1 }, state: 'aboard' as const } };
  it('gives each what each packed, and shares what was found', () => {
    expect(unpack(packed, { p: 3, q: 1 }, ['a', 'b'])).toEqual({ a: { p: 2 }, b: { p: 1, q: 1 } });
    expect(unpack(packed, { p: 1 }, ['a', 'b'])).toEqual({ a: { p: 1 }, b: {} });
    expect(unpack({}, { p: 1, q: 1 }, ['a', 'b'])).toEqual({ a: { p: 1 }, b: { q: 1 } });
  });
  it('conserves every supply', () => {
    for (let p = 0; p < 9; p++) {
      for (let q = 0; q < 5; q++) {
        const r = unpack(packed, { p, q }, ['a', 'b']);
        expect([sum(r, 'p'), sum(r, 'q')]).toEqual([p, q]);
      }
    }
  });
  it('sends everything home with a Tender alone', () => {
    expect(unpack(packed, { p: 5 }, ['a'])).toEqual({ a: { p: 5 } });
    expect(unpack(packed, { p: 5 }, [])).toEqual({});
  });
});

it('finds the supplies in the content', () => {
  for (const m of suppliesIn(testContent())) expect(testContent().has('condition', m.buffId!)).toBe(true);
});
