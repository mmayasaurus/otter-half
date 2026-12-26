import { expect, it, vi } from 'vitest';
import { echoAction, foeIntents, isLegal, legalActions, resolveRound, stanceRules, startBattle, type Action, type BattleState, type Signal, type StandingOrders } from './index';
import { fixtures } from './fixtures';
import { act, anyAction, anyFight, at, fight, index, PAIRS, partyOf, playOut, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const STANCES = ['bold', 'steady', 'careful'] as const;
const plain = (stance: StandingOrders['stance']): StandingOrders => ({ stance, rules: [] });

/** What a sensible person does: cash first, then set up, untie when a Knot shows. That is the Steady stance. */
const settledShare = (encounter: string, level: number, seeds: number): { share: number; median: number } => {
  let settled = 0;
  const rounds: number[] = [];
  for (let n = 0; n < seeds; n++) {
    const pair = PAIRS[n % PAIRS.length]!;
    const s = startBattle(index.encounter(encounter), partyOf(pair[0], pair[1], { level }), index, 'fray-' + n, { level });
    const end = playOut(s, 'fray-' + n, [plain('steady'), plain(STANCES[n % 3]!)]);
    if (end.outcome === 'settled') settled++;
    rounds.push(end.round);
  }
  rounds.sort((a, b) => a - b);
  return { share: Math.floor((settled * 100) / seeds), median: rounds[seeds >> 1]! };
};

it('an evening with Fray against an old grudge goes well', () => {
  const grudge = settledShare('fx-old-grudge', 8, 300);
  const table = [
    ['fx-two-threads', 1], ['fx-two-threads', 8], ['fx-mixed-bag', 8], ['fx-old-grudge', 20], ['fx-the-muddle', 8], ['fx-the-muddle', 20],
  ] as const;
  console.log('fray:', JSON.stringify({ grudge, ...Object.fromEntries(table.map(([e, l]) => [`${e}@${l}`, settledShare(e, l, 63)])) }));
  expect(grudge.share).toBeGreaterThanOrEqual(80);
});

it('is always legal, finishes a Splice, never opens one, and does not sit behind a Guard', () => {
  const signals: Signal[] = ['setting-up', 'cover-me', 'going-big', 'your-call', 'untying', 'saving-up'];
  for (let n = 0; n < 600; n++) {
    const { state, seed, next } = anyFight('echo-' + n);
    let s = state;
    const orders = plain(STANCES[n % 3]!);
    let lastWasGuard = false;
    while (!s.outcome) {
      const mine = anyAction(s, 'a', next);
      const echo = echoAction(s, 'b', orders, index, seed, { partnerAction: mine, partnerSignal: signals[n % 6]! });
      if (!isLegal(s, 'b', echo.action, index)) throw new Error(`${seed} round ${s.round}: ${JSON.stringify(echo)}`);
      expect(echo.action.fray).toBe(true);
      if (echo.action.use === 'splice') {
        expect(echo).toMatchObject({ why: 'splice', action: { splice: 'finish' } });
        expect(mine.splice).toBe('open');
      } else if (mine.splice === 'open' && legalActions(s, 'b', index).some((o) => o.splice === 'finish' && !o.disabled)) {
        throw new Error(`${seed}: an open Splice was left hanging`);
      }
      // Tied in a loop after a Guard, or held by the only one left, there is nothing else to do.
      const choice = legalActions(s, 'b', index).some((o) => !o.disabled && o.use !== 'guard' && o.use !== 'splice');
      const guards = echo.action.use === 'guard' && choice;
      if (guards && lastWasGuard) throw new Error(`${seed} round ${s.round}: guards twice in a row`);
      lastWasGuard = guards;
      s = resolveRound(s, { a: mine, b: echo.action }, index, seed).state;
    }
  }
});

it('follows Standing Orders before the stance, and says which', () => {
  const s = tweak(fight(['fx-thread', 'fx-thread']), (x) => {
    x.units[3]!.marks = [{ id: 'soaked', turns: 2, by: 'a' }];
  });
  const out = echoAction(s, 'b', fixtures.orders, index, 'seed');
  expect(out).toEqual({ action: { use: 'fx-wring', targets: ['f1'], fray: true, rule: 0 }, ruleIndex: 0, why: 'rule' });
  const act1 = resolveRound(s, { a: act('guard', 'a'), b: out.action }, index, 'seed').events.find((e) => e.t === 'act' && e.uid === 'b');
  expect(act1).toMatchObject({ byRule: 0 });
  const none = echoAction(s, 'b', { stance: 'bold', rules: [{ when: { k: 'partnerSignal', signal: 'untying' }, use: 'guard', target: 'self' }] }, index, 'seed');
  expect(none.why).toBe('stance');
  expect(echoAction(s, 'b', { stance: 'bold', rules: [{ when: { k: 'partnerSignal', signal: 'untying' }, use: 'guard', target: 'self' }] }, index, 'seed', { partnerSignal: 'untying' }).why).toBe('rule');
});

it('sits still when Frazzled and rallies first when the partner is', () => {
  const s = tweak(fight(['fx-thread']), (x) => {
    at(x, 'a').hp = 0;
    at(x, 'a').frazzled = true;
  });
  expect(echoAction(s, 'a', plain('steady'), index, 'seed')).toEqual({ action: { use: 'guard', targets: ['a'], fray: true }, ruleIndex: null, why: 'stance' });
  for (const stance of STANCES) expect(echoAction(s, 'b', plain(stance), index, 'seed').action).toMatchObject({ use: 'rally', targets: ['a'] });
  expect(STANCES.map((x) => stanceRules(x).length)).toEqual([5, 7, 7]);
});

it('keeps to a loop when tied in one', () => {
  const s: BattleState = tweak(fight(['fx-thread']), (x) => {
    at(x, 'b').statuses = [{ id: 'in-a-loop', turns: 1, stacks: 1, by: 'f0' }];
    at(x, 'b').mem.lastUse = 'fx-soft-word';
  });
  const { action }: { action: Action } = echoAction(s, 'b', plain('steady'), index, 'seed');
  expect(action.use).toBe('fx-soft-word');
  expect(foeIntents(s, index, 'seed', 1)[0]).toHaveLength(1);
});
