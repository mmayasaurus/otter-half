import { describe, expect, it } from 'vitest';
import { CORE_IDS, defaultOrders, loadIndex, offerKnacks } from '@/kits/rpg-content';
import { deriveStats, stateHash, startBattle } from '@/kits/rpg-engine';
import type { CallingId, HeroBuild, Order, PartySnapshot, StandingOrders } from '@/kits/rpg-engine';
import { heroBuild } from '@/kits/rpg-save/testing';
import { bandFor, TRY_SETS } from './content/try-sets';
import {
  advisories, aimsOf, amend, cashesOf, clearRule, doOptions, freshCond, isWhole, moveRule, orderProblems, paramsOf, putRule, rulesUsing, sentence, WHEN,
} from './orders';
import { tryOrders } from './tryOrders';

const index = await loadIndex();
const ALL = CORE_IDS.callings as readonly CallingId[];
const hero = (calling: CallingId, level: number, memberId = 'm-a', path?: string): HeroBuild =>
  ({ ...heroBuild(memberId === 'm-a' ? 'Mo' : 'Juniper', calling, index, level), memberId, equip: {}, ...(path ? { path } : {}) });
const always = (use: string, target: Order['target'] = 'mostTangled'): Order => ({ when: { k: 'always' }, use, target });

describe('the Orders editor', () => {
  it.each(ALL)('can only build orders the engine accepts: %s', (calling) => {
    for (const level of [1, 3, 11, 20]) {
      const h = hero(calling, level);
      const cashes = cashesOf(index, h);
      const whens = WHEN.flatMap(({ k }) => { const p = paramsOf(k, undefined, cashes); return p.length ? p.map((x) => x.value) : [freshCond(k, cashes)]; });
      expect(whens).toHaveLength(1 + 4 + 4 + 6 + 2 + 1 + 3 + 2 + 6 + 1);
      for (const use of doOptions(index, h).flatMap((g) => g.options.map((o) => o.value))) {
        for (const when of whens) {
          const first = amend(index, amend(index, {}, { when }), { use });
          expect(isWhole(first)).toBe(true);
          const aims = aimsOf(index, use, first.when, first.target);
          for (const target of 'menu' in aims ? aims.menu.map((a) => a.value) : [aims.fixed]) {
            const rule = amend(index, first, { target });
            if (!isWhole(rule)) throw new Error('not whole');
            expect(orderProblems(index, h, { stance: 'steady', rules: [rule] }, 3, 0), JSON.stringify(rule)).toEqual([]);
            expect(sentence(index, rule)).toMatch(/^(When|Always).+\.$/);
          }
        }
      }
    }
  });

  it('accepts the suggestions of every Calling', () => {
    for (const id of ALL) expect(orderProblems(index, hero(id, 1), defaultOrders(index, id, 1), 3)).toEqual([]);
  });

  it('keeps a stored value that no menu has', () => {
    expect(paramsOf('selfPoiseBelow', { k: 'selfPoiseBelow', pct: 40 }, []).map((p) => p.label)).toEqual(['under 25%', 'under 35%', 'under 40%', 'under 50%', 'under 70%']);
    expect(paramsOf('tetherAtLeast', { k: 'tetherAtLeast', n: 4 }, [])).toHaveLength(3);
    expect(aimsOf(index, 'basic', undefined, 'mostFocus')).toMatchObject({ menu: { length: 6 } });
    const h = hero('whipcord', 1);
    expect(doOptions(index, h, 'wc-sidestep')[0]!.options.at(-1)).toMatchObject({ value: 'wc-sidestep', tag: 'not in the loadout' });
  });

  it('puts the marks I cash first', () => {
    const p = paramsOf('foeHasMark', undefined, cashesOf(index, hero('whipcord', 1)));
    expect(p.slice(0, 2).map((x) => [x.label, x.tag])).toEqual([['Soaked', 'you cash this'], ['Lit', 'you cash this']]);
    expect(p).toHaveLength(6);
  });

  it('sets the condition for a Rally and the target for looking after somebody', () => {
    expect(amend(index, { when: { k: 'always' } }, { use: 'rally' })).toEqual({ when: { k: 'partnerFrazzled' }, use: 'rally', target: 'partner' });
    expect(amend(index, { when: { k: 'partnerPoiseBelow', pct: 35 } }, { use: 'auto:protect' }).target).toBe('partner');
    expect(amend(index, { when: { k: 'selfPoiseBelow', pct: 35 } }, { use: 'auto:protect' }).target).toBe('self');
  });

  it('says what is wrong in words, and blocks', () => {
    const h = hero('whipcord', 1);
    const codes = (rules: Order[], max = 3, editing?: number) => orderProblems(index, h, { stance: 'steady', rules }, max, editing).map((p) => p.code);
    expect(codes([always('guard', 'self'), always('basic')])).toEqual(['after-always']);
    expect(codes([always('rally', 'self')])).toEqual(['rally-needs-partner']);
    expect(codes([always('nonsense')])).toEqual(['unknown-move']);
    expect(codes([always('basic'), always('basic'), always('basic'), always('basic')])).toContain('too-many-rules');
    // a skill that left the loadout is advice, except in the rule that is being written
    expect(codes([always('wc-sidestep', 'self')])).toEqual([]);
    expect(codes([always('wc-sidestep', 'self')], 3, 0)).not.toEqual([]);
    for (const p of orderProblems(index, h, { stance: 'wild' as 'bold', rules: [always('rally', 'self')] }, 3)) expect(p.text.length).toBeGreaterThan(10);
  });

  it('advises without blocking', () => {
    const h = hero('whipcord', 1);
    const a = advisories(index, h, [always('auto:cash'), always('wc-sidestep', 'self'), always('auto:cash')]);
    expect(a).toEqual([[{ k: 'shadow' }], [{ k: 'shadow' }, { k: 'unequipped', skill: 'Sidestep' }], [{ k: 'twice' }]]);
  });

  it('moves, clears and replaces rules', () => {
    const o: StandingOrders = { stance: 'steady', rules: [always('basic'), always('guard', 'self')] };
    expect(moveRule(o, 0, 1).rules.map((r) => r.use)).toEqual(['guard', 'basic']);
    expect(moveRule(o, 0, -1)).toBe(o);
    expect(clearRule(o, 0).rules.map((r) => r.use)).toEqual(['guard']);
    expect(putRule(o, 2, always('rally')).rules).toHaveLength(3);
    expect(putRule(o, 1, always('rally')).rules.map((r) => r.use)).toEqual(['basic', 'rally']);
    expect(rulesUsing(o, 'guard')).toEqual([2]);
  });

  it('does not aim a move that reaches all of them', () => {
    expect(sentence(index, always('wc-figure-eight'))).toBe('Always: Figure Eight.');
  });
});

describe('watching Fray try it', () => {
  const party = (level: number, x: CallingId = 'whipcord', y: CallingId = 'breakwater'): PartySnapshot => ({
    level, tether: 3, tuning: 'standard', buffs: [],
    heroes: [hero(x, level), hero(y, level, 'm-b')].map((build, i) => ({ uid: i ? 'b' : 'a', build, stats: deriveStats(build, level, [], [], index) })),
  });
  const input = (level: number, orders: StandingOrders, press = 0) => ({
    index, party: party(level), myUid: 'a', orders, partnerOrders: defaultOrders(index, 'breakwater', level), seed: 's', press, names: { a: 'Mo', b: 'Juniper' },
  });

  it('uses Loose Ends that exist, in four bands', () => {
    expect([1, 2, 3, 5, 6, 8, 9, 30].map(bandFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(TRY_SETS.flat().map((s) => s.def.id)).toEqual([1, 2, 3, 4].flatMap((b) => [1, 2, 3].map((n) => `try-${b}-${n}`)));
    for (const { def } of TRY_SETS.flat()) for (const foe of def.foes) expect(index.has('looseEnd', foe), foe).toBe(true);
  });

  it('gives the same answer twice, ends, and leaves its input alone', () => {
    for (const level of [1, 4, 8, 14]) {
      const o = input(level, defaultOrders(index, 'whipcord', level));
      const before = JSON.stringify([o.party, o.orders, o.partnerOrders]);
      const r = tryOrders(o);
      expect(tryOrders(o)).toEqual(r);
      expect(JSON.stringify([o.party, o.orders, o.partnerOrders])).toBe(before);
      expect(r.fights).toHaveLength(3);
      for (const f of r.fights) {
        expect(f.rounds.length).toBeGreaterThan(0);
        expect(f.rounds.length).toBeLessThanOrEqual(12);
        expect(f.rounds.map((x) => x.n)).toEqual(f.rounds.map((_, i) => i + 1));
        if (f.outcome === 'long') expect(f.rounds).toHaveLength(12);
      }
      expect(tryOrders({ ...o, press: 1 })).not.toEqual(r);
    }
  });

  it('quotes the order behind a move, and the tally counts those quotes', () => {
    const orders: StandingOrders = { stance: 'careful', rules: [{ when: { k: 'focusAtLeast', n: 2 }, use: 'auto:big', target: 'leastTangled' }, always('basic')] };
    const r = tryOrders(input(2, orders));
    const lines = r.fights.flatMap((f) => f.rounds.flatMap((x) => x.lines));
    const quoted = lines.filter((l) => l.mine?.why === 'rule');
    expect(quoted.length).toBeGreaterThan(3);
    expect(r.tally.reduce((a, b) => a + b, 0)).toBe(quoted.length);
    expect(quoted.every((l) => l.text.startsWith('Mo'))).toBe(true);
    expect(tryOrders(input(2, { stance: 'steady', rules: [] })).tally).toEqual([]);
  });

  it('starts without Tether, whatever the party holds', () => {
    const p = party(8);
    const s = startBattle(TRY_SETS[2]![0].def, { ...p, tether: 0 }, index, 'k', { level: 8 });
    expect(s.tether).toBe(0);
    expect(stateHash(s)).toBeTruthy();
  });

  it('stays inside its budget', () => {
    const o = input(12, defaultOrders(index, 'whipcord', 12));
    tryOrders(o);
    const t = performance.now();
    tryOrders({ ...o, press: 3 });
    expect(performance.now() - t).toBeLessThan(400); // the phone budget is checked in the browser; this only catches a runaway
    expect(offerKnacks(index, 'whipcord', 'breakwater', 1, 's')).toHaveLength(3);
  });
});
