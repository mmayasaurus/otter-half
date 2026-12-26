import { describe, expect, it, vi } from 'vitest';
import {
  describeOrder, evalCond, evalOrders, stanceRules, validateOrders, type BattleState, type Cond, type MarkId, type Order, type RuleCtx, type StandingOrders, type TargetRule,
} from './index';
import { fixtures } from './fixtures';
import { at, fight, index, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const rule = (when: Cond, use: string, target: TargetRule = 'mostTangled'): Order => ({ when, use, target });
const always: Cond = { k: 'always' };
const target = (s: BattleState, uid: string, t: TargetRule, use = 'basic', ctx?: RuleCtx): string | undefined =>
  evalOrders(s, uid, [rule(always, use, t)], index, 'seed', ctx)?.action.targets[0];

describe('conditions, from both sides', () => {
  const s = tweak(fight(['fx-heap', 'fx-thread'], { tether: 2 }), (x) => {
    at(x, 'a').hp = Math.floor(at(x, 'a').maxHp * 0.3);
    at(x, 'f0').hp = Math.floor(at(x, 'f0').maxHp * 0.3);
    at(x, 'f1').marks.push({ id: 'lit', turns: 2, by: 'a' });
    at(x, 'b').focus = 2;
    x.knots.push({ id: 'k', need: 'any', by: 'either', untied: false, src: 'f0' });
  });
  const cases: [Cond, boolean, boolean, RuleCtx?][] = [
    [always, true, true],
    [{ k: 'selfPoiseBelow', pct: 50 }, false, true],
    [{ k: 'partnerPoiseBelow', pct: 40 }, true, false],
    [{ k: 'partnerFrazzled' }, false, false],
    [{ k: 'foeHasMark', mark: 'lit' }, true, false],
    [{ k: 'foeHasMark', mark: 'soaked' }, false, false],
    [{ k: 'foeCountAtLeast', n: 2 }, true, true],
    [{ k: 'foeCountAtLeast', n: 3 }, false, false],
    [{ k: 'focusAtLeast', n: 2 }, true, false],
    [{ k: 'tetherAtLeast', n: 2 }, true, true],
    [{ k: 'tetherAtLeast', n: 3 }, false, false],
    [{ k: 'knotsShowing' }, true, true],
    [{ k: 'partnerSignal', signal: 'cover-me' }, true, false, { partnerSignal: 'cover-me' }],
    [{ k: 'partnerSignal', signal: 'cover-me' }, false, false, { partnerSignal: 'untying' }],
  ];
  it.each(cases)('%o', (cond, hero, foe, ctx) => {
    expect(evalCond(s, 'b', cond, ctx)).toBe(hero);
    expect(evalCond(s, 'f0', cond, ctx)).toBe(foe);
  });
  it('partnerFrazzled is a hero’s matter; an unknown condition never holds', () => {
    const down = tweak(s, (x) => void (at(x, 'a').frazzled = true));
    expect(evalCond(down, 'b', { k: 'partnerFrazzled' })).toBe(true);
    expect(evalCond(down, 'f0', { k: 'partnerFrazzled' })).toBe(false);
    expect(evalCond(s, 'b', { k: 'moonIsFull' } as unknown as Cond)).toBe(false);
    expect(evalCond(s, 'zz', always)).toBe(false);
  });
});

describe('targets, from both sides', () => {
  const s = tweak(fight(['fx-heap', 'fx-thread', 'fx-later'], { pair: ['breakwater', 'whipcord'] }), (x) => {
    at(x, 'f2').hp = 5;
    at(x, 'f2').focus = 3;
    at(x, 'f1').marks.push({ id: 'soaked', turns: 2, by: 'a' });
    at(x, 'b').focus = 3;
    at(x, 'f0').mem.lost = { a: 3, b: 9 };
  });
  it('heroes choose Loose Ends', () => {
    expect(target(s, 'b', 'mostTangled')).toBe('f0');
    expect(target(s, 'b', 'leastTangled')).toBe('f2');
    expect(target(s, 'b', 'mostFocus')).toBe('f2');
    expect(target(s, 'b', 'markedForMe')).toBe('f1');
    expect(target(s, 'a', 'markedForMe')).toBe('f2');
    expect(target(s, 'b', 'sameAsPartner', 'basic', { partnerAction: { use: 'basic', targets: ['f0'] } })).toBe('f0');
    expect(target(s, 'b', 'sameAsPartner')).toBe('f2');
    const wisp = fight(['fx-thread', 'fx-grudge']);
    expect(target(wisp, 'b', 'threatening')).toBe('f1');
  });
  it('Loose Ends choose heroes', () => {
    expect(target(s, 'f0', 'mostTangled', 'mv-fuss')).toBe('a');
    expect(target(s, 'f0', 'leastTangled', 'mv-fuss')).toBe('b');
    expect(target(s, 'f0', 'mostFocus', 'mv-fuss')).toBe('b');
    for (const t of ['threatening', 'markedForMe', 'sameAsPartner'] as const) expect(target(s, 'f0', t, 'mv-fuss')).toBe('b');
    expect(target(s, 'f1', 'threatening', 'mv-fuss')).toBe('a');
    expect(target(s, 'f0', 'self', 'mv-curl-up')).toBe('f0');
  });
  it('a tie between heroes goes both ways over many rounds', () => {
    const even = tweak(s, (x) => void (at(x, 'a').hp = at(x, 'b').hp));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => evalOrders({ ...even, round: i + 1 }, 'f0', [rule(always, 'mv-fuss')], index, 'seed')!.action.targets[0]));
    expect([...seen].sort()).toEqual(['a', 'b']);
  });
});

describe('selectors', () => {
  const s = fight(['fx-heap', 'fx-thread']);
  const pick = (state: BattleState, uid: string, use: Order['use'], t: TargetRule = 'leastTangled') => evalOrders(state, uid, [rule(always, use, t)], index, 'seed')?.action;
  const mark = (x: BattleState, uid: string, id: MarkId, by: string): void => void at(x, uid).marks.push({ id, turns: 2, by });
  it('cash, setup, big', () => {
    expect(pick(s, 'b', 'auto:cash')).toBeUndefined();
    expect(pick(tweak(s, (x) => mark(x, 'f0', 'lit', 'a')), 'b', 'auto:cash')).toEqual({ use: 'fx-wring', targets: ['f0'] });
    expect(pick(s, 'a', 'auto:setup')).toEqual({ use: 'fx-douse', targets: ['f1'] });
    expect(pick(tweak(s, (x) => mark(x, 'f1', 'soaked', 'a')), 'a', 'auto:setup')).toEqual({ use: 'fx-douse', targets: ['f0'] });
    expect(pick(s, 'a', 'auto:big')).toEqual({ use: 'fx-big-heave', targets: ['f1'] });
    expect(pick(tweak(s, (x) => void (at(x, 'a').focus = 0)), 'a', 'auto:big')).toBeUndefined();
    const twins = tweak(fight(['fx-heap'], { pair: ['rigger', 'rigger'] }), (x) => mark(x, 'f0', 'snagged', 'a'));
    expect(pick(twins, 'b', 'auto:cash')).toEqual({ use: 'fx-spring', targets: ['f0'] });
    expect(pick(twins, 'a', 'auto:cash')).toBeUndefined();
  });
  it('protect, never twice running', () => {
    expect(pick(s, 'a', 'auto:protect', 'partner')).toEqual({ use: 'fx-in-between', targets: ['b'] });
    expect(pick(s, 'b', 'auto:protect', 'self')).toEqual({ use: 'fx-step-aside', targets: ['b'] });
    expect(pick(s, 'a', 'auto:protect', 'self')).toEqual({ use: 'guard', targets: ['a'] });
    for (const last of ['guard', 'fx-in-between']) expect(pick(tweak(s, (x) => void (at(x, 'a').mem.lastUse = last)), 'a', 'auto:protect', 'self')).toBeUndefined();
  });
  it('untie: a tool first, else the mark the Knot asks for', () => {
    const tied = (need: MarkId | 'any', by: 'a' | 'b' | 'either') => tweak(fight(['fx-heap', 'fx-thread'], { skills: [undefined, ['fx-twirl', 'fx-soft-word', 'fx-loosen']] }), (x) => void x.knots.push({ id: 'k', need, by, untied: false, src: 'f1' }));
    expect(pick(tied('any', 'either'), 'b', 'auto:untie')).toEqual({ use: 'fx-loosen', targets: ['f1'] });
    expect(pick(tied('listening', 'a'), 'a', 'auto:untie')).toEqual({ use: 'fx-lean-in', targets: ['f1'] });
    expect(pick(tied('any', 'b'), 'a', 'auto:untie')).toBeUndefined();
  });
  it('skips what cannot be done and names the rule that fired', () => {
    const rules = [rule({ k: 'focusAtLeast', n: 3 }, 'fx-wring'), rule(always, 'rally', 'partner'), rule(always, 'nonsense'), rule(always, 'basic', 'mostTangled')];
    expect(evalOrders(s, 'b', rules, index, 'seed')).toEqual({ action: { use: 'basic', targets: ['f0'] }, ruleIndex: 3 });
    expect(evalOrders(s, 'b', rules.slice(0, 3), index, 'seed')).toBeNull();
  });
});

describe('Standing Orders on paper', () => {
  const hero = fixtures.party.heroes[1]!.build;
  const codes = (rules: Order[], stance: StandingOrders['stance'] = 'steady', max = 3): string[] => validateOrders({ stance, rules }, hero, max, index);
  it('checks them', () => {
    expect(validateOrders(fixtures.orders, hero, 3, index)).toEqual([]);
    expect(codes([], 'wild' as 'bold')).toEqual(['bad-stance']);
    expect(codes([rule(always, 'fx-wring')], 'bold', 0)).toEqual(['too-many-rules']);
    expect(codes([rule({ k: 'selfPoiseBelow', pct: 42 }, 'guard', 'self')])).toEqual(['rule-1:bad-number']);
    expect(codes([rule({ k: 'focusAtLeast', n: 4 }, 'basic')])).toEqual(['rule-1:bad-number']);
    expect(codes([rule({ k: 'foeHasMark', mark: 'sticky' as MarkId }, 'basic')])).toEqual(['rule-1:unknown-mark']);
    expect(codes([rule({ k: 'partnerSignal', signal: 'hum' as 'untying' }, 'basic')])).toEqual(['rule-1:unknown-signal']);
    expect(codes([rule({ k: 'hm' } as unknown as Cond, 'basic')])).toEqual(['rule-1:unknown-condition']);
    expect(codes([rule(always, 'auto:nap')])).toEqual(['rule-1:unknown-move']);
    expect(codes([rule(always, 'fx-douse')])).toEqual(['rule-1:not-known']);
    expect(validateOrders({ stance: 'bold', rules: [rule(always, 'fx-wring')] }, { ...hero, skillIds: ['fx-twirl'] }, 3, index)).toEqual(['rule-1:not-equipped']);
    expect(codes([rule(always, 'fx-wring', 'self')])).toEqual(['rule-1:bad-target']);
    expect(codes([rule({ k: 'partnerFrazzled' }, 'rally', 'self')])).toEqual(['rule-1:rally-needs-partner']);
    expect(codes([rule(always, 'basic'), rule(always, 'fx-wring')])).toEqual(['rule-2:after-always']);
  });
  it('accepts the five selectors that Fray can follow, each with a target it reads', () => {
    for (const use of ['auto:cash', 'auto:setup', 'auto:untie', 'auto:big']) {
      for (const target of ['mostTangled', 'leastTangled', 'threatening', 'markedForMe', 'sameAsPartner', 'mostFocus'] as const) expect(codes([rule(always, use, target)]), use).toEqual([]);
      for (const target of ['self', 'partner'] as const) expect(codes([rule(always, use, target)]), use).toEqual(['rule-1:bad-target']);
    }
    for (const target of ['self', 'partner'] as const) expect(codes([rule(always, 'auto:protect', target)])).toEqual([]);
    expect(codes([rule(always, 'auto:protect', 'mostTangled')])).toEqual(['rule-1:bad-target']);
    // a selector may find nothing to do, so a rule below it still counts
    expect(codes([rule(always, 'auto:cash', 'markedForMe'), rule(always, 'basic')])).toEqual([]);
  });
  it('has no complaint about the rules of the three stances', () => {
    for (const stance of ['bold', 'steady', 'careful'] as const) expect(codes([...stanceRules(stance)], stance, 9), stance).toEqual([]);
  });
  it('reads them out', () => {
    expect(describeOrder(fixtures.orders.rules[0]!, index)).toBe('When a Loose End is Soaked: Wring on one with a mark I can use');
    expect(describeOrder(rule({ k: 'partnerPoiseBelow', pct: 40 }, 'fx-in-between', 'partner'), index, { partner: 'Alder' })).toBe("When Alder's Poise is under 40%: In Between on Alder");
    expect(describeOrder(rule(always, 'guard', 'self'), index)).toBe('Always: Guard');
  });
});
