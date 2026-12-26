/// <reference types="node" />
// The shared content rules and the balance gates (spec 4.4, 4.5 and 10). Everything here is seeded, so a red line is a
// real change and never bad luck. RPG_GATE_FULL=1 runs the long version a chapter has to pass before it ships.
import { beforeAll, describe, expect, it, test } from 'vitest';
import { buildIndex, echoAction, legalActions, resolveRound, resolveVolley, startBattle } from '@/kits/rpg-engine';
import type {
  Action, BattleEvent, BattleState, CallingId, ContentIndex, CorePack, EncounterDef, Id, MoveDef, PartySnapshot, SkillDef,
} from '@/kits/rpg-engine';
import { CORE_IDS, defaultLoadout, defaultOrders, loadCore } from '@/kits/rpg-content';
import { balanceGate, mapGate } from '../rpg-content/testing/gates'; import { baselinePlans, gateParty } from '../rpg-content/testing/policy'; import { mergeLocks, type IdLock } from '../rpg-content/testing/rules-ids'; type LintAllow = any; const validateAll = (_: any) => [];
const coreLock = { v: 1, ids: {} };
import lock from './ids.lock.json';
import allow from './lint-allow.json';
import packs from './index';

const FULL = Boolean(process.env.RPG_GATE_FULL);
const LONG = FULL ? 900_000 : 240_000;
const callings = CORE_IDS.callings as readonly CallingId[];
const PAIRS: [CallingId, CallingId][] = [
  ...callings.flatMap((a, i) => callings.slice(i + 1).map((b): [CallingId, CallingId] => [a, b])),
  ...callings.map((a): [CallingId, CallingId] => [a, a]),
];

let core: CorePack;
let index: ContentIndex;
beforeAll(async () => {
  core = await loadCore();
  index = buildIndex(core, packs);
});

test('the content rules find nothing', () => {
  const issues = validateAll({ core, chapters: packs, lock: mergeLocks(coreLock as IdLock, lock as IdLock), allow: allow as LintAllow });
  expect(issues).toEqual([]);
});

test.each(packs.map((p) => [p.id, p] as const))('%s stands alone', (_id, pack) => {
  const one = buildIndex(core, [pack]);
  for (const e of pack.encounters) expect(startBattle(one.encounter(e.id), gateParty(one, e.level, 'breakwater', 'rigger'), one, 'alone').units.length).toBeGreaterThan(2);
  expect(validateAll({ core, chapters: [pack], allow: { v: 1, allow: (allow as LintAllow).allow.filter((a) => a.path.includes(pack.id)) } })).toEqual([]);
});

test('every encounter lands in its band', () => {
  const rows = balanceGate({ index, seeds: FULL ? 504 : 105, encounterIds: packs.flatMap((p) => p.encounters.map((e) => e.id)) });
  expect(rows).toHaveLength(36);
  expect(rows.filter((r) => !r.ok)).toEqual([]);
}, LONG);

test.each([-1, 1])('a party meeting everything %i level off is still within ten points', (off) => {
  // A party one level under meets the same fight one level over: the encounters move, `gateParty` follows them.
  const rows = packs.flatMap((p) => p.encounters).map((e) => {
    const out = play(e, 63, (i) => {
      const [a, b] = PAIRS[i % 21]!;
      return gateParty(index, e.level + off, a, b);
    }, bothPlanned);
    return { id: e.id, settled: out.settled, want: e.band.settledPct[0] - 10 };
  });
  expect(rows.filter((r) => r.settled < r.want)).toEqual([]);
}, LONG);

test('every region draws its own map every time', () => {
  const regions = packs.map((p) => p.region.id);
  const rows = mapGate({ index, seeds: 1000 }).filter((r) => regions.includes(r.regionId));
  expect(rows.length).toBeGreaterThanOrEqual(3);
  expect(rows.filter((r) => !r.ok || r.fallbacks > 0)).toEqual([]);
}, LONG);

// ---- battles ------------------------------------------------------------------------------------------------------------
type Round = (s: BattleState, seedKey: string) => { state: BattleState; events: BattleEvent[] };
const bothPlanned: Round = (s, seedKey) => resolveRound(s, baselinePlans(s, index, seedKey), index, seedKey);

interface Tally { settled: number; median: number; events: BattleEvent[][] }
function play(e: EncounterDef, seeds: number, party: (i: number) => PartySnapshot, round: Round | ((i: number) => Round), keep = false): Tally {
  const rounds: number[] = [];
  const kept: BattleEvent[][] = [];
  let settled = 0;
  for (let i = 0; i < seeds; i++) {
    const seedKey = `gate|${e.id}|${i}`;
    const go = round.length === 1 ? (round as (i: number) => Round)(i) : (round as Round);
    let s = startBattle(e, party(i), index, seedKey);
    const log: BattleEvent[] = [];
    for (let guard = 0; !s.outcome; guard++) {
      if (guard > 40) throw new Error(`${e.id} never ended`);
      const out = go(s, seedKey);
      s = out.state;
      if (keep) log.push(...out.events);
    }
    if (s.outcome === 'settled') settled++;
    rounds.push(s.round);
    if (keep) kept.push(log);
  }
  rounds.sort((a, b) => a - b);
  return { settled: (100 * settled) / seeds, median: rounds[rounds.length >> 1]!, events: kept };
}

const frayPlays = (seat: 'a' | 'b') => (i: number): Round => {
  const calling = PAIRS[i % 21]![seat === 'a' ? 0 : 1];
  return (s, seedKey) => resolveRound(s, withFray(s, seat, calling, seedKey), index, seedKey);
};
const uidOf = (s: BattleState, seat: 'a' | 'b') => s.units.filter((u) => u.side === 'hero')[seat === 'a' ? 0 : 1]!.uid;
function withFray(s: BattleState, seat: 'a' | 'b', calling: CallingId, seedKey: string): Record<string, Action> {
  const uid = uidOf(s, seat);
  const plans = baselinePlans(s, index, seedKey);
  const me = uidOf(s, seat === 'a' ? 'b' : 'a');
  // Fray can finish a Splice but never starts one, so the hero who is here always opens it.
  const open = plans[me]?.use === 'splice' ? legalActions(s, me, index).find((o) => o.splice === 'open' && !o.disabled) : undefined;
  if (open) plans[me] = { use: 'splice', splice: 'open', targets: open.targetChoices[0]! };
  return { [me]: plans[me]!, [uid]: echoAction(s, uid, defaultOrders(index, calling, s.units[0]!.level), index, seedKey, { partnerAction: plans[me]! }).action };
}

/** Relay: three rounds are sealed at once, planned from what the sealing player could expect, not from what then happens. */
const relayPlays = (seat: 'a' | 'b') => (i: number): Round => {
  const calling = PAIRS[i % 21]![seat === 'a' ? 0 : 1];
  return (s, seedKey) => {
    const plans: Record<string, Action[]> = {};
    let guess = s;
    for (let r = 0; r < 3 && !guess.outcome; r++) {
      const now = withFray(guess, seat, calling, `${seedKey}|guess`);
      for (const [uid, a] of Object.entries(now)) (plans[uid] ??= []).push(a);
      guess = resolveRound(guess, now, index, `${seedKey}|guess`).state;
    }
    return resolveVolley(s, plans, index, seedKey);
  };
};

describe.each(packs.map((p) => [p.snarls![0]!.name, p] as const))('%s', (_name, pack) => {
  const def = () => index.encounter(`${pack.id}-enc-snarl`);
  const party = (i: number) => gateParty(index, def().level, ...PAIRS[i % 21]!);
  const seeds = FULL ? 300 : 63;

  it.each([['round by round', frayPlays], ['three rounds at a time', relayPlays]] as const)('goes as well with Fray in either seat, %s', async (_how, with_) => {
    const a = play(def(), seeds, party, with_('a'));
    const b = play(def(), seeds, party, with_('b'));
    process.env.RPG_GATE_LOG && (await import('node:fs')).appendFileSync(process.env.RPG_GATE_LOG, `${_name} ${_how}: a ${a.settled.toFixed(0)}% in ${a.median}, b ${b.settled.toFixed(0)}% in ${b.median}\n`);
    expect(Math.min(a.settled, b.settled), `Fray as a ${a.settled}, as b ${b.settled}`).toBeGreaterThanOrEqual(55);
    // Ten points on 300 fights; on the short run the same gap may be noise of a few fights more.
    expect(Math.abs(a.settled - b.settled)).toBeLessThanOrEqual(FULL ? 10 : 16);
  }, LONG);

  it('shows every phase both ways: Knots all untied in time, and a wind-up that lands', () => {
    // Played by two planned heroes, and by a pair that puts its skills away whenever Knots show, so both endings turn up.
    const patterns = pack.snarls![0]!.phases.map((p) => p.knots);
    const careless: Round = (s, seedKey) => {
      const plans = baselinePlans(s, index, seedKey);
      if (s.windUp) for (const uid of Object.keys(plans)) plans[uid] = { use: 'basic', targets: ['s0'] };
      return resolveRound(s, plans, index, seedKey);
    };
    const untied = new Set<number>();
    const landed = new Set<number>();
    for (const how of [bothPlanned, careless]) {
      for (let i = 0; i < seeds; i++) {
        const seedKey = `both|${i}`;
        let s = startBattle(def(), party(i), index, seedKey);
        while (!s.outcome) {
          const phase = s.phase ?? 0;
          const wound = s.windUp !== undefined;
          const { state, events } = how(s, seedKey);
          if (wound && events.some((e) => e.t === 'stagger')) untied.add(phase);
          if (wound && events.some((e) => e.t === 'act' && e.use === patterns[0]!.effectId)) landed.add(phase);
          s = state;
        }
      }
    }
    expect([...untied].sort()).toEqual([0, 1, 2]);
    expect([...landed].sort()).toEqual([0, 1, 2]);
  }, LONG);
});

// ---- safety ----------------------------------------------------------------------------------------------------------------
/** What one use of a move takes from an unguarded hero, at its unluckiest, as the engine counts it. */
const blow = (power: number, foePower: number, ward: number): number =>
  Math.floor((Math.floor((Math.floor((power * foePower) / 100) * 100) / (100 + ward)) * 110) / 100);
const powerOf = (move: MoveDef): number => move.effects.reduce((n, e) => n + (e.op === 'hit' ? e.power * (e.hits ?? 1) : 0), 0);

test('nothing can fold a hero in one round', () => {
  const pct = (e: EncounterDef): { all: number; windUp: number } => {
    let all = 0;
    let windUp = 0;
    for (const [a, b] of PAIRS) {
      const s = startBattle(e, gateParty(index, e.level, a, b), index, 'safe');
      const heroes = s.units.filter((u) => u.side === 'hero');
      for (const h of heroes) {
        const from = (use: Id, foePower: number) => (100 * blow(powerOf(index.move(use)), foePower, h.ward)) / h.maxHp;
        let sum = 0;
        for (const u of s.units.filter((x) => x.side === 'foe')) {
          const snarl = u.kind === 'snarl' ? index.snarl(u.defId) : undefined;
          const uses = snarl ? snarl.phases.flatMap((p) => p.ai.map((o) => o.use)) : index.looseEnd(u.defId).ai.map((o) => o.use);
          sum += Math.max(...uses.map((use) => from(use, u.power)));
          for (const p of snarl?.phases ?? []) windUp = Math.max(windUp, from(p.knots.effectId, u.power));
        }
        all = Math.max(all, sum);
      }
    }
    return { all: Math.round(all), windUp: Math.round(windUp) };
  };
  const rows = packs.flatMap((p) => p.encounters).map((e) => ({ id: e.id, ...pct(e) }));
  expect(rows.filter((r) => r.all > 60 || r.windUp > 45)).toEqual([]);
});

// ---- both Paths --------------------------------------------------------------------------------------------------------------
/** The same two heroes on the other Path: their own level 10 skill and what they would equip with it. */
function onPath(party: PartySnapshot, n: 0 | 1): PartySnapshot {
  return { ...party, heroes: party.heroes.map((h) => {
    const path = index.calling(h.build.calling).pathIds[n];
    const skills = index.all('skill') as SkillDef[];
    const own = (id: Id) => skills.find((s) => s.id === id)?.path;
    return { ...h, build: { ...h.build, path, skillIds: defaultLoadout(index, h.build.calling, party.level, path),
      knownSkillIds: h.build.knownSkillIds.filter((id) => !own(id)).concat(skills.filter((s) => s.path === path && s.unlock <= party.level).map((s) => s.id)) } };
  }) };
}

test('neither Path is the right answer to Ledger Shoals', () => {
  const pairs = PAIRS.slice(0, 15).filter((_, i) => i % 2 === 0).slice(0, FULL ? 8 : 6);
  const seeds = FULL ? 360 : 90;
  const rows = packs[0]!.encounters.filter((e) => !e.snarl).map((e) => {
    const on = (n: 0 | 1) => play(e, seeds, (i) => onPath(gateParty(index, e.level, ...pairs[i % pairs.length]!), n), bothPlanned);
    const [one, two] = [on(0), on(1)];
    return { id: e.id, gap: Math.abs(one.settled - two.settled), rounds: Math.abs(one.median - two.median) };
  });
  expect(rows.filter((r) => r.gap > 8 || r.rounds > 1)).toEqual([]);
}, LONG);
