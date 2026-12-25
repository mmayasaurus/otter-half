import { describe, expect, it } from 'vitest';
import own from '../keepsakes';
import { checkKeepsakes, validateCatalog, validateKeystone, validateSet } from '../rules';
import type { KeystoneDef, SetDef } from '../types';
import { halfSet, keystone, mirror, wholeSet } from './fixtures';

const broken = (def: KeystoneDef): string[] => validateKeystone(def).filter((i) => i.level === 'error').map((i) => i.rule);
const brokenSet = (def: SetDef): string[] => validateSet(def).map((i) => i.rule);

describe('Keystone rules', () => {
  it('accepts sound definitions', () => {
    expect(validateKeystone(keystone())).toEqual([]);
    expect(validateKeystone(mirror())).toEqual([]);
    expect(validateKeystone(keystone({ source: { stat: 'word-dive.wins', combine: 'each' }, tiers: [1, 5, 15], pace: 1 }))).toEqual([]);
  });

  const cases: [rule: string, why: string, def: KeystoneDef][] = [
    ['K1', 'an id outside its module', keystone({ id: 'other.deep-divers' })],
    ['K1', 'an id that is too long', keystone({ id: `word-dive.${'x'.repeat(48)}` })],
    ['K2', 'a title that is too long', keystone({ title: 'x'.repeat(29) })],
    ['K2', 'a blurb that is too short', keystone({ blurb: 'Dives.' })],
    ['K2', 'a blurb with blame in it', keystone({ blurb: "Dives you haven't finished with your partner." })],
    ['K3', 'tiers that do not rise', keystone({ tiers: [5, 5, 10] })],
    ['K3', 'a fraction', keystone({ tiers: [1.5] })],
    ['K4', 'a first tier beyond four weeks', keystone({ tiers: [13, 30, 100] })],
    ['K4', 'a top tier beyond a year', keystone({ tiers: [5, 30, 157] })],
    ['K4', 'no pace', keystone({ pace: 0 })],
    ['K4', 'a pace above the reference', keystone({ source: { stat: 'meta.coop' }, pace: 3 })],
    ['K4', 'a personal pace above half the reference', keystone({ scope: 'member', source: { stat: 'meta.plays' }, pace: 6 })],
    ['K4', 'a mirror whose top tier is too far', mirror({ tiers: [1, 3, 79] })],
    ['K5', 'a hidden one with three tiers', keystone({ hidden: true })],
    ['K5', 'a hidden one far away', keystone({ hidden: true, tiers: [4] })],
    ['K6', 'a season in the stat name', keystone({ source: { stat: 'word-dive.winterDives' } })],
    ['K6', 'a year in the stat name', keystone({ source: { stat: 'word-dive.dives-2027' } })],
    ['K6', 'words that sound limited', keystone({ blurb: 'Dives finished by the end of the tide.' })],
    ['K7', 'a long run', keystone({ blurb: 'Dives finished in a row, one after another.', tiers: [3, 8] })],
    ['K8', 'wins without "each"', keystone({ source: { stat: 'word-dive.wins' } })],
    ['K8', 'wins of one member', keystone({ scope: 'member', source: { stat: 'word-dive.wins' } })],
    ['K8', 'partner against partner', keystone({ blurb: 'Times you found more than your partner did.' })],
    ['K9', 'a mirror without roles', mirror({ roles: undefined })],
    ['K9', 'a mirror with one stat twice', mirror({ source: { mirror: ['a.b', 'a.b'] } })],
    ['K9', 'a mirror whose top tier would not imply the second', mirror({ tiers: [1, 9, 2] })],
    ['K9', 'a personal mirror', mirror({ scope: 'member' })],
    ['K10', 'needsBoth on a personal one', keystone({ scope: 'member', needsBoth: true })],
    ['K11', 'combine on a personal one', keystone({ scope: 'member', source: { stat: 'word-dive.plays', combine: 'sum' } })],
    ['K12', 'an unknown platform field', keystone({ source: { stat: 'word-dive.core.losses' } })],
    ['K12', 'a versus field on a personal one', keystone({ scope: 'member', source: { stat: 'word-dive.core.vs.played' } })],
    ['K13', 'a link that is no path', keystone({ link: 'word-dive' })],
    ['K13', 'a stat without a module', keystone({ source: { stat: 'plays' } })],
  ];
  it.each(cases)('%s rejects %s', (rule, _why, def) => {
    expect(broken(def)).toContain(rule);
  });

  it('lets short runs and the platform record through', () => {
    expect(broken(keystone({ blurb: 'Dives finished in a row, one after another.', tiers: [3, 7] }))).toEqual([]);
    expect(broken(keystone({ source: { stat: 'word-dive.core.vs.eachWon' }, tiers: [1, 5] }))).toEqual([]);
  });
});

describe('set rules', () => {
  it('accepts sound sets', () => {
    expect(validateSet(wholeSet())).toEqual([]);
    expect(validateSet(halfSet(3))).toEqual([]);
  });
  const patch = (def: SetDef, i: number, over: object): SetDef => ({
    ...def, items: def.items.map((item, at) => (at === i ? { ...item, ...over } : item)),
  });
  const cases: [string, string, SetDef][] = [
    ['S1', 'five items', wholeSet(5)],
    ['S1', 'nine items', wholeSet(9)],
    ['S1', 'a foreign item id', patch(wholeSet(), 0, { id: 'pet-voyage.other.i0' })],
    ['S1', 'an item twice', patch(wholeSet(), 1, { id: 'pet-voyage.beach.i0' })],
    ['S2', 'halves and wholes mixed', patch(halfSet(), 0, { half: undefined, pair: undefined })],
    ['S2', 'two left halves', patch(halfSet(), 1, { half: 'left' })],
    ['S2', 'halves with different names', patch(halfSet(), 1, { name: 'Someone else' })],
    ['S3', 'a long note', patch(wholeSet(), 0, { note: 'x'.repeat(91) })],
    ['S3', 'a hint with a deadline', wholeSet(8, { hint: 'Only today, down by the pier.' })],
    ['S4', 'three rare items', { ...wholeSet(), items: wholeSet().items.map((i, at) => (at < 3 ? { ...i, rarity: 'rare' as const } : i)) }],
    ['S5', 'a reward without a label', wholeSet(8, { rewardRef: 'pet-goods:lamp' })],
  ];
  it.each(cases)('%s rejects %s', (rule, _why, def) => {
    expect(brokenSet(def)).toContain(rule);
  });
});

describe('the Logbook\'s own catalog', () => {
  it('passes every rule', () => {
    expect(checkKeepsakes(own).filter((i) => i.level === 'error')).toEqual([]);
    expect(validateCatalog([own]).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('has the promised size', () => {
    expect(own.keystones).toHaveLength(29);
    expect(own.keystones.filter((k) => k.scope === 'raft')).toHaveLength(22);
    expect(own.keystones.filter((k) => k.hidden)).toHaveLength(2);
    expect(own.sets).toHaveLength(4);
    expect(own.sets.flatMap((s) => s.items)).toHaveLength(32);
    expect(own.numbers).toHaveLength(11);
  });
});

describe('catalog rules', () => {
  const rules = (...m: Parameters<typeof validateCatalog>[0]): string[] =>
    validateCatalog(m).filter((i) => i.level === 'error').map((i) => i.rule);
  const many = (n: number, raft: number): KeystoneDef[] => Array.from({ length: n }, (_, i) =>
    keystone({ id: `word-dive.k${i}`, scope: i < raft ? 'raft' : 'member', source: { stat: `word-dive.s${i}` } }));

  it('C1 wants 60 to 80 percent Raft Keystones once the catalog is full', () => {
    expect(rules({ keystones: many(60, 42) })).toEqual([]);
    expect(rules({ keystones: many(60, 30) })).toContain('C1');
    expect(rules({ keystones: many(60, 55) })).toContain('C1');
    expect(validateCatalog([{ keystones: many(10, 10) }]).find((i) => i.rule === 'C1')?.level).toBe('warn');
  });
  it('C2 allows one hidden in ten', () => {
    const hidden = many(60, 42).map((k, i) => (i < 7 ? { ...k, hidden: true, tiers: [1] as const } : k));
    expect(rules({ keystones: hidden })).toContain('C2');
  });
  it('C4 finds repeated ids and twins', () => {
    expect(rules({ keystones: [keystone()] }, { keystones: [keystone()] })).toContain('C4');
    expect(rules({ keystones: [keystone(), keystone({ id: 'word-dive.again' })] })).toContain('C4');
  });
  it('C5 wants the top of a count to exist', () => {
    const greedy = keystone({
      id: 'meta-keepsakes.greedy', moduleId: 'meta-keepsakes', source: { stat: 'meta.items-found' }, tiers: [9], pace: 4,
    });
    expect(rules({ keystones: [greedy], sets: [wholeSet(8)] })).toContain('C5');
  });
  it('C6 keeps member names out of number labels', () => {
    const issues = validateCatalog([{ numbers: [{ id: 'a.b', moduleId: 'a', label: '{partner} finds', icon: '🐚', source: { stat: 'a.b' } }] }]);
    expect(issues.map((i) => i.rule)).toContain('C6');
  });
  it('warns a module about its own balance', () => {
    const own2 = checkKeepsakes({ keystones: many(4, 1) });
    expect(own2).toEqual([expect.objectContaining({ rule: 'C1', level: 'warn' })]);
  });
});
