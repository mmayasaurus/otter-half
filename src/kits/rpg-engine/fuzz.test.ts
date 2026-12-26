import { expect, it, vi } from 'vitest';
import {
  buildIndex, echoAction, foeIntents, isLegal, legalActions, logLine, previewAction, resolveRound, resolveTimed, resolveVolley, rollLoot, stream, streamInt,
  type Action, type BattleState, type ContentIndex, type StandingOrders,
} from './index';
import { fixtures } from './fixtures';
import { anyFight, anyPlans, index } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

/** Nonsense a broken client, an old save or a newer pack could hand over. */
it('2,000 rounds of garbage never throw and never leave the legal range', () => {
  const { core, chapter } = fixtures;
  const thin = (drop: string): ContentIndex =>
    buildIndex({ ...core, [drop]: (core[drop] as unknown[]).filter((_, i) => i % 2) }, [chapter]);
  const indexes = [index, thin('skills'), thin('moves'), thin('statuses'), thin('weathers'), thin('spliceHalves'), thin('looseEnds'), thin('callings'),
    buildIndex({ ...core, skills: [], moves: [], statuses: [], weathers: [], looseEnds: [], marks: [] }, [chapter]),
    buildIndex({ ...core, skills: core.skills.map((d) => ({ ...d, effects: [{ op: 'sing' }, null, { op: 'if', cond: { k: 'x' } }, ...d.effects] as never })) }, [chapter])];
  const junk: unknown[] = [undefined, null, {}, { use: 7 }, { use: 'basic' }, { use: 'basic', targets: 'f0' }, { use: 'splice', splice: 'sideways', targets: [] },
    { use: 'fx-douse', targets: ['zz', null] }, { use: 'rally', targets: ['a', 'b'] }, { use: '__proto__', targets: [] }, { use: 'toString', targets: ['f0'], orElse: { use: 'constructor', targets: [] } },
    { use: 'fx-wring', targets: ['f0'], assistOf: 'm-z' }, { use: 'splice', splice: 'open', targets: ['a'], orElse: { use: 'splice', targets: [] } }];
  let rounds = 0;
  for (let n = 0; rounds < 2000; n++) {
    const { state, seed, next } = anyFight('fuzz-' + n);
    const c = indexes[n % indexes.length]!;
    let s: BattleState = structuredClone(state);
    for (let r = 0; r < 12 && !s.outcome; r++) {
      const any = (): Action => junk[streamInt(next, junk.length)] as Action;
      const legal = anyPlans(s, next);
      const plans = streamInt(next, 3) ? { a: any(), b: streamInt(next, 2) ? any() : legal.b! } : streamInt(next, 2) ? { zz: any() } : legal;
      if (streamInt(next, 4) === 0) {
        s = structuredClone(s);
        const u = s.units[streamInt(next, s.units.length)]!;
        const breaks: (() => void)[] = [
          () => void (u.hp = -50), () => void (u.hp = 1e9), () => void (u.focus = 99), () => void (s.tether = -3), () => void (u.statuses = null as never),
          () => void u.statuses.push({ id: 'nothing-real', turns: 2, stacks: 1, by: 'zz' }), () => void u.marks.push({ id: 'sticky' as 'lit', turns: 2, by: 'zz' }),
          () => void (s.weather = 'raining-frogs'), () => void (s.windUp = { foe: 'zz', lands: s.round, effectId: 'x' }), () => void (s.held = [{ uid: 'zz', action: legal.a!, from: 1 }]),
          () => void (u.mods = [{ k: 'sparkle' } as never]), () => void (s.rules = [{ k: 'sparkle' } as never]), () => void (u.mem = undefined as never), () => void (s.phase = 40),
        ];
        breaks[streamInt(next, breaks.length)]!();
      }
      const where = `${seed} round ${s.round}`;
      const before = JSON.stringify(s);
      const text = (x: unknown): string => JSON.stringify(x) ?? 'nothing';
      try {
        for (const uid of ['a', 'b', 'f0', 'zz']) {
          legalActions(s, uid, c);
          for (const p of Object.values(plans)) {
            isLegal(s, uid, p, c);
            previewAction(s, uid, p, c);
          }
          echoAction(s, uid, (streamInt(next, 2) ? fixtures.orders : { stance: 'odd', rules: [null] }) as StandingOrders, c, seed, { partnerAction: any() });
        }
        foeIntents(s, c, seed, 3);
        resolveVolley(s, { a: [any()], b: [any(), any()] }, c, seed);
        const out = resolveRound(s, plans, c, seed);
        for (const e of out.events) if (!logLine(e, out.state, c, {})) throw new Error('an empty line for ' + text(e));
        for (const u of out.state.units) {
          if (!(u.hp >= 0 && u.hp <= u.maxHp && u.focus >= 0 && u.focus <= 3)) throw new Error(`${u.uid}: ${u.hp}/${u.maxHp}, Focus ${u.focus}`);
        }
        expect(JSON.stringify(s)).toBe(before);
        expect(JSON.parse(JSON.stringify(out))).toEqual(out);
        s = out.state;
      } catch (e) {
        throw new Error(`${where}: ${(e as Error).stack}\nplans ${text(plans)}`, { cause: e });
      }
      rounds++;
    }
  }
  expect(rounds).toBeGreaterThanOrEqual(2000);
});

it('loot and timers take garbage too', () => {
  const next = stream('fuzz', 'loot');
  for (let n = 0; n < 200; n++) {
    const tableId = ['fx-loot-node', 'nope', 'fx-loot-mixed', ''][streamInt(next, 4)]!;
    expect(() => rollLoot({ tableId, level: [Number.NaN, -3, 99, 5][streamInt(next, 4)]!, heroes: fixtures.party.heroes.map((h) => h.build).slice(0, n % 3), pity: {}, seed: 's', key: 'k' + n }, index)).not.toThrow();
  }
  for (const payload of [undefined, null, 4, {}, { errandId: 5 }, { errandId: 'gone' }, { errandId: 'er-fx', bonusRolls: 'many', level: null }]) {
    const t = { kind: 'errand', startedAt: 0, durationMs: 10, seedKey: 's', payload };
    expect(resolveTimed(t, 20, index).done).toBe(true);
    expect(resolveTimed(t, 5, index).done).toBe(false);
  }
});
