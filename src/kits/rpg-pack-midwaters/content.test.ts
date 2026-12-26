/// <reference types="node" />
// The shared content rules and the balance gates (spec 4.4, 4.5 and 10). Everything here is seeded, so a red line is a
// real change and never bad luck. RPG_GATE_FULL=1 runs the long version a chapter has to pass before it ships.
import { appendFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, test } from 'vitest';
import { buildIndex, echoAction, generateExpedition, legalActions, resolveRound, resolveVolley, startBattle, validateMap } from '@/kits/rpg-engine';
import type {
  Action, BattleEvent, BattleState, CallingId, ChapterPack, ContentIndex, CorePack, EncounterDef, Id, MoveDef, PartySnapshot, SkillDef,
} from '@/kits/rpg-engine';
import { CORE_IDS, defaultLoadout, defaultOrders, hasChapter, loadCore, loadIndex } from '@/kits/rpg-content';
import {
  balanceGate, baselinePlans, checkLock, collectIds, gateParty, mapGate, mergeLocks, validateAll, type IdLock, type LintAllow,
} from '@/kits/rpg-content/testing';
import { ch4 } from './ch4';
import { ch5 } from './ch5';
import { ch6 } from './ch6';
import lock from './ids.lock.json';
import allow from './lint-allow.json';
import packs from './index';

const FULL = Boolean(process.env.RPG_GATE_FULL);
/** RPG_GATE_LOG=<file> keeps the figures, for the README and for tuning. */
const report = (line: string): void => {
  if (process.env.RPG_GATE_LOG) appendFileSync(process.env.RPG_GATE_LOG, `${line}\n`);
};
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

/** What the shared rules say about these chapters. The core answers for its own `core.` paths in its own suite. */
const issues = (chapters: ChapterPack[], entries = (allow as LintAllow).allow) =>
  validateAll({ core, chapters, allow: { v: 1, allow: entries } }).filter((i) => !i.path.startsWith('core.'));

test('the content rules find nothing', () => {
  expect(issues(packs)).toEqual([]);
});

test('ids.lock.json holds every id these three chapters ever used', () => {
  // The core keeps its own lock, so this one holds only what the pack adds. RPG_LOCK_WRITE=1 appends; nothing is ever taken out.
  const theirs = collectIds(core, []);
  const ours = Object.fromEntries(Object.entries(collectIds(core, packs))
    .map(([kind, ids]) => [kind, ids.filter((id) => !theirs[kind]?.includes(id))] as const).filter(([, ids]) => ids.length));
  let kept: IdLock = { v: 1, ids: lock.ids };
  if (process.env.RPG_LOCK_WRITE) {
    kept = mergeLocks(kept, { v: 1, ids: ours });
    writeFileSync(new URL('./ids.lock.json', import.meta.url), `${JSON.stringify(kept, null, 1)}\n`);
  }
  expect(checkLock(ours, kept)).toEqual([]);
  for (const ids of Object.values(kept.ids)) expect(ids).toEqual([...new Set(ids)].sort());
});

test.each(packs.map((p) => [p.id, p] as const))('%s stands alone', (_id, pack) => {
  const one = buildIndex(core, [pack]);
  for (const e of pack.encounters) expect(startBattle(one.encounter(e.id), gateParty(one, e.level, 'breakwater', 'rigger'), one, 'alone').units.length).toBeGreaterThan(2);
  expect(issues([pack], (allow as LintAllow).allow.filter((a) => a.path.startsWith(`${pack.id}.`)))).toEqual([]);
});

test('the app finds all three chapters by folder name', async () => {
  expect(packs.map((p) => hasChapter(p.id))).toEqual([true, true, true]);
  const found = await loadIndex(['ch4']);
  expect(found.chapter('ch4').title).toBe('A Place for Everything');
  expect(startBattle(found.encounter('ch4-enc-snarl'), gateParty(found, 15, 'breakwater', 'rigger'), found, 'run-key').units.map((u) => u.uid)).toEqual(['a', 'b', 's0']);
});

test('every encounter lands in its band', () => {
  const rows = balanceGate({ index, seeds: FULL ? 504 : 105, encounterIds: packs.flatMap((p) => p.encounters.map((e) => e.id)) });
  for (const r of rows) report(`${r.encounterId} ${r.settledPct}% in ${r.medianRounds} (${r.p10Rounds} to ${r.p90Rounds}), weakest pair ${r.worstPairSettledPct}%`);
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

test.each(packs.map((p) => [p.id, p] as const))('the hand layout of %s is a good map on every expedition', (_id, pack) => {
  // Rules nobody can meet push the generator onto the layout; the result still has to satisfy the region's real rules.
  const hopeless = structuredClone(pack);
  hopeless.region.rules = { ...hopeless.region.rules, weights: { scene: 100 }, noRepeat: ['scene'] };
  const c = buildIndex(core, [hopeless]);
  for (const e of pack.chapter.expeditions) for (let i = 0; i < 40; i++) {
    const map = generateExpedition({ seed: `hand|${i}`, chapterId: pack.id, index: e.index, kind: 'story', rules: hopeless.region.rules, chartLevel: 1 }, c);
    expect(map.fallback, `${pack.id} expedition ${e.index}`).toBe(true);
    expect(validateMap(map, pack.region.rules), `${pack.id} expedition ${e.index} seed ${i}`).toEqual([]);
  }
});

// ---- battles ------------------------------------------------------------------------------------------------------------
type Round = (s: BattleState, seedKey: string) => { state: BattleState; events: BattleEvent[] };
const bothPlanned: Round = (s, seedKey) => resolveRound(s, baselinePlans(s, index, seedKey), index, seedKey);

interface Tally { settled: number; worstPair: number; median: number }
function play(e: EncounterDef, seeds: number, party: (i: number) => PartySnapshot, round: Round | ((i: number) => Round)): Tally {
  const rounds: number[] = [];
  let settled = 0;
  const byPair = PAIRS.map(() => ({ n: 0, won: 0 }));
  for (let i = 0; i < seeds; i++) {
    const seedKey = `gate|${e.id}|${i}`;
    const go = round.length === 1 ? (round as (i: number) => Round)(i) : (round as Round);
    let s = startBattle(e, party(i), index, seedKey);
    for (let guard = 0; !s.outcome; guard++) {
      if (guard > 40) throw new Error(`${e.id} never ended`);
      s = go(s, seedKey).state;
    }
    const own = byPair[i % PAIRS.length]!;
    own.n++;
    if (s.outcome === 'settled') {
      settled++;
      own.won++;
    }
    rounds.push(s.round);
  }
  rounds.sort((a, b) => a - b);
  const worstPair = Math.min(...byPair.filter((p) => p.n).map((p) => (100 * p.won) / p.n));
  return { settled: (100 * settled) / seeds, worstPair, median: rounds[rounds.length >> 1]! };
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

describe.each(packs.map((p) => [p.snarls![0]!.name, p] as const))('%s', (name, pack) => {
  const def = () => index.encounter(`${pack.id}-enc-snarl`);
  const party = (i: number) => gateParty(index, def().level, ...PAIRS[i % 21]!);
  const seeds = FULL ? 300 : 63;

  it.each([['round by round', frayPlays], ['three rounds at a time', relayPlays]] as const)('goes as well with Fray in either seat, %s', (how, with_) => {
    const a = play(def(), seeds, party, with_('a'));
    const b = play(def(), seeds, party, with_('b'));
    report(`${name} ${how}: Fray as a ${a.settled.toFixed(0)}% in ${a.median}, as b ${b.settled.toFixed(0)}% in ${b.median}, weakest pair ${Math.min(a.worstPair, b.worstPair).toFixed(0)}%`);
    expect(Math.min(a.settled, b.settled), `Fray as a ${a.settled}, as b ${b.settled}`).toBeGreaterThanOrEqual(55);
    if (FULL) expect(Math.min(a.worstPair, b.worstPair), 'no two Callings are left without a way through').toBeGreaterThanOrEqual(40);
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

  it('leaves no two Callings without a way to untie every phase', () => {
    /** Both heroes do nothing but leave marks on it, and Guard while they cannot. */
    const unpick = (s: BattleState, seedKey: string): { state: BattleState; events: BattleEvent[] } => {
      const plans: Record<string, Action> = {};
      for (const h of s.units.filter((u) => u.side === 'hero')) {
        const helps = legalActions(s, h.uid, index).find((o) => !o.disabled && (o.targetKind === 'foe' || o.targetKind === 'allFoes')
          && index.get<SkillDef>('skill', o.use)?.effects.some((e) => e.op === 'mark' || e.op === 'untie'));
        plans[h.uid] = helps ? { use: helps.use, targets: helps.targetChoices.find((t) => t.includes('s0')) ?? helps.targetChoices[0]! } : { use: 'guard', targets: [h.uid] };
      }
      return resolveRound(s, plans, index, seedKey);
    };
    const missing: string[] = [];
    for (const [a, b] of PAIRS) for (const want of [0, 1, 2]) {
      let done = false;
      for (let i = 0; i < 12 && !done; i++) {
        const seedKey = `unpick|${i}`;
        let s = startBattle(def(), gateParty(index, def().level, a, b), index, seedKey);
        // Straight to the phase, then save Focus until the Knots show, as the regroup hints advise.
        const snarl = s.units.find((u) => u.uid === 's0')!;
        snarl.hp = Math.floor((snarl.maxHp * pack.snarls![0]!.phases[want]!.belowPct) / 100);
        const wait: Record<string, Action> = { a: { use: 'guard', targets: ['a'] }, b: { use: 'guard', targets: ['b'] } };
        while (!s.outcome && !((s.phase ?? 0) === want && s.windUp)) s = resolveRound(s, wait, index, seedKey).state;
        while (!s.outcome && s.windUp && !done) {
          const next = unpick(s, seedKey);
          done = next.events.some((e) => e.t === 'stagger');
          s = next.state;
        }
      }
      if (!done) missing.push(`${a} + ${b}, phase ${want + 1}`);
    }
    expect(missing).toEqual([]);
  }, LONG);
});

// ---- what the rule cards promise ----------------------------------------------------------------------------------------------
test('no rule of ours is there for show: every one is used', () => {
  const unused = new Set(packs.flatMap((p) => [
    ...(p.looseEnds ?? []).flatMap((l) => l.ai.map((_, i) => `${l.id} ${i}`)),
    ...(p.snarls ?? []).flatMap((s) => s.phases.flatMap((phase, n) => phase.ai.map((_, i) => `${s.id}.${n} ${i}`))),
  ]));
  const ours = new Set(packs.flatMap((p) => (p.looseEnds ?? []).map((l) => l.id)));
  for (const e of packs.flatMap((p) => p.encounters).filter((x) => x.snarl || x.foes.some((f) => ours.has(f)))) {
    for (let i = 0; i < 42; i++) {
      const seedKey = `rules|${i}`;
      let s = startBattle(e, gateParty(index, e.level, ...PAIRS[i % 21]!), index, seedKey);
      while (!s.outcome) {
        const next = bothPlanned(s, seedKey);
        for (const ev of next.events) {
          if (ev.t !== 'act' || ev.byRule === undefined) continue;
          const who = s.units.find((u) => u.uid === ev.uid)!;
          unused.delete(`${who.defId}${who.kind === 'snarl' ? `.${s.phase ?? 0}` : ''} ${ev.byRule}`);
        }
        s = next.state;
      }
    }
  }
  expect([...unused]).toEqual([]);
}, LONG);

test('a card that says "every other round" means it', () => {
  const claims = [ch4, ch5, ch6].flatMap((ch) => ch.looseEnds.flatMap((l) =>
    ch.extras.cards[l.id]!.flatMap((card, rule) => (card.startsWith('Every other round') ? [{ id: l.id, rule }] : []))));
  expect(claims.map((c) => c.id)).toEqual(['ch4-le-red-tape', 'ch6-le-small-talk']);
  for (const { id, rule } of claims) {
    // By itself, against two heroes who only Guard, and never worn down.
    let s = startBattle({ ...index.encounter('ch4-enc-u2'), foes: [id] }, gateParty(index, 14, 'breakwater', 'whipcord'), index, 'cards');
    for (const u of s.units) u.hp = u.maxHp = 1_000_000;
    const on: number[] = [];
    for (let round = 1; round <= 12; round++) {
      const next = resolveRound(s, { a: { use: 'guard', targets: ['a'] }, b: { use: 'guard', targets: ['b'] } }, index, 'cards');
      if (next.events.some((e) => e.t === 'act' && e.uid !== 'a' && e.uid !== 'b' && e.byRule === rule)) on.push(round);
      s = next.state;
    }
    expect(on, id).toEqual([2, 4, 6, 8, 10, 12]);
  }
}, LONG);

test('an ordinary untangling can be settled with the basic move alone', () => {
  const plain: Round = (s, seedKey) => resolveRound(s, Object.fromEntries(s.units.filter((u) => u.side === 'hero').map((h) => {
    const open = legalActions(s, h.uid, index).filter((o) => !o.disabled);
    const it = open.find((o) => o.use === 'basic') ?? open[0]!;
    return [h.uid, { use: it.use, targets: it.targetChoices[0] ?? [] }];
  })), index, seedKey);
  const rows = packs.flatMap((p) => p.encounters).filter((e) => /-u\d$/.test(e.id)).map((e) =>
    ({ id: e.id, settled: play(e, 63, (i) => gateParty(index, e.level, ...PAIRS[i % 21]!), plain).settled }));
  expect(rows).toHaveLength(24);
  expect(rows.filter((r) => r.settled < 90)).toEqual([]);
}, LONG);

// ---- safety ----------------------------------------------------------------------------------------------------------------
/** What one use of a move takes from an unguarded hero, at its unluckiest, as the engine counts it. */
const blow = (power: number, foePower: number, ward: number): number =>
  Math.floor((Math.floor((Math.floor((power * foePower) / 100) * 100) / (100 + ward)) * 110) / 100);
const hitOf = (move: Pick<MoveDef, 'effects'>): number => move.effects.reduce((n, e) => n + (e.op === 'hit' ? e.power * (e.hits ?? 1) : 0), 0);
/** A copied hit has no effects of its own. A mimic gives a hero 60 percent of that hero's own hardest skill, between 40 and 150, as the engine
 * does; a "same again" is the hardest of the foe's other moves and a fifth more. */
const powerOf = (move: MoveDef, others: MoveDef[], heard: number): number =>
  move.drivenBy === 'mimic' ? Math.min(150, Math.max(40, Math.ceil(heard * 0.6)))
  : move.drivenBy === 'adapts' ? Math.ceil(Math.max(0, ...others.map(hitOf)) * 1.2) : hitOf(move);
/** Everything a Loose End can do in a round: its rules, and the Commotion a fuse ends in. */
function movesOf(id: Id): Id[] {
  const def = index.looseEnd(id);
  return [...def.ai.map((o) => o.use), ...(def.behaviors.includes('fuse') ? [def.params?.fuseMoveId ?? 'mv-commotion'] : [])];
}

test('nothing can fold a hero in one round', () => {
  const pct = (e: EncounterDef): { all: number; windUp: number } => {
    let all = 0;
    let windUp = 0;
    for (const [a, b] of PAIRS) {
      const s = startBattle(e, gateParty(index, e.level, a, b), index, 'safe');
      const heroes = s.units.filter((u) => u.side === 'hero');
      for (const h of heroes) {
        const heard = Math.max(100, ...(h.skillIds ?? []).map((id) => hitOf(index.skill(id))));
        const from = (use: Id, foePower: number, uses: Id[] = []) => (100 * blow(powerOf(index.move(use), uses.map((id) => index.move(id)), heard), foePower, h.ward)) / h.maxHp;
        let sum = 0;
        for (const u of s.units.filter((x) => x.side === 'foe')) {
          const snarl = u.kind === 'snarl' ? index.snarl(u.defId) : undefined;
          const uses = snarl ? snarl.phases.flatMap((p) => p.ai.map((o) => o.use)) : movesOf(u.defId);
          sum += Math.max(...uses.map((use) => from(use, u.power, uses)));
          for (const p of snarl?.phases ?? []) windUp = Math.max(windUp, from(p.knots.effectId, u.power));
        }
        all = Math.max(all, sum);
      }
    }
    return { all: Math.round(all), windUp: Math.round(windUp) };
  };
  const rows = packs.flatMap((p) => p.encounters).map((e) => ({ id: e.id, ...pct(e) }));
  expect(rows.filter((r) => r.all > 60 || r.windUp > 45)).toEqual([]);
}, LONG);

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
