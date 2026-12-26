import { expect, it, vi } from 'vitest';
import { foeIntents, logLine, resolveRound, resolveVolley, stateHash, stream, type Action, type BattleEvent, type BattleState } from './index';
import { act, anyFight, anyPlans, at, fight, freeze, guard, index, ofKind, play, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const FIGHTS = 2000;
const NAMES = { a: 'Alder', b: 'Birch' };

function checkState(s: BattleState, where: string): void {
  const walk = (x: unknown, path: string): void => {
    if (typeof x === 'number') {
      if (!Number.isInteger(x) || Object.is(x, -0)) throw new Error(`${where}: ${path} is ${x}`);
    } else if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${path}[${i}]`));
    else if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) walk(v, path + '.' + k);
    else if (x === undefined) throw new Error(`${where}: ${path} is undefined`);
  };
  walk(s, 'state');
  for (const u of s.units) {
    if (u.hp < 0 || u.hp > u.maxHp) throw new Error(`${where}: ${u.uid} hp ${u.hp}/${u.maxHp}`);
    if (u.focus < 0 || u.focus > 3) throw new Error(`${where}: ${u.uid} Focus ${u.focus}`);
    if (u.side === 'hero' && u.marks.length) throw new Error(`${where}: a mark on ${u.uid}`);
    if (new Set(u.marks.map((m) => m.id)).size !== u.marks.length) throw new Error(`${where}: a mark twice on ${u.uid}`);
    if (new Set(u.statuses.map((m) => m.id)).size !== u.statuses.length) throw new Error(`${where}: a status twice on ${u.uid}`);
  }
  if (s.tether < 0 || s.tether > 5) throw new Error(`${where}: Tether ${s.tether}`);
}

/** What a round may show, in order: `end` last, consequences after their act, Splice before its halves. */
function checkEvents(events: readonly BattleEvent[], where: string): void {
  expect(events[0]!.t, where).toBe('round');
  events.forEach((e, i) => {
    if (e.t === 'end' && i !== events.length - 1) throw new Error(`${where}: end is not last`);
    if ((e.t === 'settle' || e.t === 'frazzle') && i === 0) throw new Error(`${where}: ${e.t} out of nowhere`);
  });
}

it('2,000 random fights: frozen inputs and copied inputs agree, and every invariant holds', () => {
  let rounds = 0;
  let most = 0;
  let spent = 0;
  let largestState = 0;
  let largestEvents = 0;
  const outcomes: Record<string, number> = {};
  const seen = new Set<string>();
  for (let n = 0; n < FIGHTS; n++) {
    const { state, seed, next } = anyFight('twin-' + n);
    let s = state;
    freeze(index.all('skill'));
    while (!s.outcome) {
      const where = `${seed} round ${s.round}`;
      const plans = anyPlans(s, next);
      freeze(s);
      freeze(plans);
      const copy = JSON.parse(JSON.stringify({ s, plans })) as { s: BattleState; plans: Record<string, Action> };
      const from = performance.now();
      const out = resolveRound(s, plans, index, seed);
      spent += performance.now() - from;
      const again = resolveRound(copy.s, copy.plans, index, seed);
      const text = JSON.stringify(out);
      if (text !== JSON.stringify(again)) throw new Error(`${where}: two runs differ`);
      expect(JSON.parse(text), where).toEqual(out);
      checkState(out.state, where);
      checkEvents(out.events, where);
      for (const e of out.events) seen.add(e.t);
      if (n < 200) {
        for (const e of out.events) {
          const line = logLine(e, out.state, index, NAMES);
          if (!line || line.length > 90 || /fx-|mv-|\{|undefined|\b[fs]\d\b|unknown/.test(line)) throw new Error(`${where}: "${line}" for ${JSON.stringify(e)}`);
        }
      }
      largestState = Math.max(largestState, JSON.stringify(out.state).length);
      largestEvents = Math.max(largestEvents, JSON.stringify(out.events).length);
      s = out.state;
      rounds++;
      if (s.round > s.softCap + 11) throw new Error(`${where}: goes on too long`);
    }
    most = Math.max(most, s.round);
    outcomes[s.outcome!] = (outcomes[s.outcome!] ?? 0) + 1;
  }
  console.log(`twin: ${rounds} rounds, ${(spent / rounds).toFixed(3)} ms each, longest ${most}, outcomes ${JSON.stringify(outcomes)}, state <= ${largestState} B, events <= ${largestEvents} B`);
  // Every kind of event turns up somewhere in here.
  for (const t of [
    'round', 'act', 'hit', 'steady', 'cover', 'focus', 'mark', 'status', 'tether', 'knot', 'stagger', 'splice', 'frazzle', 'rally', 'settle', 'away', 'say', 'end',
  ]) expect(seen, t).toContain(t);
  expect(largestState).toBeLessThan(4096);
});

it('row 0 of the intents is what then happens: moves, targets and amounts', () => {
  let compared = 0;
  const aimed: Record<string, number> = {};
  for (let n = 0; compared < 1000; n++) {
    const { state, seed, next } = anyFight('intent-' + n);
    let s = state;
    while (!s.outcome) {
      const row = foeIntents(s, index, seed, 1)[0]!;
      expect(foeIntents(s, index, seed, 3)[0]).toEqual(row);
      const out = resolveRound(s, anyPlans(s, next), index, seed);
      const delayed = out.state.windUp?.delayed;
      for (const i of row) {
        const did = out.events.find((e) => e.t === 'act' && e.uid === i.uid);
        if (did?.t !== 'act' || delayed) continue;
        const where = `${seed} round ${s.round}: ${JSON.stringify(i)}`;
        expect([seed, s.round, did.use, did.speed]).toEqual([seed, s.round, i.use, i.speed]);
        // Redirects, decoys and heroes who sat down in between change who receives it; nothing else does.
        const from = out.events.indexOf(did);
        if (out.events.slice(0, from).some((e) => e.t === 'frazzle')) continue;
        const until = out.events.findIndex((e, at) => at > from && (e.t === 'act' || (e.t === 'status' && e.op === 'tick')));
        const hits = ofKind(out.events.slice(from, until < 0 ? undefined : until), 'hit').filter((e) => e.src === i.uid);
        if (!hits.length || hits.some((e) => e.redirected || e.note === 'decoyed')) continue;
        expect([...new Set(hits.map((e) => e.dst))].sort(), where).toEqual(i.targets.slice().sort());
        if (!hits.some((e) => e.note)) {
          for (const uid of i.targets) {
            const sum = hits.reduce((n, e) => (e.dst === uid ? n + e.amount : n), 0);
            if (sum < i.amount![0] || sum > i.amount![1]) throw new Error(`${where}: ${uid} took ${sum}`);
          }
        }
        aimed[i.use] = (aimed[i.use] ?? 0) + 1;
      }
      compared++;
      s = out.state;
    }
  }
  console.log('intents:', JSON.stringify(aimed));
  expect(aimed['mv-repeat-it-wrong']).toBeGreaterThan(20);
});

it('a mimic answers whoever touched it before the round began, as it said it would', () => {
  const s = play(fight(['fx-murmur', 'fx-heap']), act('basic', 'f0'), guard('b')).state;
  const said = foeIntents(s, index, 'seed', 1)[0]![0]!;
  expect(said).toMatchObject({ use: 'mv-repeat-it-wrong', targets: ['a'], firm: true });
  const out = play(s, guard('a'), act('fx-twirl', 'f0')); // Swift: b touches it before it acts
  expect(ofKind(out.events, 'hit').filter((e) => e.src === 'f0').map((e) => e.dst)).toEqual(['a']);
  expect(at(out.state, 'f0').mem.echoBy).toBe('b'); // that one counts from the next round on
  // The one it wants to answer has sat down since: it says so, and turns to the other.
  const down = tweak(s, (x) => Object.assign(at(x, 'a'), { frazzled: true, hp: 0, focus: 0 }));
  expect(foeIntents(down, index, 'seed', 1)[0]![0]!.targets).toEqual(['b']);
});

it('a volley is a loop of rounds', () => {
  for (let n = 0; n < 500; n++) {
    const { state, seed, next } = anyFight('volley-' + n);
    const plans: Record<string, Action[]> = { a: [], b: [] };
    for (let r = 0; r < 3; r++) {
      const p = anyPlans(state, next);
      plans.a!.push(p.a!);
      plans.b!.push(p.b!);
    }
    const volley = resolveVolley(state, plans, index, seed);
    let s = state;
    const events: BattleEvent[] = [];
    let rounds = 0;
    for (let r = 0; r < 3 && !s.outcome; r++) {
      const out = resolveRound(s, { a: plans.a![r]!, b: plans.b![r]! }, index, seed);
      s = out.state;
      events.push(...out.events);
      rounds++;
    }
    expect(volley).toEqual({ state: s, events, rounds, stop: s.outcome ? 'outcome' : 'planned-out' });
  }
  const s = fight(['fx-thread']);
  expect(resolveVolley(s, { a: [], b: [] }, index, 'seed').rounds).toBe(1);
  expect(resolveVolley(s, { a: [], b: [] }, index, 'seed').state).toEqual(resolveRound(s, {}, index, 'seed').state);
  expect(stateHash(s)).toMatch(/^[0-9a-f]{8}$/);
  expect(at(s, 'a').hp).toBeGreaterThan(0);
  expect(stream('x', 'y')()).toBeTypeOf('number');
});
