import { beforeAll, describe, expect, it } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import type { ContentIndex, EncounterDef, LooseEndDef } from '@/kits/rpg-engine';
import type { ReceiptRow } from '@/kits/rpg-save';
import { count, countable, halfIn, needsPartner, progress, slotView, tallyOf } from './evidence';
import type { JobGoal } from './model';
import { T0, evidence, job, yarn } from './testkit';

const slot = { since: T0 };
let index: ContentIndex;
let fight: EncounterDef;
beforeAll(async () => {
  index = await loadIndex(['ch0', 'ch1']);
  fight = (index.all('encounter') as EncounterDef[]).find((e) => !e.snarl && e.foes.length >= 2)!;
});

/** What one entry adds, for its own author, for the partner, and when done together. */
const three = (goal: JobGoal, kind: string, data = {}): number[] =>
  (['m-a', 'm-b', 'both'] as const).map((by) => count(slot, goal, evidence([yarn(kind, by, data)], { index }), 'm-a'));

describe('progress, goal by goal', () => {
  it('settle counts Loose Ends, all of them or one family', () => {
    const family = index.get<LooseEndDef>('looseEnd', fight.foes[0]!)!.family;
    const kin = fight.foes.filter((id) => index.get<LooseEndDef>('looseEnd', id)!.family === family).length;
    const n = fight.foes.length;
    expect(three({ k: 'settle' }, 'run.untangle', { defId: fight.id, result: 'settled' })).toEqual([n, 0, n]);
    expect(three({ k: 'settle', family }, 'run.knotty', { defId: fight.id })).toEqual([kin, 0, kin]);
    expect(three({ k: 'settle', family: 'nobody' }, 'run.untangle', { defId: fight.id })).toEqual([0, 0, 0]);
  });
  it('a fight nobody can look up is one Loose End of no family', () => {
    expect(three({ k: 'settle' }, 'run.untangle', { defId: 'ch9-enc-x' })).toEqual([1, 0, 1]);
    expect(three({ k: 'settle', family: 'odd' }, 'run.untangle', { defId: 'ch9-enc-x' })).toEqual([0, 0, 0]);
  });
  it('node, kettle and splice', () => {
    expect(three({ k: 'node', kind: 'scene' }, 'run.scene')).toEqual([1, 0, 1]);
    expect(three({ k: 'node', kind: 'scene' }, 'run.camp')).toEqual([0, 0, 0]);
    expect(three({ k: 'kettle' }, 'run.camp')).toEqual([1, 0, 1]);
    expect(three({ k: 'splice' }, 'run.untangle', { splice: 'x-y' })).toEqual([1, 0, 1]);
    expect(three({ k: 'splice' }, 'run.untangle')).toEqual([0, 0, 0]);
  });
  it('check asks for a band, or for a better one', () => {
    const at = (band: string, goal: JobGoal): number => three(goal, 'run.scene', { band })[0]!;
    expect(['setback', 'mixed', 'clean', 'flourish'].map((b) => at(b, { k: 'check' }))).toEqual([1, 1, 1, 1]);
    expect(['setback', 'mixed', 'clean', 'flourish'].map((b) => at(b, { k: 'check', band: 'clean' }))).toEqual([0, 0, 1, 1]);
    expect(three({ k: 'check' }, 'run.scene')).toEqual([0, 0, 0]);
    expect(three({ k: 'check' }, 'run.tieup', { band: 'mixed' })).toEqual([1, 0, 1]);
  });
  it('cash and untie read the tally of a fight', () => {
    expect(tallyOf(yarn('run.untangle', 'm-a', { tally: 'c12u3' }))).toEqual({ cashes: 12, unties: 3 });
    expect(three({ k: 'cash' }, 'run.untangle', { tally: 'c3u2' })).toEqual([3, 0, 3]);
    expect(three({ k: 'untie' }, 'run.snarl', { tally: 'c3u2' })).toEqual([2, 0, 2]);
    expect(three({ k: 'untie' }, 'run.untangle', { tally: 'nonsense' })).toEqual([0, 0, 0]);
  });
  it('gift, waymark and errand', () => {
    expect(three({ k: 'gift' }, 'gift.given')).toEqual([1, 0, 1]);
    expect(three({ k: 'waymark' }, 'waymark.left')).toEqual([1, 0, 1]);
    expect(three({ k: 'errand' }, 'errand.back')).toEqual([1, 0, 1]);
  });
  it('craft and upgrade come from receipts', () => {
    const row = (kind: ReceiptRow['kind'], by: string, made?: 'item' | 'other', at = T0): ReceiptRow => ({ key: `${kind}${by}${made}${at}`, kind, at, by, ...(made ? { made } : {}) });
    const ev = evidence([], { receipts: [row('exchange', 'm-a', 'item'), row('exchange', 'm-a', 'other'), row('pledge', 'm-a', 'item'), row('upgrade', 'm-a'), row('upgrade', 'm-b'), row('upgrade', 'm-a', undefined, T0 - 1)] });
    expect(count(slot, { k: 'craft' }, ev, 'm-a')).toBe(2);
    expect(count(slot, { k: 'upgrade' }, ev, 'm-a')).toBe(1);
  });
  it('counters count from where they stood, for either partner', () => {
    const ev = evidence([], { counters: { 'rpg.fish': 9, 'rpg.insync': 3 } });
    expect(count({ since: T0, base: 7 }, { k: 'fish' }, ev, 'm-b')).toBe(2);
    expect(count({ since: T0, base: 4 }, { k: 'insync' }, ev, 'm-a')).toBe(0);
    expect(count({ since: T0, base: 0 }, { k: 'cook' }, ev, 'm-a')).toBe(0);
    expect(count({ since: T0 }, { k: 'counter', counter: 'rpg.insync' }, ev, 'm-a')).toBe(3);
  });
  it('starts with the day and leaves out what came to nothing', () => {
    const goal: JobGoal = { k: 'node', kind: 'untangle' };
    const ev = evidence([
      yarn('run.untangle', 'm-a', {}, T0), yarn('run.untangle', 'm-a', {}, T0 - 1), yarn('run.regroup', 'm-a'),
      yarn('run.untangle', 'm-a', { result: 'regroup' }), yarn('run.untangle', 'm-a', { result: 'withdrew' }),
    ]);
    expect(count(slot, goal, ev, 'm-a')).toBe(1);
  });
  it('never says more than was asked', () => {
    const j = job('x', { k: 'kettle' }, { n: 2 });
    const ev = evidence([1, 2, 3].map(() => yarn('run.camp', 'm-a')));
    expect(progress(slot, j, ev, 'm-a')).toBe(2);
  });
});

describe('halves', () => {
  const j = job('p', { k: 'kettle' }, { pair: true });
  it('one from each, or one together', () => {
    const mine = evidence([yarn('run.camp', 'm-a')]);
    expect([halfIn(slot, j, mine, 'm-a'), halfIn(slot, j, mine, 'm-b')]).toEqual([true, false]);
    const both = evidence([yarn('run.camp', 'both')]);
    expect([halfIn(slot, j, both, 'm-a'), halfIn(slot, j, both, 'm-b')]).toEqual([true, true]);
  });
  it('a shared counter fills both at once', () => {
    const sync = job('s', { k: 'insync' }, { pair: true });
    const ev = evidence([], { counters: { 'rpg.insync': 3 } });
    expect([halfIn({ since: T0, base: 2 }, sync, ev, 'm-a'), halfIn({ since: T0, base: 2 }, sync, ev, 'm-b')]).toEqual([true, true]);
  });
});

describe('what can be counted', () => {
  const nothing = (): boolean => false;
  const all = (): boolean => true;
  it('needs the module that plays it', () => {
    expect(countable(job('x', { k: 'kettle' }), nothing)).toBe(false);
    expect(countable(job('x', { k: 'kettle' }), all)).toBe(true);
    expect(countable(job('x', { k: 'fish' }), (id) => id !== 'rpg-fishing')).toBe(false);
    expect(countable(job('x', { k: 'settle' }), nothing)).toBe(true);
  });
  it('leaves out caches and traders, which the Yarn does not mention', () => {
    expect(countable(job('x', { k: 'node', kind: 'cache' }), all)).toBe(false);
    expect(countable(job('x', { k: 'node', kind: 'trader' }), all)).toBe(false);
  });
  it('knows what takes two', () => {
    expect([{ k: 'gift' }, { k: 'waymark' }, { k: 'cash', partners: true }, { k: 'cash' }, { k: 'errand' }].map((goal) => needsPartner({ goal: goal as JobGoal }))).toEqual([true, true, true, false, false]);
  });
  it('pays a form whose job has gone, but not one that is only out of range', () => {
    const o = { complete: true, has: all, ev: evidence([]), who: 'm-a' };
    expect(slotView(slot, undefined, o)).toMatchObject({ ready: true, withdrawn: true });
    expect(slotView(slot, undefined, { ...o, complete: false })).toMatchObject({ ready: false, unread: true });
    expect(slotView(slot, job('x', { k: 'unknown' }), o)).toMatchObject({ ready: true, withdrawn: true });
    expect(slotView(slot, job('x', { k: 'splice' }, { gone: true }), o)).toMatchObject({ ready: true, withdrawn: true });
    expect(slotView(slot, job('x', { k: 'splice' }), o)).toMatchObject({ ready: false, have: 0, n: 1 });
  });
});
