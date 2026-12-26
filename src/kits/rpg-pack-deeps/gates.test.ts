import { describe, expect, it } from 'vitest';
import { defaultOrders, loadCore } from '@/kits/rpg-content';
import { balanceGate, baselinePlans, gateParty, mapGate } from '@/kits/rpg-content/testing';
import {
  buildIndex, echoAction, foeIntents, generateExpedition, legalActions, resolveRound, startBattle, validateMap,
  type Action, type BattleState, type CallingId, type ConditionDef, type EncounterDef, type Id, type PartySnapshot, type SkillDef, type SnarlDef,
} from '@/kits/rpg-engine';
import { isFoul } from './_kit';
import packs from './index';

/** `RPG_GATE_FULL=1` plays the numbers the spec asks for (minutes); without it a sample runs. `PACK_REPORT=1` prints the figures. */
const full = process.env.RPG_GATE_FULL === '1', report = !!process.env.PACK_REPORT;
/** This machine is shared: a minute of work can take many. */
const LONG = full ? 14_400_000 : 1_800_000;
const core = await loadCore();
const index = buildIndex(core, packs);
const CALLINGS: readonly CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
const PAIRS = CALLINGS.flatMap((a, i) => CALLINGS.slice(i).map((b) => [a, b] as const));
const encounters = packs.flatMap((p) => p.encounters) as EncounterDef[];
const snarls = encounters.filter((e) => e.snarl).map((e) => [e.id, e] as const);
const has = (id: Id): boolean => packs.some((p) => p.id === id);
const pct = (n: number, of: number): number => Math.round((n * 1000) / Math.max(1, of)) / 10;

/** The tables of spec 4.3, with the foes the gates changed (README): Tangle weight and level, in the order they are written. */
const TABLE: Record<string, [level: number, weight: number][]> = {
  ch7: [[18, 2.6], [18, 2.6], [18, 2.2], [18, 2.6], [19, 2.6], [19, 2.6], [19, 2.8], [19, 2.8], [19, 2.6], [20, 2.8], [20, 3.2], [20, 3.2],
    [18, 4.1], [19, 4.1], [19, 4.1], [20, 4.7], [20, 1]],
  ch8: [[20, 2.6], [20, 2.6], [20, 2.2], [20, 2.6], [21, 2.8], [21, 2.8], [21, 2.8], [21, 2.8], [21, 2.6], [22, 2.8], [22, 2.2], [22, 3.2],
    [20, 3.7], [21, 3.7], [21, 4.1], [22, 4.1], [22, 1]],
  ch9: [[22, 2.6], [22, 2.6], [22, 2.6], [23, 2.8], [24, 2], [23, 4.1]],
};
const TIMES = { plain: 1, bruiser: 1.6, slippery: 0.6, knotty: 2.5 };
const weightOf = (e: EncounterDef): number => Math.round(e.foes.reduce((n, f) => n + TIMES[index.looseEnd(f).archetype], 0) * 10) / 10;

describe('encounters', () => {
  it.each(packs.map((p) => [p.id, p] as const))('%s: weights and levels match the table', (id, p) => {
    expect(p.encounters.map((e) => [e.level, weightOf(e)])).toEqual(TABLE[id]);
    for (const e of p.encounters) {
      const knotty = e.foes.filter((f) => index.looseEnd(f).archetype === 'knotty').length;
      const [min, max, n] = e.snarl ? [1, 1, [1]] : knotty ? [3.5, 4.7, [2, 3]] : [2, 3.2, [2, 3]];
      expect(weightOf(e) >= min && weightOf(e) <= max && n.includes(e.foes.length), e.id).toBe(true);
      expect([e.id, e.band.rounds]).toEqual([e.id, e.snarl ? [9, 12] : knotty ? [6, 8] : [3, 5]]);
    }
  });
  it('are composed fairly', () => {
    const delays = (f: Id) => index.looseEnd(f).ai.some((r) => index.get<{ id: Id; effects: { op: string }[] }>('move', r.use)?.effects.some((x) => x.op === 'delay'));
    for (const e of encounters) {
      const foes = e.foes.map((f) => index.looseEnd(f)), family = (id: Id) => foes.filter((f) => f.family === id).length;
      expect([e.id, family('clingers') <= 1, family('squalls') <= 1]).toEqual([e.id, true, true]);
      expect(foes.filter((f) => f.behaviors.includes('fuse') && f.tier !== 1).length, e.id).toBeLessThanOrEqual(1);
      expect(e.foes.filter(delays).length, e.id).toBeLessThanOrEqual(1);
    }
  });
  it('land in band with every Calling pair', () => {
    const rows = balanceGate({ index, seeds: full ? 504 : 63 });
    if (report) console.log(rows.map((r) => `${r.ok ? 'ok ' : 'OFF'} ${r.encounterId.padEnd(28)} settled ${r.settledPct} rounds ${r.p10Rounds}/${r.medianRounds}/${r.p90Rounds} frazzle ${r.frazzlePct} worst ${r.worstPair} ${r.worstPairSettledPct}`).join('\n'));
    expect(rows.filter((r) => !r.ok)).toEqual([]);
    expect(rows).toHaveLength(encounters.length);
  }, LONG);
  it('land in band one level either side as well', () => {
    const near = encounters.flatMap((e) => [e.level - 1, e.level + 1].map((level) => ({ ...e, id: `${e.id}@${level}`, level })));
    const at = { ...index, encounter: (id: Id) => near.find((e) => e.id === id) ?? index.encounter(id) };
    const rows = balanceGate({ index: at, seeds: full ? 504 : 42, encounterIds: near.map((e) => e.id) });
    if (report) console.log(`one level either side, out of band: ${rows.filter((r) => !r.ok).map((r) => `${r.encounterId} settled ${r.settledPct} median ${r.medianRounds}`).join('; ') || 'none'}`);
    expect(rows.filter((r) => !r.ok)).toEqual([]);
  }, LONG);
});

const guards = (s: BattleState): Record<string, Action> =>
  Object.fromEntries(s.units.filter((u) => u.side === 'hero').map((u) => [u.uid, { use: 'guard', targets: [u.uid] }]));
describe('safety', () => {
  it('lands at most 60 percent of Poise on one hero in a round, and 45 with a wind-up', () => {
    const over: string[] = [];
    let top = 0, topWind = 0;
    for (const e of encounters) for (const idle of e.snarl ? [false, true] : [false]) for (const [a, b] of PAIRS) {
      let s = startBattle(e, gateParty(index, e.level, a, b), index, `safe|${e.id}`);
      for (let round = 0; round < 14 && !s.outcome; round++) {
        const intents = foeIntents(s, index, 'worst', 1)[0] ?? [];
        for (const h of s.units.filter((u) => u.side === 'hero')) {
          const on = (list: typeof intents) => list.reduce((n, i) => n + (i.amount && i.targets.includes(h.uid) ? i.amount[1] : 0), 0) * 100 / h.maxHp;
          const all = on(intents), wind = on(intents.filter((i) => i.tell === 'windup' && s.windUp?.lands === s.round && i.uid === s.windUp.foe));
          top = Math.max(top, all); topWind = Math.max(topWind, wind);
          if (all > 60 || wind > 45) over.push(`${e.id} ${a}+${b} round ${s.round}: ${all.toFixed(0)}, wind-up ${wind.toFixed(0)}`);
        }
        s = resolveRound(s, idle ? guards(s) : baselinePlans(s, index, 'safe'), index, `safe|${e.id}`).state;
      }
    }
    if (report) console.log(`most in a round ${top.toFixed(1)} percent of Poise, most from a wind-up ${topWind.toFixed(1)}`);
    expect(topWind).toBeGreaterThan(0);
    expect(over).toEqual([]);
  }, LONG);
});

type Plans = (s: BattleState, round: number) => Record<string, Action>;
interface Run { settled: boolean; shown: number[]; bothLit: number; used: Set<Id> }
/** Plays one battle to its end and notes the rounds in which Knots turned up and the skills that were used. */
function play(e: EncounterDef, party: PartySnapshot, seed: string, plans: Plans): Run {
  let s = startBattle(e, party, index, seed);
  const out: Run = { settled: false, shown: s.knots.length ? [s.round] : [], bothLit: 0, used: new Set() };
  for (let n = 0; n < 40 && !s.outcome; n++) {
    const p = plans(s, n), before = s;
    const next = resolveRound(s, p, index, seed);
    for (const x of Object.values(p)) out.used.add(x.use);
    if (next.events.some((x) => x.t === 'stagger')) out.bothLit++;
    s = next.state;
    if (s.knots.length && !s.outcome && (!before.windUp || s.windUp?.lands !== before.windUp.lands)) out.shown.push(s.round);
  }
  out.settled = s.outcome === 'settled';
  return out;
}
const solo = (s: BattleState, uid: string) => legalActions(s, uid, index);
/** Fray holds one end by core's default Standing Orders. Fray finishes a Splice but never opens one, so whoever is here opens it. */
const withFray = (away: 'a' | 'b', calling: CallingId, seed: string): Plans => (s) => {
  const here = away === 'a' ? 'b' : 'a';
  const mine = baselinePlans(s, index, seed)[here]!;
  const open = mine.use === 'splice' ? solo(s, here).find((o) => o.splice === 'open' && !o.disabled) : undefined;
  const plan: Action = open ? { use: 'splice', splice: 'open', targets: open.targetChoices[0]! } : mine;
  return { [here]: plan, [away]: echoAction(s, away, defaultOrders(index, calling, s.units[0]!.level), index, seed, { partnerAction: plan }).action };
};
/** Three rounds planned at once: the second and third are guesses from the state at the start, played out on another seed. */
const relay = (seed: string): Plans => {
  let volley: Record<string, Action>[] = [];
  return (s) => {
    if (!volley.length) {
      let guess = s;
      for (let i = 0; i < 3; i++) {
        const p = baselinePlans(guess, index, `${seed}|guess`);
        volley.push(p);
        if (!guess.outcome) guess = resolveRound(guess, p, index, `${seed}|guess`).state;
        if (guess.outcome) guess = s;
      }
    }
    return volley.shift()!;
  };
};

describe.each(snarls)('%s', (id, e) => {
  const n = full ? 315 : 63;
  const sweep = (plansFor: (a: CallingId, b: CallingId, seed: string) => Plans, dress = (p: PartySnapshot) => p): Run[] => Array.from({ length: n }, (_, i) => {
    const [a, b] = PAIRS[i % PAIRS.length]!, seed = `${id}|${i}`;
    return play(e, dress(gateParty(index, e.level, a, b)), seed, plansFor(a, b, seed));
  });
  const settled = (runs: Run[]): number => pct(runs.filter((r) => r.settled).length, runs.length);
  it('goes about as well with Fray in either seat', () => {
    const inA = settled(sweep((a, _b, seed) => withFray('a', a, seed))), inB = settled(sweep((_a, b, seed) => withFray('b', b, seed)));
    if (report) console.log(`${id}: settled with Fray as a ${inA}, as b ${inB}`);
    expect(Math.min(inA, inB)).toBeGreaterThanOrEqual(55);
    expect(Math.abs(inA - inB)).toBeLessThanOrEqual(10);
  }, LONG);
  it('can be planned three rounds at a time', () => {
    const got = settled(sweep((_a, _b, seed) => relay(seed)));
    if (report) console.log(`${id}: settled in Relay ${got}`);
    expect(got).toBeGreaterThanOrEqual(55);
  }, LONG);
  it('leaves room for the second Path skill (printed, never a failure)', () => {
    const big = new Map(CALLINGS.map((c) => [c, (index.all('skill') as SkillDef[]).filter((k) => k.calling === c && k.unlock === 20 && k.path).map((k) => k.id)]));
    // The suggested loadout leaves the level 20 skill out, so for this report each hero swaps it in for the last of the four.
    const dressed = (p: PartySnapshot): PartySnapshot => ({ ...p, heroes: p.heroes.map((h) => {
      const mine = big.get(h.build.calling)!.filter((k) => h.build.knownSkillIds.includes(k));
      return { ...h, build: { ...h.build, skillIds: [...mine, ...h.build.skillIds].slice(0, 4) } };
    }) });
    const runs = sweep((_a, _b, seed) => (s) => baselinePlans(s, index, seed), dressed);
    for (const c of CALLINGS) {
      expect(big.get(c)!.length, c).toBeGreaterThan(0);
      const own = runs.filter((_, i) => PAIRS[i % PAIRS.length]!.includes(c));
      const share = pct(own.filter((r) => big.get(c)!.some((k) => r.used.has(k))).length, own.length);
      if (report) console.log(`${id}: ${c} used a level 20 Path skill in ${share} percent of runs${share < 25 ? ' (WARNING: under 25)' : ''}`);
    }
  }, LONG);
  it('has its wind-up land on two heroes who leave the Knots alone', () => {
    const effect = index.get<SnarlDef>('snarl', e.snarl!)!.phases[0]!.knots.effectId;
    let s = startBattle(e, gateParty(index, e.level, 'breakwater', 'kelpwright'), index, 'idle'), landed = 0;
    for (let i = 0; i < 9 && !s.outcome; i++) {
      const next = resolveRound(s, guards(s), index, 'idle');
      landed += next.events.filter((x) => x.t === 'act' && x.use === effect).length;
      s = next.state;
    }
    expect(landed).toBeGreaterThan(0);
  });
});

/** Two people who are still learning: now and then a hero does something else that is allowed, picked at random. */
const slipping = (share: number, seed: string): Plans => {
  let x = 7;
  for (const ch of seed) x = (Math.imul(x, 31) + ch.charCodeAt(0)) >>> 0;
  const rnd = (): number => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 2 ** 32; };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  return (s) => Object.fromEntries(Object.entries(baselinePlans(s, index, seed)).map(([uid, plan]) => {
    if (rnd() >= share) return [uid, plan];
    const o = pick(solo(s, uid).filter((k) => !k.disabled && !k.splice && k.targetChoices.length));
    return [uid, { use: o.use, targets: pick(o.targetChoices) }];
  }));
};
describe('a pair who are still learning', () => {
  it('can expect to settle either Snarl, with a slip now and then', () => {
    const n = full ? 420 : 126;
    const got = snarls.map(([id, e]) => [0.15, 0.3].map((share) => pct(Array.from({ length: n }, (_, i) => {
      const [a, b] = PAIRS[i % PAIRS.length]!, seed = `slip|${id}|${share}|${i}`;
      return play(e, gateParty(index, e.level, a, b), seed, slipping(share, seed));
    }).filter((r) => r.settled).length, n)));
    if (report) snarls.forEach(([id], i) => console.log(`${id}: settled ${got[i]![0]} with 15 percent slips, ${got[i]![1]} with 30`));
    for (const [some, many] of got) { expect(some).toBeGreaterThanOrEqual(85); expect(many).toBeGreaterThanOrEqual(65); }
  }, LONG);
});

describe('The Long Quiet', () => {
  it('shows its lanterns in rounds 2, 5, 8 and 11, one for each seat, for every pair and every seed', () => {
    const e = index.encounter('ch7-enc-long-quiet');
    for (const [a, b] of PAIRS) {
      let lit = 0;
      for (let i = 0; i < (full ? 24 : 4); i++) {
        const seed = `lamps|${a}|${b}|${i}`;
        let sat = false;
        const run = play(e, gateParty(index, e.level, a, b), seed, (s) => {
          // The lantern of a hero who had to sit down for a moment becomes either's (engine rule).
          sat ||= s.units.some((u) => u.side === 'hero' && u.hp <= 0);
          if (s.knots.length && !sat) expect(s.knots.map((k) => [k.by, k.need])).toEqual([['a', 'any'], ['b', 'any']]);
          return baselinePlans(s, index, seed);
        });
        expect(run.shown).toEqual(run.shown.map((_, k) => 2 + 3 * k)); // 2, 5, 8, 11, and on in the same step
        expect(run.shown.length).toBeGreaterThanOrEqual(3);
        lit += run.bothLit;
      }
      expect(lit, `${a} and ${b} never lit both`).toBeGreaterThan(0);
    }
  }, LONG);
});

describe('maps', () => {
  it('draw a thousand times without the hand layouts', () => {
    const rows = mapGate({ index, seeds: 1000 });
    expect(rows.filter((r) => !r.ok)).toEqual([]);
    expect(rows.map((r) => `${r.regionId} ${r.kind}`)).toEqual(packs.flatMap((p) => [...new Set(p.chapter.expeditions.map((x) => x.kind)), 'far'].map((k) => `${p.region.id} ${k}`)));
  }, LONG);
  it('meet every pinned stop on every route, the Turn at row 7 among them', () => {
    for (const p of packs) for (const x of p.chapter.expeditions) {
      if (['ch7', 'ch8'].includes(p.id) && x.index === 2) expect(x.pins.find((pin) => pin.row === 7)?.defId).toBe(`${p.id}-turn`);
      for (let i = 0; i < 60; i++) {
        const map = generateExpedition({ seed: `pins|${i}`, chapterId: p.id, index: x.index, kind: x.kind, rules: p.region.rules, chartLevel: 1, rows: x.rows }, index);
        expect(validateMap(map, p.region.rules)).toEqual([]);
        for (const pin of x.pins) expect(map.nodes.filter((n) => n.row === pin.row).map((n) => n.defId)).toEqual([pin.defId]);
      }
    }
  });
  it.runIf(has('ch9'))('leave nothing to draw in the last expedition, and end it in a tie-up', () => {
    const last = packs.find((p) => p.id === 'ch9')!, x = last.chapter.expeditions[1]!;
    expect(x.pins.map((p) => [p.row, p.kind])).toEqual([[0, 'scene'], [1, 'untangle'], [2, 'scene'], [3, 'camp'], [4, 'tieup']]);
    expect(last.encounters.some((e) => e.snarl)).toBe(false);
    expect(last.chapter.snarlId).toBeUndefined();
  });
});

describe.runIf(has('ch9'))('Far Lines', () => {
  const far = (index.all('condition') as ConditionDef[]).filter((c) => c.kind === 'far-line');
  const foul = far.filter(isFoul), fair = far.filter((c) => !isFoul(c));
  const sample = ['ch7-enc-one-boot', 'ch7-enc-drift-line', 'ch7-enc-old-grudge', 'ch8-enc-teacup', 'ch8-enc-the-hum', 'ch8-enc-sunk-cost', 'ch9-enc-long-watch', 'ch9-enc-the-slack']
    .filter((id) => has(id.split('-')[0]!)).map((id) => index.encounter(id));
  const isKnotty = (e: EncounterDef) => e.band.rounds[1] === 8;
  const run = (e: EncounterDef, level: number, buffs: Id[], seeds: number, from = 0) => Array.from({ length: seeds }, (_, i) => {
    const [a, b] = PAIRS[(from + i) % PAIRS.length]!, seed = `far|${e.id}|${level}|${from + i}`;
    let s = startBattle({ ...e, level }, { ...gateParty(index, level, a, b), buffs }, index, seed), rounds = 0;
    while (!s.outcome && rounds < 40) { s = resolveRound(s, baselinePlans(s, index, seed), index, seed).state; rounds++; }
    return { settled: s.outcome === 'settled', rounds };
  });
  it('are six fair and six foul, and never both', () => {
    expect([fair.length, foul.length]).toEqual([6, 6]);
  });
  it('stay kind in all 36 pairs, over eight untanglings at levels 24, 27 and 30', () => {
    const seeds = full ? 100 : 3, low: string[] = [];
    let least = 100;
    fair.forEach((x, i) => foul.forEach((y, j) => {
      for (const [name, floor, list] of [['untangle', 85, sample.filter((e) => !isKnotty(e))], ['knotty', 72, sample.filter(isKnotty)]] as const) {
        const got = list.flatMap((e) => [24, 27, 30].flatMap((level) => run(e, level, [x.id, y.id], seeds, (i * 6 + j) * seeds)));
        const share = pct(got.filter((r) => r.settled).length, got.length);
        least = Math.min(least, share);
        if (share < floor) low.push(`${x.id} with ${y.id}, ${name}: ${share}`);
      }
    }));
    if (report) console.log(`Far Lines: the least settled of 36 pairs is ${least} percent`);
    expect(low).toEqual([]);
  }, LONG);
  it('never cost more than two rounds', () => {
    const median = (rounds: number[]) => rounds.sort((a, b) => a - b)[Math.floor(rounds.length / 2)]!;
    const seeds = full ? 105 : 21, slow: string[] = [];
    for (const e of sample) for (const level of [24, 27, 30]) {
      const plain = median(run(e, level, [], seeds).map((r) => r.rounds));
      for (const c of foul) { const m = median(run(e, level, [c.id], seeds).map((r) => r.rounds)); if (m > plain + 2) slow.push(`${c.id} on ${e.id}@${level}: ${plain} to ${m}`); }
    }
    expect(slow).toEqual([]);
  }, LONG);
});
