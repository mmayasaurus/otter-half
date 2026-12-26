/// <reference types="node" />
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  buildIndex, echoAction, legalActions, resolveRound, startBattle, stateHash, type Action, type BattleEvent, type BattleState, type EncounterDef, type Id, type PartySnapshot,
} from './index';
import { fixtures } from './fixtures';
import { act, at, guard, partyOf, type PartyOpts } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

/**
 * Recorded fights. They are rewritten only with RPG_GOLDEN_WRITE=1, and only together with a bump of ENGINE_V:
 *   RPG_GOLDEN_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-engine/golden.test.ts
 */
interface Recording {
  seedKey: string; encId: Id; conditions: Id[]; party: PartySnapshot; plans: Record<string, Action>[]; hashes: string[];
  /** What each round changed, by path, so that a mismatch can say where. The first entry is the whole opening state. */
  changes: Record<string, unknown>[];
}
type Planner = (s: BattleState) => Record<string, Action>;

const band = { settledPct: [0, 100] as [number, number], rounds: [1, 30] as [number, number] };
const enc = (id: Id, level: number, foes: Id[], snarl?: Id): EncounterDef => ({ id, level, foes, band, ...(snarl !== undefined && { snarl }) });
const EXTRA = [
  enc('gx-loop', 8, ['fx-loop', 'fx-thread']), enc('gx-sock', 8, ['fx-sock', 'fx-heap']), enc('gx-murmur', 8, ['fx-murmur', 'fx-thread']), enc('gx-gloom', 8, ['fx-gloom', 'fx-heap']),
  enc('gx-limpet', 8, ['fx-limpet', 'fx-grudge']), enc('gx-later', 8, ['fx-later', 'fx-heap']), enc('gx-rerun', 8, ['fx-rerun', 'fx-heap']), enc('gx-ticker', 8, ['fx-ticker', 'fx-heap']),
  enc('gx-steep', 16, ['fx-grudge', 'fx-wisp', 'fx-wisp']), enc('gx-pair', 8, ['fx-grudge', 'fx-heap']), enc('gx-wisps', 9, ['fx-wisp', 'fx-thread', 'fx-grudge']),
];
const index = buildIndex(fixtures.core, [{ ...fixtures.chapter, encounters: [...fixtures.chapter.encounters, ...EXTRA] }]);

/** Fray's judgment, played as if by hand, with the odd Splice. */
const byHand = (seed: string): Planner => (s) => {
  const strip = ({ fray: _f, rule: _r, ...a }: Action): Action => a;
  const a = strip(echoAction(s, 'a', fixtures.orders, index, seed).action);
  const b = strip(echoAction(s, 'b', fixtures.orders, index, seed, { partnerAction: a }).action);
  return { a, b };
};
const withSplice = (seed: string): Planner => (s) => {
  const plain = byHand(seed)(s);
  const can = (uid: string): Action['targets'] | undefined => legalActions(s, uid, index).find((o) => o.use === 'splice' && o.splice === (uid === 'a' ? 'open' : 'finish') && !o.disabled)?.targetChoices[0];
  const [a, b] = [can('a'), can('b')];
  if (!a || !b) return plain;
  return { a: { use: 'splice', splice: 'open', targets: a, orElse: plain.a! }, b: { use: 'splice', splice: 'finish', targets: b, orElse: plain.b! } };
};
const stubborn: Planner = (s) => ({ a: act('basic', 'f0'), b: s.round % 2 ? act('fx-twirl', 'f0') : act('basic', 'f1') });
/** Keeps reaching for the same one; helps the partner up. */
const rallying = (seed: string): Planner => (s) => {
  if (at(s, 'b').frazzled) return { a: act('rally', 'b') };
  if (at(s, 'a').frazzled) return { b: act('rally', 'a') };
  return byHand(seed)(s);
};
/** Lets the first one be for `n` rounds, to see what it does with them; then settles things. */
const patient = (seed: string, n: number): Planner => (s) => (s.round <= n ? { a: guard('a'), b: s.round === 1 ? act('basic', 'f1') : guard('b') } : byHand(seed)(s));

/** One hero loosens the first one by half, then leaves it be for two rounds, so that it gets to tie its loop. */
const chip: Planner = (s) => ({ a: guard('a'), b: act('basic', s.round < 3 || s.round > 4 ? (at(s, 'f0').settled ? 'f1' : 'f0') : 'f1') });

const FIGHTS: Record<string, { encId: Id; party: PartySnapshot; plan: Planner; conditions?: Id[] }> = Object.fromEntries(
  ([
    ['loop', 'gx-loop', ['breakwater', 'whipcord'], {}, chip],
    ['sock', 'gx-sock', ['weatherhand', 'kelpwright'], {}, patient('sock', 4)],
    ['murmur', 'gx-murmur', ['lightkeeper', 'rigger'], {}, byHand('murmur')],
    ['gloom', 'gx-gloom', ['breakwater', 'lightkeeper'], {}, patient('gloom', 2)],
    ['limpet', 'gx-limpet', ['whipcord', 'weatherhand'], {}, byHand('limpet')],
    ['later', 'gx-later', ['kelpwright', 'rigger'], {}, byHand('later')],
    ['rerun', 'gx-rerun', ['breakwater', 'whipcord'], {}, stubborn],
    ['ticker', 'gx-ticker', ['rigger', 'rigger'], {}, patient('ticker', 3)],
    ['snarl', 'fx-the-muddle', ['weatherhand', 'whipcord'], {}, byHand('snarl')],
    ['snarl-knottier', 'fx-the-muddle', ['breakwater', 'kelpwright'], { level: 9, tuning: 'knottier' }, withSplice('snarl-knottier')],
    ['splice', 'gx-pair', ['breakwater', 'whipcord'], { tether: 3 }, withSplice('splice')],
    ['rally', 'gx-wisps', ['whipcord', 'rigger'], { level: 7, tuning: 'knottier' }, rallying('rally')],
    ['reversed', 'fx-mixed-bag', ['weatherhand', 'lightkeeper'], { level: 6 }, byHand('reversed'), ['fx-slack-water', 'fx-good-company']],
    ['regroup', 'gx-steep', ['breakwater', 'breakwater'], { level: 4, tuning: 'knottier' }, byHand('regroup')],
  ] as [string, Id, [Parameters<typeof partyOf>[0], Parameters<typeof partyOf>[1]], PartyOpts, Planner, Id[]?][])
    .map(([name, encId, [a, b], o, plan, conditions]) => [name, { encId, party: partyOf(a, b, o), plan, ...(conditions && { conditions }) }]),
);

/** A state as `path -> value`, in one fixed order. */
function flat(x: unknown, path = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (typeof x === 'object' && x !== null && Object.keys(x).length) for (const [k, v] of Object.entries(x)) flat(v, path ? `${path}.${k}` : k, out);
  else out[path] = x;
  return out;
}
function changed(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(after)) if (JSON.stringify(before[k]) !== JSON.stringify(v)) out[k] = v;
  const gone = Object.keys(before).filter((k) => !(k in after));
  return gone.length ? { ...out, '-': gone } : out;
}
function applied(before: Record<string, unknown>, change: Record<string, unknown>): Record<string, unknown> {
  const { '-': gone, ...set } = change;
  const out = { ...before, ...set };
  for (const k of (gone as string[] | undefined) ?? []) delete out[k];
  return out;
}

const startOf = (r: Pick<Recording, 'encId' | 'party' | 'seedKey' | 'conditions'>): BattleState =>
  startBattle(index.encounter(r.encId), r.party, index, r.seedKey, { conditionIds: r.conditions });

function record(name: string): Recording {
  const { encId, party, plan, conditions = [] } = FIGHTS[name]!;
  const seedKey = 'golden-' + name;
  let s = startOf({ encId, party, seedKey, conditions });
  let last = flat(s);
  const out: Recording = { seedKey, encId, conditions, party, plans: [], hashes: [stateHash(s)], changes: [last] };
  while (!s.outcome && out.plans.length < 40) {
    const plans = plan(s);
    s = resolveRound(s, plans, index, seedKey).state;
    const now = flat(s);
    out.plans.push(plans);
    out.hashes.push(stateHash(s));
    out.changes.push(changed(last, now));
    last = now;
  }
  return out;
}

const compact = (r: Recording): string =>
  `{\n${(Object.entries(r) as [string, unknown][]).map(([k, v]) => `"${k}": ${Array.isArray(v) && v.length ? `[\n${v.map((x) => JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n')}\n}\n`;

const dir = fileURLToPath(new URL('./golden/', import.meta.url));
if (process.env.RPG_GOLDEN_WRITE === '1') {
  mkdirSync(dir, { recursive: true });
  for (const name of Object.keys(FIGHTS)) writeFileSync(`${dir}${name}.json`, compact(record(name)));
}
const recordings: Record<string, Recording> = Object.fromEntries(readdirSync(dir).map((f) => [f.slice(0, -'.json'.length), JSON.parse(readFileSync(dir + f, 'utf8')) as Recording]));

/** Plays a recording again; throws with the fight, the round and the first path that differs. */
function replay(name: string, r: Recording): { events: BattleEvent[]; states: BattleState[] } {
  const events: BattleEvent[] = [];
  let s = startOf(r);
  let want: Record<string, unknown> = {};
  const states = [s];
  const check = (round: number): void => {
    want = applied(want, r.changes[round]!);
    if (stateHash(s) === r.hashes[round]) return;
    const got = flat(s);
    const path = [...new Set([...Object.keys(want), ...Object.keys(got)])].find((k) => JSON.stringify(want[k]) !== JSON.stringify(got[k])) ?? '(the hash itself)';
    throw new Error(`${name}, ${round ? 'after round ' + round : 'at the start'}: ${path} is ${JSON.stringify(got[path])}, was ${JSON.stringify(want[path])}`);
  };
  check(0);
  r.plans.forEach((plans, i) => {
    const out = resolveRound(s, plans, index, r.seedKey);
    s = out.state;
    states.push(s);
    events.push(...out.events);
    check(i + 1);
  });
  return { events, states };
}

describe('recorded fights', () => {
  it('are all there', () => {
    expect(Object.keys(recordings).sort()).toEqual(Object.keys(FIGHTS).sort());
    expect(Object.keys(recordings).length).toBeGreaterThanOrEqual(12);
  });

  it.each(Object.keys(recordings).sort())('%s', (name) => {
    const { states } = replay(name, recordings[name]!);
    expect(states.at(-1)!.outcome).toBeDefined();
  });

  it('between them show everything they are kept for', () => {
    const all = Object.fromEntries(Object.entries(recordings).map(([name, r]) => [name, replay(name, r)]));
    const has = (name: string, test: (e: BattleEvent) => boolean): boolean => all[name]!.events.some(test);
    const used = (name: string, use: Id): boolean => has(name, (e) => e.t === 'act' && e.use === use);
    expect({
      loop: has('loop', (e) => e.t === 'status' && e.id === 'in-a-loop' && e.op === 'add'),
      sock: has('sock', (e) => e.t === 'away'),
      murmur: all.murmur!.states.some((s) => s.units.some((u) => u.mem.echoBy !== undefined)),
      gloom: has('gloom', (e) => e.t === 'status' && e.dst === 'field' && e.op === 'add'),
      limpet: has('limpet', (e) => e.t === 'status' && e.id === 'clung' && e.op === 'add'),
      later: all.later!.states.some((s) => s.held !== undefined) && has('later', (e) => e.t === 'act' && e.held === true),
      rerun: has('rerun', (e) => e.t === 'hit' && e.note === 'no-grip'),
      ticker: used('ticker', 'mv-commotion'),
      phases: [...new Set(all.snarl!.states.map((s) => s.phase))].length,
      windUp: all.snarl!.states.some((s) => s.windUp !== undefined) && has('snarl', (e) => e.t === 'knot' && e.op === 'untie'),
      splice: has('splice', (e) => e.t === 'splice'),
      rally: has('rally', (e) => e.t === 'rally'),
      reversed: recordings.reversed!.plans.length >= 2 && recordings.reversed!.conditions.includes('fx-slack-water'),
      regroup: all.regroup!.states.at(-1)!.outcome,
    }).toEqual({
      loop: true, sock: true, murmur: true, gloom: true, limpet: true, later: true, rerun: true, ticker: true, phases: 3, windUp: true, splice: true, rally: true, reversed: true, regroup: 'regroup',
    });
  });

  it('a difference is named by fight, round and path', () => {
    const r = structuredClone(recordings.splice!);
    r.hashes[1] = 'other';
    r.changes[1]!['units.0.hp'] = -7;
    expect(() => replay('splice', r)).toThrow(/^splice, after round 1: units\.0\.hp is \d+, was -7$/);
  });
});
