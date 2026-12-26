import { describe, expect, it, vi } from 'vitest';
import { buildIndex, echoAction, isLegal, resolveRound, startBattle } from '@/kits/rpg-engine';
import type { Action, BattleState, CallingId, Unit } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { defaultOrders } from './helpers';
import { CORE_IDS } from './ids';
import { balanceGate, baselinePlans, curveGate, gateParty, mapGate } from './testing';
import { PAIRS, playOut } from './testing/gates';
import { FULL } from './testing/files';

// Whole battles by the thousand, on a machine that may be busy.
vi.setConfig({ testTimeout: FULL ? 600_000 : 120_000 });

const index = buildIndex(core, [fixture]);
const CALLINGS = CORE_IDS.callings as readonly CallingId[];

describe('gates', () => {
  it('settles all four practice untanglings within their bands', () => {
    const rows = balanceGate({ index, seeds: FULL ? 504 : 105 });
    expect(rows).toHaveLength(4);
    const slowest = rows.reduce((x, y) => (y.medianRounds > x.medianRounds ? y : x));
    const worst = rows.reduce((x, y) => (y.worstPairSettledPct < x.worstPairSettledPct ? y : x));
    console.info(`balance: ${rows.length} encounters, slowest ${slowest.encounterId} at ${slowest.medianRounds} rounds, worst pair ${worst.worstPair} at ${worst.worstPairSettledPct}% in ${worst.encounterId}, frazzled ${rows.map((r) => r.frazzlePct).join('/')}%`);
    expect(rows.filter((r) => !r.ok)).toEqual([]);
  });
  it('prints what a good supper does to the level 5 untanglings', () => {
    for (const id of ['fx0-granny', 'fx0-the-muddle']) {
      const def = index.encounter(id);
      const mean = (buffs: string[]) => {
        const runs = Array.from({ length: 42 }, (_, i) => {
          const [a, b] = PAIRS[i % 21]!;
          return playOut(index, def, { ...gateParty(index, def.level, a, b), buffs }, `gate|${id}|${i}`);
        });
        return { rounds: runs.reduce((n, r) => n + r.rounds, 0) / runs.length, frazzled: runs.filter((r) => r.frazzled).length };
      };
      const [plain, fed] = [mean([]), mean(['meal-hearty', 'snack-crackers'])];
      console.info(`supper: ${id} takes ${plain.rounds.toFixed(1)} rounds plain, ${fed.rounds.toFixed(1)} fed; frazzled ${plain.frazzled} and ${fed.frazzled} of 42`);
      expect(fed.rounds).toBeGreaterThan(plain.rounds * 0.7);
      expect(fed.frazzled).toBeLessThanOrEqual(plain.frazzled);
    }
  });
  it('keeps the core sane from level 1 to 30, with marks worth half a round', () => {
    const rows = curveGate({ index, seeds: FULL ? 210 : 42 });
    const knotty = rows.filter((r) => r.withoutMarks !== undefined);
    console.info(`curve: ${rows.length} cells, lowest settled ${Math.min(...rows.map((r) => r.settledPct))}%, marks worth at least ${Math.min(...knotty.map((r) => r.withoutMarks! - r.meanRounds)).toFixed(2)} rounds`);
    expect(rows).toHaveLength(90);
    expect(rows.filter((r) => !r.ok)).toEqual([]);
    for (const r of rows) if (r.mix === 'knotty' && r.level >= 3) expect(r.withoutMarks! - r.meanRounds, `level ${r.level}`).toBeGreaterThanOrEqual(0.5);
  });
  it('draws a thousand maps of each kind without the hand-made layout', () => {
    expect(mapGate({ index, seeds: 1000 })).toEqual(['story', 'short'].map((kind) => ({ regionId: 'fx0-practice-shoal', kind, valid: 1000, fallbacks: 0, ok: true })));
  });
  it('reports a chapter that is far too hard, and names the pair', () => {
    const hard = structuredClone(fixture);
    hard.snarls![0]!.scale = { tanglePct: 100, hitPct: 300 };
    const [row] = balanceGate({ index: buildIndex(core, [hard]), seeds: 42, encounterIds: ['fx0-the-muddle'] });
    expect(row!.ok).toBe(false);
    expect(row!.worstPair).toMatch(/ \+ /);
  });
});

describe('gateParty', () => {
  it('wears the expected gear and spends every Trait point', () => {
    for (const level of [1, 10, 24, 30]) for (const a of CALLINGS) {
      const { heroes } = gateParty(index, level, a, a);
      const total = Object.values(heroes[0]!.build.traits).reduce((x, y) => x + y, 0);
      expect(total).toBe(3 + Math.floor(level / 5));
      expect(heroes[0]!.build.path).toBe(level >= 10 ? index.calling(a).pathIds[0] : undefined);
      expect(heroes[0]!.stats.mods).toBeUndefined();
    }
  });
});

describe('baselinePlans', () => {
  const start = (a: CallingId, b: CallingId, level = 5, enc = 'fx0-sock-and-sulk') => startBattle(index.encounter(enc), gateParty(index, level, a, b), index, 'k');
  const unit = (s: BattleState, uid: string): Unit => s.units.find((u) => u.uid === uid)!;
  const use = (s: BattleState) => Object.fromEntries(Object.entries(baselinePlans(s, index, 'k')).map(([uid, a]) => [uid, a.use]));

  it('1: splices when the Tether is there', () => {
    const s = { ...start('breakwater', 'whipcord'), round: 2, tether: 3 };
    expect(baselinePlans(s, index, 'k')).toMatchObject({ a: { use: 'splice', splice: 'open' }, b: { use: 'splice', splice: 'finish' } });
    expect(use({ ...s, round: 1 }).a).not.toBe('splice');
  });
  it('2: rallies a partner who sat down', () => {
    const s = start('breakwater', 'whipcord');
    Object.assign(unit(s, 'b'), { hp: 0, frazzled: true });
    expect(use(s).a).toBe('rally');
  });
  it('3: protects when low, but not twice running', () => {
    const s = start('kelpwright', 'whipcord');
    unit(s, 'a').hp = Math.floor(unit(s, 'a').maxHp / 4);
    expect(use(s).a).toBe('kw-slow-brew');
    unit(s, 'a').mem.lastUse = 'kw-slow-brew';
    expect(use(s).a).not.toBe('kw-slow-brew');
    unit(s, 'a').mem = {};
    unit(s, 'a').focus = 0;
    expect(use(s).a).toBe('guard');
  });
  it('4: unties a Knot it can untie', () => {
    let s = start('breakwater', 'lightkeeper', 5, 'fx0-the-muddle');
    for (let i = 0; i < 6 && !s.knots.length; i++) s = resolveRound(s, baselinePlans(s, index, 'k'), index, 'k').state;
    expect(s.knots.length).toBeGreaterThan(0);
    s.tether = 0;
    for (const u of s.units) if (u.side === 'hero') Object.assign(u, { hp: u.maxHp, focus: 3, statuses: [] });
    const plan = baselinePlans(s, index, 'k');
    const marks = (a: Action | undefined) => index.skill(a!.use).effects.some((e) => e.op === 'mark' || e.op === 'untie');
    expect(plan.a!.targets).toContain('s0');
    expect(marks(plan.a)).toBe(true);
  });
  it('5: cashes the partner\'s mark, also one that lands this round', () => {
    const s = start('lightkeeper', 'whipcord');
    unit(s, 'f0').marks = [{ id: 'lit', turns: 2, by: 'a' }];
    expect(baselinePlans(s, index, 'k').b).toEqual({ use: 'wc-wring-out', targets: ['f0'] });
    unit(s, 'f0').marks = [];
    const both = baselinePlans(s, index, 'k');
    expect(both.a!.use).toBe('lk-shine-a-light');
    expect(both.b).toEqual({ use: 'wc-wring-out', targets: both.a!.targets });
  });
  it('6: sets up a mark the partner can use, on the least tangled one', () => {
    const s = start('breakwater', 'lightkeeper');
    const least = s.units.filter((u) => u.side === 'foe').reduce((x, y) => (y.hp < x.hp ? y : x)).uid;
    expect(baselinePlans(s, index, 'k').a).toEqual({ use: 'bw-slosh', targets: [least] });
  });
  it('7 and 8: spends what it has, then falls back to the basic move', () => {
    const s = start('breakwater', 'breakwater');
    for (const u of s.units) if (u.side === 'foe') u.marks = (['soaked', 'listening'] as const).map((id) => ({ id, turns: 2, by: 'x' }));
    expect(use(s).a).toBe('bw-shoulder-the-swell');
    for (const u of s.units) u.focus = 0;
    expect(use(s)).toEqual({ a: 'basic', b: 'basic' });
  });
  it('corners the one that would wander off, together', () => {
    const s = start('breakwater', 'whipcord');
    const sock = s.units.find((u) => u.defId === 'le-odd-sock')!.uid;
    const plan = baselinePlans(s, index, 'k');
    expect([plan.a!.targets, plan.b!.targets]).toEqual([[sock], [sock]]);
  });
});

describe('a hero nobody wrote orders for', () => {
  it('leaves Fray good company at a Snarl, in either seat', () => {
    const def = index.encounter('fx0-the-muddle');
    let settled = 0;
    for (const [a, b] of PAIRS) for (const seat of ['a', 'b'] as const) {
      const orders = defaultOrders(index, seat === 'a' ? a : b, def.level);
      let s = startBattle(def, gateParty(index, def.level, a, b), index, 'fray');
      while (!s.outcome) {
        const plans = baselinePlans(s, index, 'fray');
        // Fray never opens a Splice; without a partner to hand one to, the other hero plays on as usual.
        if (plans[seat]!.use === 'splice') Object.assign(plans, baselinePlans({ ...s, tether: 0 }, index, 'fray'));
        plans[seat] = echoAction(s, seat, orders, index, 'fray').action;
        s = resolveRound(s, plans, index, 'fray').state;
      }
      if (s.outcome === 'settled') settled++;
    }
    // 37 of 42 when this was written; with an always-rule in the default orders it was about half.
    expect(settled).toBeGreaterThanOrEqual(30);
  });
  it.each([1, 3, 12])('gets through a whole untangling at level %i without an illegal action', (level) => {
    for (const calling of CALLINGS) {
      const party = gateParty(index, level, calling, calling === 'rigger' ? 'breakwater' : 'rigger');
      let s = startBattle(index.encounter('fx0-two-threads'), party, index, 'echo', { level });
      const orders = defaultOrders(index, calling, level);
      for (let round = 0; !s.outcome; round++) {
        expect(round).toBeLessThan(40);
        const { action } = echoAction(s, 'a', orders, index, 'echo');
        if (!s.units.find((u) => u.uid === 'a')!.frazzled) expect(isLegal(s, 'a', action, index), `${calling} ${JSON.stringify(action)}`).toBe(true);
        s = resolveRound(s, { ...baselinePlans(s, index, 'echo'), a: action }, index, 'echo').state;
      }
      expect(s.outcome).toBe('settled');
    }
  });
});
