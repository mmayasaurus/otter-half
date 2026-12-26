import { describe, expect, it } from 'vitest';
import { ACTIONS, applyCamp, byStance, changeSide, COMBO_IDS, comboIdOf, LIMIT, previewAction, settleCamp, tinkerSupply } from './camp';
import { COMBOS } from './content/combos';
import type { ActionId, CampResult, Gain, Stance, Supplies } from './types';

const all = (): boolean => true;
const empty: Supplies = { supplies: {}, paws: 1, grit: 0, tether: 0, buffs: [] };
const campOf = (id: string): CampResult => {
  const [a, b] = id.split('+') as [ActionId, ActionId];
  return { a: { action: a, by: 'self' }, b: { action: b, by: 'self' }, comboId: id };
};

describe('settling', () => {
  it('names all 25 ordered pairs by one of 15 ids, whoever sat where', () => {
    const seen = new Set<string>();
    for (const a of ACTIONS) for (const b of ACTIONS) {
      const camp = settleCamp({ a, b }, { a: 'bold', b: 'careful' });
      expect(camp).toEqual({ a: { action: a, by: 'self' }, b: { action: b, by: 'self' }, comboId: comboIdOf(b, a) });
      seen.add(camp.comboId);
    }
    expect([...seen].sort()).toEqual([...COMBO_IDS].sort());
    expect(Object.keys(COMBOS).sort()).toEqual([...COMBO_IDS].sort());
    expect(COMBO_IDS).toHaveLength(15);
  });

  it('a stance goes around the other pick, whichever it is', () => {
    const usual: Record<Stance, [ActionId, ActionId]> = { bold: ['scout', 'tale'], steady: ['cook', 'tinker'], careful: ['mend', 'cook'] };
    for (const stance of Object.keys(usual) as Stance[]) for (const mine of ACTIONS) {
      const want = mine === usual[stance][0] ? usual[stance][1] : usual[stance][0];
      expect(settleCamp({ a: mine }, { a: 'steady', b: stance }).b).toEqual({ action: want, by: 'stance' });
      expect(settleCamp({ b: mine }, { a: stance, b: 'steady' }).a).toEqual({ action: want, by: 'stance' });
    }
    expect(byStance('steady')).toBe('cook');
  });

  it('two usual jobs never meet when nobody chose', () => {
    for (const a of ['bold', 'steady', 'careful'] as const) for (const b of ['bold', 'steady', 'careful'] as const) {
      const camp = settleCamp({}, { a, b });
      expect(camp.a.by + camp.b.by).toBe('stancestance');
      expect(camp.a.action).not.toBe(camp.b.action);
    }
  });

  it('a stance side changes once, a chosen side never', () => {
    const camp = settleCamp({ a: 'tale' }, { a: 'steady', b: 'steady' });
    expect(changeSide(camp, 'a', 'mend')).toBeNull();
    const next = changeSide(camp, 'b', 'tale')!;
    expect(next).toEqual({ a: { action: 'tale', by: 'self' }, b: { action: 'tale', by: 'self' }, comboId: 'tale+tale' });
    expect(changeSide(next, 'b', 'cook')).toBeNull();
  });
});

describe('what a camp gives', () => {
  const paws: Gain = { k: 'paws', n: 3 };
  const TABLE: Record<string, Gain[]> = {
    'cook+cook': [{ k: 'buff', id: 'warm-supper' }, { k: 'tether', n: 1 }],
    'cook+mend': [{ k: 'buff', id: 'warm-supper' }, { k: 'buff', id: 'patched' }],
    'cook+scout': [{ k: 'buff', id: 'warm-supper' }, { k: 'buff', id: 'scouted' }, { k: 'grit', n: 1 }],
    'cook+tinker': [{ k: 'buff', id: 'warm-supper' }, { k: 'supply', id: 'sturdy-patch', n: 1 }],
    'cook+tale': [{ k: 'buff', id: 'warm-supper' }, { k: 'tether', n: 2 }],
    'mend+mend': [{ k: 'buff', id: 'patched' }, { k: 'grit', n: 1 }],
    'mend+scout': [{ k: 'buff', id: 'patched' }, { k: 'buff', id: 'scouted' }],
    'mend+tinker': [{ k: 'buff', id: 'patched' }, { k: 'supply', id: 'sturdy-patch', n: 2 }],
    'mend+tale': [{ k: 'buff', id: 'patched' }, { k: 'tether', n: 1 }],
    'scout+scout': [{ k: 'buff', id: 'scouted' }, { k: 'buff', id: 'straight-story' }],
    'scout+tinker': [{ k: 'buff', id: 'scouted' }, { k: 'supply', id: 'sturdy-patch', n: 1 }, { k: 'buff', id: 'straight-story' }],
    'scout+tale': [{ k: 'buff', id: 'scouted' }, { k: 'tether', n: 1 }],
    'tinker+tinker': [{ k: 'supply', id: 'sturdy-patch', n: 2 }],
    'tinker+tale': [{ k: 'supply', id: 'sturdy-patch', n: 1 }, { k: 'tether', n: 1 }],
    'tale+tale': [{ k: 'tether', n: 2 }],
  };

  it('is exactly the table when there is room', () => {
    for (const id of COMBO_IDS) expect(applyCamp(empty, campOf(id), all).gains, id).toEqual([...TABLE[id]!, paws]);
  });

  /** What the gains add up to on top of `from`, for comparing with the stored numbers. */
  function added(from: Supplies, gains: Gain[]): Supplies {
    const to = { ...from, supplies: { ...from.supplies }, buffs: [...from.buffs] };
    for (const g of gains) {
      if (g.k === 'tether') to.tether += g.n;
      if (g.k === 'grit') to.grit += g.n;
      if (g.k === 'supply') to.supplies[g.id] = (to.supplies[g.id] ?? 0) + g.n;
      if (g.k === 'buff') to.buffs.push(g.id);
      if (g.k === 'paws') to.paws = g.n;
    }
    return to;
  }
  const EIGHT = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8'];
  const HELD = ['warm-supper', 'patched', 'scouted', 'straight-story'];
  const limits: [string, Supplies][] = [
    ['tether full', { ...empty, tether: 5 }], ['tether one short', { ...empty, tether: 4 }], ['tether and grit full', { ...empty, tether: 5, grit: 3 }],
    ['grit full', { ...empty, grit: 3 }], ['every buff held', { ...empty, buffs: HELD }], ['eight buffs', { ...empty, buffs: EIGHT }],
    ['patches full', { ...empty, supplies: { 'sturdy-patch': 9 } }], ['another supply full', { ...empty, supplies: { 'true-word': 9 } }],
    ['everything full', { supplies: { 'sturdy-patch': 9 }, paws: 3, grit: 3, tether: 5, buffs: HELD }],
  ];
  it('at every limit the chips say what was stored, and nothing passes a limit', () => {
    for (const [name, from] of limits) for (const id of COMBO_IDS) {
      const { patch, gains } = applyCamp(from, campOf(id), all);
      expect(patch, `${name}, ${id}`).toEqual(added(from, gains));
      expect(patch!.tether).toBeLessThanOrEqual(LIMIT.tether);
      expect(patch!.grit).toBeLessThanOrEqual(LIMIT.grit);
      expect(patch!.buffs!.length).toBeLessThanOrEqual(LIMIT.buffs);
      expect(new Set(patch!.buffs).size).toBe(patch!.buffs!.length);
      for (const n of Object.values(patch!.supplies!)) expect(n).toBeLessThanOrEqual(LIMIT.supply);
    }
  });

  it('a gain moves down the chain: Tether, Grit, a Sturdy Patch, nothing', () => {
    const tale = (from: Partial<Supplies>): Gain => previewAction({ ...empty, ...from }, 'tale', all);
    expect(tale({})).toEqual({ k: 'tether', n: 1 });
    expect(tale({ tether: 5 })).toEqual({ k: 'grit', n: 1 });
    expect(tale({ tether: 5, grit: 3 })).toEqual({ k: 'supply', id: 'sturdy-patch', n: 1 });
    expect(tale({ tether: 5, grit: 3, supplies: { 'sturdy-patch': 9 } })).toEqual({ k: 'full' });
    expect(previewAction({ ...empty, buffs: ['patched'] }, 'mend', all)).toEqual({ k: 'tether', n: 1 });
    expect(previewAction({ ...empty, buffs: EIGHT, tether: 5 }, 'mend', all)).toEqual({ k: 'grit', n: 1 });
    expect(previewAction({ ...empty, supplies: { a: 9 } }, 'tinker', all)).toEqual({ k: 'supply', id: 'sturdy-patch', n: 1 });
  });

  it('never writes a buff the content does not know', () => {
    const has = (...ids: string[]) => (id: string) => ids.includes(id);
    expect(previewAction(empty, 'cook', has('fair-weather'))).toEqual({ k: 'buff', id: 'fair-weather' });
    expect(previewAction(empty, 'scout', has('straight-story'))).toEqual({ k: 'buff', id: 'straight-story' });
    expect(applyCamp(empty, campOf('scout+scout'), has('straight-story')).gains).toEqual([{ k: 'buff', id: 'straight-story' }, { k: 'tether', n: 1 }, paws]);
    expect(applyCamp(empty, campOf('cook+mend'), () => false).patch!.buffs).toEqual([]);
  });

  it('improves what is running low, ties by id', () => {
    expect(tinkerSupply({ b: 2, a: 2, c: 3, z: 0 })).toBe('a');
    expect(tinkerSupply({ z: 0 })).toBe('sturdy-patch');
    expect(applyCamp({ ...empty, supplies: { 'now-stamp': 1, 'true-word': 4 } }, campOf('mend+tinker'), all).patch!.supplies).toEqual({ 'now-stamp': 3, 'true-word': 4 });
  });

  it('refills Paws whatever was chosen, and never takes a fourth one away', () => {
    expect(applyCamp(empty, null, all)).toEqual({ patch: { paws: 3 }, gains: [paws] });
    expect(applyCamp({ ...empty, paws: 4 }, campOf('tale+tale'), all).patch!.paws).toBe(4);
    expect(applyCamp({ ...empty, paws: 3 }, campOf('tale+tale'), all).gains).toEqual([{ k: 'tether', n: 2 }]);
  });

  it('off the path the company is the point', () => {
    expect(applyCamp(null, campOf('cook+tale'), all)).toEqual({ patch: null, gains: [{ k: 'company' }] });
  });
});
