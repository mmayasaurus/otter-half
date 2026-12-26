import { expect, it, vi } from 'vitest';
import {
  buildIndex, generateExpedition, hash32, revealedRows, validateMap, type ContentIndex, type ExpeditionMap, type RegionRules,
} from './index';
import { fixtures } from './fixtures';
import { index } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const noRepeat: RegionRules['noRepeat'] = ['scene', 'cache', 'trader'];
const RULES: Record<string, RegionRules> = {
  shallows: { weights: { untangle: 56, scene: 20, cache: 16, trader: 8 }, min: { cache: 2 }, noRepeat },
  midwaters: { weights: { untangle: 50, scene: 28, cache: 10, trader: 12 }, nodesPerRow: [2, 2], min: { scene: 3 }, noRepeat },
  deeps: { weights: { untangle: 54, scene: 20, cache: 10, trader: 16 }, nodesPerRow: { early: [3, 3], late: [2, 3] }, min: { trader: 1 }, max: { trader: 2 }, noRepeat },
};
const withRules = (rules: RegionRules): ContentIndex => {
  const { region } = fixtures.chapter;
  return buildIndex(fixtures.core, [{ ...fixtures.chapter, region: { ...region, rules: { ...region.rules, ...rules } } }]);
};
const make = (c: ContentIndex, seed: string, o: Partial<Parameters<typeof generateExpedition>[0]> = {}): ExpeditionMap =>
  generateExpedition({ seed, chapterId: 'ch-fx', index: 0, kind: 'story', rules: c.region('rg-fx').rules, chartLevel: 1, ...o }, c);

it('1,000 seeds for each of the three rule sets: valid, no fallback, small', () => {
  let largest = 0;
  let spent = 0;
  for (const [name, rules] of Object.entries(RULES)) {
    const c = withRules(rules);
    for (let n = 0; n < 1000; n++) {
      const from = performance.now();
      const map = make(c, `${name}-${n}`);
      spent += performance.now() - from;
      const problems = validateMap(map, { ...c.region('rg-fx').rules });
      if (map.fallback || problems.length) throw new Error(`${name}-${n}: ${map.fallback ? 'fallback' : problems.join()} ${JSON.stringify(map)}`);
      largest = Math.max(largest, JSON.stringify(map).length);
      if (n < 40) {
        for (const chartLevel of [2, 5]) expect(make(c, `${name}-${n}`, { chartLevel })).toEqual(map);
        expect(JSON.parse(JSON.stringify(map))).toEqual(map);
      }
    }
  }
  console.log(`maps: ${(spent / 3000).toFixed(3)} ms each, at most ${largest} B`);
  expect(largest).toBeLessThan(2048);
});

it('keeps the pins, the camp and the finale where the plan put them', () => {
  const map = make(index, 'pins');
  const node = (id: string) => map.nodes.find((n) => n.id === id);
  expect(map.start).toEqual(['n01']);
  expect(node('n01')).toMatchObject({ kind: 'scene', defId: 'sc-fx-start' });
  expect(node('n41')).toMatchObject({ kind: 'camp', defId: 'camp-fx' });
  expect(node(map.finale)).toMatchObject({ kind: 'snarl', defId: 'fx-the-muddle', tags: ['then:tieup:sc-fx-end'] });
  expect(map.nodes.every((n) => n.defId !== undefined)).toBe(true);
});

it('five-row plans and Far Lines work too, and unplayed scenes come first', () => {
  let fallbacks = 0;
  for (let n = 0; n < 300; n++) {
    const short = make(index, 'short-' + n, { index: 1, kind: 'short' });
    const far = make(index, 'far-' + n, { kind: 'far', rows: n % 2 ? 9 : 5 });
    for (const m of [short, far]) {
      expect(validateMap(m, index.region('rg-fx').rules).filter((p) => !['too-few-fights', 'quota'].includes(p))).toEqual([]);
      if (m.fallback) fallbacks++;
    }
    expect(short.nodes.at(-1)!.row).toBe(4);
  }
  expect(fallbacks).toBe(0);
  for (let n = 0; n < 60; n++) {
    const m = make(index, 'fresh-' + n, { playedSceneIds: ['sc-fx-one', 'sc-fx-two', 'sc-fx-three'] });
    const free = m.nodes.filter((x) => x.kind === 'scene' && x.row > 0);
    if (free.length) expect(free[0]!.defId).toBe('sc-fx-four');
  }
});

it('falls back when the rules cannot be met, pins included', () => {
  const c = withRules({ weights: { scene: 100 }, noRepeat: ['scene'], fightsPerRoute: [3, 5] });
  const map = make(c, 'hopeless');
  expect(map.fallback).toBe(true);
  expect(validateMap(map).filter((p) => p !== 'quota')).toEqual([]);
  expect(map.nodes.at(-1)).toMatchObject({ kind: 'snarl', defId: 'fx-the-muddle' });
  expect(() => make(index, 'x', { chapterId: 'nowhere' })).toThrow(RangeError);
});

it('the validator names what is wrong', () => {
  const good = make(index, 'codes');
  const broken = (change: (m: ExpeditionMap) => void): string[] => {
    const m = structuredClone(good);
    change(m);
    return validateMap(m, index.region('rg-fx').rules);
  };
  expect(broken(() => undefined)).toEqual([]);
  expect(broken((m) => void (m.start = []))).toContain('no-start');
  expect(broken((m) => void (m.finale = 'zz'))).toContain('no-finale');
  expect(broken((m) => void m.nodes.push(structuredClone(m.nodes[1]!)))).toContain('duplicate-id');
  expect(broken((m) => void (m.nodes[1]!.next = []))).toContain('dead-end');
  expect(broken((m) => void (m.nodes[0]!.next = m.nodes[0]!.next.slice(1)))).toContain('unreachable');
  expect(broken((m) => void m.nodes[0]!.next.push(m.finale))).toContain('bad-link');
  expect(broken((m) => void (m.nodes.find((x) => x.row === 1)!.kind = 'knotty'))).toContain('early-knotty');
  expect(broken((m) => m.nodes.forEach((x) => void (x.kind === 'untangle' && (x.kind = 'cache'))))).toContain('too-few-fights');
  expect(broken((m) => void delete m.nodes[1]!.defId)).toContain('no-def');
});

it('reads ahead by the Chart Table, and never deals differently later', () => {
  expect([1, 5, 0, -2].map((l) => revealedRows(0, l))).toEqual([2, 6, 1, 1]);
  // A change here changes every map from now on: raise GEN_V with it.
  const print = ['one', 'two', 'three'].map((s) => hash32(JSON.stringify(make(index, s))).toString(16));
  expect(print).toMatchInlineSnapshot(`
    [
      "b18eb1d4",
      "3beb4649",
      "658aaeb3",
    ]
  `);
});
