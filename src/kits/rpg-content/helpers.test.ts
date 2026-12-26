import { describe, expect, it } from 'vitest';
import { buildIndex, validateOrders } from '@/kits/rpg-engine';
import type { CallingId } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { CORE_IDS, battleLineIds, behaviorRules, defaultLoadout, defaultOrders, knownSkillsAt, offerKnacks, pickBanter, spliceName, twinActive } from './index';
import { PAIRS } from './testing/gates';
import { gateHero } from './testing/policy';

const c = buildIndex(core, [fixture]);
const CALLINGS = CORE_IDS.callings as readonly CallingId[];
const TIERS = [1, 2, 3] as const;

describe('offerKnacks', () => {
  it('offers three different knacks of the tier to all 21 pairs', () => {
    expect(PAIRS).toHaveLength(21);
    for (const [a, b] of PAIRS) for (const tier of TIERS) for (const seed of ['s1', 's2', 's3']) {
      const ids = offerKnacks(c, a, b, tier, seed);
      expect(new Set(ids).size).toBe(3);
      const tags = ids.map((id) => core.knacks.find((k) => k.id === id)!);
      expect(tags.every((k) => k.tier === tier)).toBe(true);
      expect(tags[0]!.tag).toBe(a);
      expect(tags[1]!.tag).toBe(a === b ? 'open' : b);
      expect(tags[2]!.tag).toBe('open');
      expect(offerKnacks(c, b, a, tier, seed)).toEqual(ids);
    }
  });
  it('depends on the campaign', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, i) => offerKnacks(c, 'rigger', 'rigger', 1, `c${i}`).join()));
    expect(seen.size).toBeGreaterThan(6);
  });
});

describe('pure helpers', () => {
  it('give the same answer a thousand times over', () => {
    const calls = [
      () => offerKnacks(c, 'breakwater', 'rigger', 2, 'seed'), () => pickBanter(c, core.banter[0]!.id, ['bold', 'wry'], ['fussy', 'steady'], 'seed', 'k'),
      () => spliceName(c, 'weatherhand', 'kelpwright'), () => defaultLoadout(c, 'lightkeeper', 20, 'lk-storyteller'), () => defaultOrders(c, 'whipcord', 12),
    ];
    for (const call of calls) {
      const first = JSON.stringify(call());
      for (let i = 0; i < 1000; i++) if (JSON.stringify(call()) !== first) throw new Error('a helper changed its mind');
    }
  });
  it('hand out copies, never the data itself', () => {
    const o = defaultOrders(c, 'rigger', 1);
    o.rules.length = 0;
    expect(defaultOrders(c, 'rigger', 1).rules.length).toBeGreaterThan(0);
    behaviorRules('fuse').rule = '';
    expect(behaviorRules('fuse').rule).not.toBe('');
  });
});

describe('skills', () => {
  it.each([[1, 3], [2, 3], [3, 4], [5, 5], [7, 6], [9, 7], [10, 7], [11, 8], [20, 8], [30, 8]])('knows the base skills of level %i: %i', (level, n) => {
    for (const calling of CALLINGS) expect(knownSkillsAt(c, calling, level)).toHaveLength(n);
  });
  it.each([[9, 7], [10, 8], [11, 9], [19, 9], [20, 10]])('adds the Path at level %i: %i', (level, n) => {
    for (const calling of CALLINGS) for (const path of c.calling(calling).pathIds) {
      const ids = knownSkillsAt(c, calling, level, path);
      expect(ids).toHaveLength(n);
      const other = c.calling(calling).pathIds.find((p) => p !== path);
      expect(ids.some((id) => c.skill(id).path === other)).toBe(false);
    }
  });
  it('fills a loadout with up to four known skills', () => {
    for (const calling of CALLINGS) for (const level of [1, 2, 3, 9, 10, 11, 20]) for (const path of [undefined, c.calling(calling).pathIds[1]]) {
      const known = knownSkillsAt(c, calling, level, path);
      const four = defaultLoadout(c, calling, level, path);
      expect(four).toHaveLength(Math.min(4, known.length));
      expect(new Set(four).size).toBe(four.length);
      expect(four.every((id) => known.includes(id))).toBe(true);
      expect(four.some((id) => c.skill(id).effects.some((e) => e.op === 'mark')), `${calling} ${level}`).toBe(true);
    }
  });
});

describe('defaultOrders', () => {
  it('uses the latest set the hero has reached, and the engine accepts it', () => {
    for (const calling of CALLINGS) for (let level = 1; level <= 30; level++) {
      const orders = defaultOrders(c, calling, level);
      const from = c.calling(calling).defaultOrders.filter((s) => s.from <= level).at(-1)!;
      expect(orders).toEqual(from.orders);
      expect(validateOrders(orders, gateHero(c, level, calling, 'a'), 3, c), `${calling} ${level}`).toEqual([]);
    }
  });
});

describe('spliceName and twinActive', () => {
  it('reads opener first', () => {
    expect(spliceName(c, 'weatherhand', 'kelpwright')).toBe('Fairwind Tonic');
    expect(spliceName(c, 'kelpwright', 'weatherhand')).toBe('Steeped Drizzle');
  });
  it('needs one half on each hero, either way round', () => {
    for (const { id, halves: [x, y] } of core.twins) {
      expect(twinActive(c, [x], [y])).toEqual([id]);
      expect(twinActive(c, [y, 'it-good-pebble'], [x])).toEqual([id]);
      expect(twinActive(c, [x, y], [])).toEqual([]);
      expect(twinActive(c, [x, y], ['it-good-pebble'])).toEqual([]);
    }
    expect(twinActive(c, [], [])).toEqual([]);
  });
});

describe('pickBanter', () => {
  it('prefers an exchange that suits both, then one, then anybody\'s', () => {
    const at = (a: [string, string], b: [string, string], key = 'k') => pickBanter(c, 'fx0-banter', a, b, 's', key)[0]!.text;
    expect(at(['fussy', 'wry'], ['steady', 'wry'])).toBe('Everything here is two thirds of the right size.');
    expect(at(['steady', 'wry'], ['bold', 'wry'])).toBe('We are only practicing.');
    expect(at(['steady', 'wry'], ['steady', 'wry'])).toBe('Is this the real one or the practice one?');
    const both = new Set(Array.from({ length: 30 }, (_, i) => at(['fussy', 'wry'], ['bold', 'wry'], `k${i}`)));
    expect(both.size).toBe(2);
  });
  it('always finds something in the core sets', () => {
    for (const set of core.banter) for (const a of CORE_IDS.temperaments) for (const b of CORE_IDS.temperaments)
      expect(pickBanter(c, set.id, [a, a], [b, b], 's', 'k').length).toBeGreaterThan(0);
  });
  it('says which set is missing', () => {
    expect(() => pickBanter(c, 'nope', ['bold', 'wry'], ['bold', 'wry'], 's', 'k')).toThrow(/nope/);
  });
});

describe('lines', () => {
  it('names four lines a hero may say, all of them written', () => {
    const ids = battleLineIds('rally', ['bold', 'dreamy']);
    expect(ids).toHaveLength(4);
    for (const id of ids) expect(c.line(id)).toBeTruthy();
  });
  it('explains every behavior a family has', () => {
    for (const f of core.families) expect(behaviorRules(f.behavior).answer.length).toBeGreaterThan(10);
  });
});
