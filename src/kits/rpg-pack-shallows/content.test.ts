import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultOrders, loadCore } from '@/kits/rpg-content';
import {
  balanceGate, baselinePlans, collectIds, gateParty, mapGate, mergeLocks, validateAll, type IdLock, type LintAllow,
} from '@/kits/rpg-content/testing';
import {
  buildIndex, echoAction, foeIntents, generateExpedition, legalActions, resolveRound, startBattle, validateMap,
  type Action, type BattleState, type CallingId, type EncounterDef, type ExpeditionMap, type Id, type SnarlDef,
} from '@/kits/rpg-engine';
import { ART_IDS } from '@/kits/rpg-art';
import { WORLD_ART_IDS, WORLD_ART_PLANNED } from '@/kits/rpg-art-world';
import coreLockJson from '../rpg-content/ids.lock.json'; // the one sibling file a pack may read (rpg-content AUTHORING.md)
import allowJson from './lint-allow.json';
import lockJson from './ids.lock.json';
import packs from './index';

const core = await loadCore();
const index = buildIndex(core, packs);
const coreLock = coreLockJson as IdLock, lock = lockJson as IdLock, allow = allowJson as LintAllow;
const lockFile = new URL('./ids.lock.json', import.meta.url);

const CALLINGS: readonly CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
const PAIRS = CALLINGS.flatMap((a, i) => CALLINGS.slice(i).map((b) => [a, b] as const));
const encounters = packs.flatMap((p) => p.encounters.map((e) => e.id));
const full = process.env.RPG_GATE_FULL === '1';

describe('content rules', () => {
  it('keeps every id it has ever shipped (RPG_LOCK_WRITE=1 appends new ones)', () => {
    const mine = collectIds(core, packs), theirs = collectIds(core, []);
    const own = Object.fromEntries(Object.entries(mine).map(([kind, ids]) => [kind, ids.filter((id) => !theirs[kind]?.includes(id))]).filter(([, ids]) => ids!.length));
    if (process.env.RPG_LOCK_WRITE === '1') {
      const ids = Object.fromEntries(Object.entries(mergeLocks(lock, { v: 1, ids: own as IdLock['ids'] }).ids));
      writeFileSync(lockFile, `${JSON.stringify({ v: 1, ids }, null, 1)}\n`);
    }
    const now = JSON.parse(readFileSync(lockFile, 'utf8')) as IdLock;
    expect(now.ids).toEqual(own);
  });
  it('is valid content', () => {
    const mine = (path: string) => packs.some((p) => path.startsWith(`${p.id}.`)) || !path.startsWith('core');
    const issues = validateAll({
      core, chapters: packs, lock: mergeLocks(coreLock, lock), allow, artIds: [...ART_IDS, ...WORLD_ART_IDS],
      // These two have no portrait yet: the art kit draws its neutral islander for an NPC's own id (spec 6.12).
      plannedArtIds: [...WORLD_ART_PLANNED, 'ch0-fennel-bowline', 'ch1-the-wrasse'],
    });
    expect(issues.filter((i) => mine(i.path))).toEqual([]); // the core's own findings are the core's own test
  }, 60_000);
  it.each(packs.map((p) => [p.id, p] as const))('%s loads alone, with every reference inside it or in the core', (id, p) => {
    const alone = buildIndex(core, [p]);
    expect(alone.chapter(id).id).toBe(id);
    expect(() => alone.chapter(id === 'ch0' ? 'ch1' : 'ch0')).toThrow();
    const lost = validateAll({ core, chapters: [p] }).filter((i) => i.rule.startsWith('ref.') && !i.path.startsWith('core'));
    // A later camp may greet a lodger from an earlier chapter's bunk list; that line only shows once the lodger lives there.
    expect(lost.filter((i) => !i.path.endsWith('withGuest'))).toEqual([]);
  }, 60_000);
});

/** Spec 4.4 and section 6: the weight an encounter was budgeted at. */
const TIMES = { plain: 1, bruiser: 1.6, slippery: 0.6, knotty: 2.5 };
const weightOf = (e: EncounterDef) => Math.round(e.foes.reduce((n, f) => n + TIMES[index.looseEnd(f).archetype], 0) * 10) / 10;
const levels: Record<string, [number, number]> = { ch0: [1, 2], ch1: [4, 8], ch2: [9, 11], ch3: [12, 14] };

describe('encounters', () => {
  it('stay inside the weight, size and level budgets of spec 4.4', () => {
    for (const p of packs) for (const e of p.encounters) {
      const w = weightOf(e), knotty = e.foes.some((f) => index.looseEnd(f).archetype === 'knotty');
      const [min, max] = e.snarl ? [0, 1] : p.id === 'ch0' ? [2, 2] : knotty ? [3.5, 5.1] : [2, 3.2];
      expect([e.id, w, w >= min! && w <= max!]).toEqual([e.id, w, true]);
      expect(e.foes.length).toBeLessThanOrEqual(4);
      expect(e.foes.filter((f) => index.looseEnd(f).family === 'clingers').length).toBeLessThanOrEqual(1);
      expect(e.level).toBeGreaterThanOrEqual(levels[p.id]![0]);
      expect(e.level).toBeLessThanOrEqual(levels[p.id]![1]);
    }
  });
  it('match the table in the README', () => {
    const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8');
    for (const e of packs.flatMap((p) => p.encounters)) {
      const names = [...new Set(e.foes)].map((f) => [index.looseEnd(f).name, e.foes.filter((x) => x === f).length] as const);
      const foes = names.map(([name, n]) => (n > 1 ? `${name} x${n}` : name)).join(', ') || 'the Snarl alone';
      expect(readme).toContain(`| \`${e.id}\` | ${e.level} | ${foes} | ${weightOf(e)} |`);
    }
  });
  it('land in band at their own level with every Calling pair', () => {
    const rows = balanceGate({ index, seeds: full ? 504 : 105 });
    if (process.env.PACK_REPORT) report(rows);
    expect(rows.filter((r) => !r.ok)).toEqual([]);
  }, 600_000);
  it.each(packs.map((p) => [p.id, p] as const))('stay within ten points of the band one level either side: %s', (_, p) => {
    const near = p.encounters.flatMap((e) => [e.level - 1, e.level + 1].filter((l) => l >= 1).map((level) => ({ ...e, id: `${e.id}@${level}`, level })));
    const at = { ...index, encounter: (id: Id) => near.find((e) => e.id === id) ?? index.encounter(id) };
    const rows = balanceGate({ index: at, seeds: full ? 504 : 42, encounterIds: near.map((e) => e.id) });
    expect(rows.filter((r) => r.settledPct < near.find((e) => e.id === r.encounterId)!.band!.settledPct[0] - 10)).toEqual([]);
  }, 600_000);
});

/** Both heroes only guard. */
const guards = (s: BattleState): Record<string, Action> =>
  Object.fromEntries(s.units.filter((u) => u.side === 'hero').map((u) => [u.uid, { use: 'guard', targets: [u.uid] }]));

/** What one foe action can land on one unguarded hero, as the engine itself forecasts it (110 percent rolls). */
const hardest = (s: BattleState): number => {
  const reach: Record<string, number> = {};
  for (const i of foeIntents(s, index, 'worst', 1)[0] ?? []) if (i.amount) for (const t of i.targets) reach[t] = (reach[t] ?? 0) + i.amount[1];
  return Math.max(0, ...s.units.filter((u) => u.side === 'hero').map((h) => ((reach[h.uid] ?? 0) * 100) / h.maxHp));
};

describe('safety (spec 4.4)', () => {
  it('never lands more than 60 percent of Poise on one hero in a round, nor 45 with a wind-up', () => {
    const worst: string[] = [];
    let windUps = 0;
    // A Snarl is played twice: by a pair that unties in time, and by one that lets every wind-up land.
    const plays = packs.flatMap((p) => p.encounters.flatMap((e) => (e.snarl ? [[e, false], [e, true]] as const : [[e, false]] as const)));
    for (const [e, idle] of plays) for (const [a, b] of PAIRS) {
      let s = startBattle(e as EncounterDef, gateParty(index, e.level, a, b), index, `safe|${e.id}`);
      for (let round = 0; round < 12 && !s.outcome; round++) {
        const pct = hardest(s);
        if (pct > 60) worst.push(`${e.id} ${a}+${b} round ${s.round}: ${pct.toFixed(0)}`);
        if (s.windUp && s.windUp.lands === s.round) {
          windUps++;
          const mine = (foeIntents(s, index, 'worst', 1)[0] ?? []).filter((i) => i.uid === s.windUp!.foe && i.tell === 'windup' && i.amount);
          for (const i of mine) for (const t of i.targets) {
            const h = s.units.find((u) => u.uid === t)!;
            if ((i.amount![1] * 100) / h.maxHp > 45) worst.push(`${e.id} ${a}+${b} wind-up: ${((i.amount![1] * 100) / h.maxHp).toFixed(0)}`);
          }
        }
        s = resolveRound(s, idle ? guards(s) : baselinePlans(s, index, 'safe'), index, `safe|${e.id}`).state;
      }
    }
    expect(windUps).toBeGreaterThanOrEqual(84); // four Snarls, 21 pairs
    expect(worst).toEqual([]);
  }, 600_000);
});

interface Wind { untied: number; landed: number; overtaken: number; outcome: BattleState['outcome'] | undefined }
type Seats = 'both' | 'fray-a' | 'fray-b' | 'nobody';
/** One round with Fray holding `away`'s end on core's default Standing Orders. */
function withFray(s: BattleState, away: 'a' | 'b', calling: CallingId, seed: string): Record<string, Action> {
  const here = away === 'a' ? 'b' : 'a';
  const mine = baselinePlans(s, index, seed)[here]!;
  // Fray can finish a Splice but never starts one, so the hero who is here always opens it.
  const open = mine.use === 'splice' ? legalActions(s, here, index).find((o) => o.splice === 'open' && !o.disabled) : undefined;
  const plan: Action = open ? { use: 'splice', splice: 'open', targets: open.targetChoices[0]! } : mine;
  return { [here]: plan, [away]: echoAction(s, away, defaultOrders(index, calling, s.units[0]!.level), index, seed, { partnerAction: plan }).action };
}
/** Plays a whole Snarl battle and says how each of its wind-ups ended: untied, landed, or overtaken by the next phase or the end. */
function watch(e: EncounterDef, a: CallingId, b: CallingId, seed: string, who: Seats): Wind {
  const out: Wind = { untied: 0, landed: 0, overtaken: 0, outcome: undefined };
  let s = startBattle(e, gateParty(index, e.level, a, b), index, seed);
  const payload = index.get<SnarlDef>('snarl', e.snarl!)!.phases[0]!.knots!.effectId;
  for (let round = 0; round < 40 && !s.outcome; round++) {
    const plans = who === 'both' ? baselinePlans(s, index, seed) : who === 'nobody' ? guards(s) : withFray(s, who === 'fray-a' ? 'a' : 'b', who === 'fray-a' ? a : b, seed);
    const next = resolveRound(s, plans, index, seed);
    if (s.windUp) {
      if (next.events.some((x) => x.t === 'stagger')) out.untied++;
      else if (next.events.some((x) => x.t === 'act' && x.use === payload)) out.landed++;
      else if (next.state.windUp?.lands !== s.windUp.lands) out.overtaken++;
    }
    s = next.state;
  }
  return { ...out, outcome: s.outcome };
}

describe('Snarls', () => {
  const snarls = packs.flatMap((p) => p.encounters.filter((e) => e.snarl)) as EncounterDef[];
  const rows = snarls.map((e) => [e.id, e] as const);
  it.each(rows)('%s: every pair can untie its wind-ups in time', (_, e) => {
    const low: string[] = [];
    let untied = 0, landed = 0, overtaken = 0;
    for (const [a, b] of PAIRS) {
      const sum = { untied: 0, landed: 0 };
      for (let i = 0; i < (full ? 48 : 12); i++) {
        const w = watch(e, a, b, `untie|${a}|${b}|${i}`, 'both');
        sum.untied += w.untied; sum.landed += w.landed; overtaken += w.overtaken;
      }
      untied += sum.untied; landed += sum.landed;
      if (sum.untied * 100 < (sum.untied + sum.landed) * 60) low.push(`${a} + ${b}: ${sum.untied} untied, ${sum.landed} landed`);
    }
    if (process.env.PACK_REPORT) console.log(`${e.id}: ${untied} untied, ${landed} landed, ${overtaken} overtaken; below 60 percent: ${low.join('; ') || 'none'}`);
    expect(low).toEqual([]);
    expect(untied).toBeGreaterThan(0);
  }, 600_000);
  it.each(rows)('%s: its wind-up does land on two heroes who leave the Knots alone', (_, e) => {
    const w = watch(e, 'breakwater', 'whipcord', 'alone', 'nobody');
    expect([w.untied, w.landed > 0]).toEqual([0, true]);
  });
  it.each(rows)('%s: goes about as well with Fray in either seat', (_, e) => {
    const settled = (['fray-a', 'fray-b'] as const).map((who) => {
      const runs = PAIRS.flatMap(([a, b]) => Array.from({ length: full ? 24 : 4 }, (_x, i) => watch(e, a, b, `fray|${a}|${b}|${i}`, who)));
      return Math.round((runs.filter((r) => r.outcome === 'settled').length * 100) / runs.length);
    });
    if (process.env.PACK_REPORT) console.log(`${e.id}: settled with Fray as a ${settled[0]}, as b ${settled[1]} percent`);
    expect(Math.min(...settled), settled.join(' and ')).toBeGreaterThanOrEqual(55);
  }, 600_000);
});

describe('maps', () => {
  const draw = (chapterId: Id, i: number, seed: string): ExpeditionMap => {
    const ch = index.chapter(chapterId), x = ch.expeditions[i]!;
    return generateExpedition({ seed, chapterId, index: i, kind: x.kind as 'story', rules: index.region(ch.regionId).rules, chartLevel: 1, rows: x.rows }, index);
  };
  it('draw cleanly a thousand times and never need the hand layout', () => {
    const rows = mapGate({ index, seeds: 1000 });
    expect(rows.filter((r) => !r.ok)).toEqual([]);
    expect(rows.length).toBeGreaterThanOrEqual(3);
  }, 600_000);
  it('meet every pinned stop in order on every path', () => {
    for (const p of packs) for (const x of p.chapter.expeditions) for (let i = 0; i < 40; i++) {
      const map = draw(p.id, x.index, `path|${i}`);
      expect(validateMap(map, p.region.rules)).toEqual([]);
      for (const pin of x.pins) {
        const row = map.nodes.filter((n) => n.row === pin.row);
        expect([x.title, pin.row, row.map((n) => n.defId)]).toEqual([x.title, pin.row, [pin.defId]]);
        if (pin.then) expect(row[0]!.tags).toContain(`then:${pin.then.kind}:${pin.then.defId}`);
      }
    }
  }, 600_000);
});

type Row = ReturnType<typeof balanceGate>[number];
function report(rows: Row[]): void {
  console.log(rows.map((r) => `${r.ok ? 'ok ' : 'OFF'} ${r.encounterId.padEnd(30)} w ${String(weightOf(index.encounter(r.encounterId))).padEnd(4)} settled ${r.settledPct} rounds ${r.p10Rounds}/${r.medianRounds}/${r.p90Rounds} frazzle ${r.frazzlePct} worst ${r.worstPair} ${r.worstPairSettledPct}`).join('\n'));
  expect(rows.map((r) => r.encounterId)).toEqual(encounters);
}
