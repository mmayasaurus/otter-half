import { beforeAll, describe, expect, it } from 'vitest';
import { foeIntents, legalActions, previewAction, type BattleState, type ContentIndex } from '@/kits/rpg-engine';
import { begin, realIndex, SEED } from './fixture.test-util';
import { knotCaption, knotHelp, untiedBy } from './knots';
import { orderView, timingOf } from './order';
import { actionOf, carryForward, clearFrom, defaultTargets, draftFrom, EMPTY_DRAFT, mayFrazzle, optionFor, project, putSlot, settleDraft, slotFrom, toPayload } from './plan';
import { previewLine } from './preview';
import { answered, offerOf, partnerOffer, spliceVersions } from './splice';
import type { Draft, SignalsDoc, Slot } from './types';
import { unitNames } from './units';

let c: ContentIndex;
beforeAll(async () => { c = await realIndex(); });
const tug = (uid = 'f0'): Slot => ({ use: 'basic', targets: [uid] });
const withFocus = (s: BattleState, focus: number): BattleState => ({ ...s, units: s.units.map((u) => (u.side === 'hero' ? { ...u, focus } : u)) });
const down = (s: BattleState, uid: string): BattleState => ({ ...s, units: s.units.map((u) => (u.uid === uid ? { ...u, frazzled: true, hp: 0, focus: 0 } : u)) });

describe('plan builder', () => {
  it('plans later rounds on what the earlier ones cost', () => {
    const s = begin(c, 'fx0-two-threads');
    const dear = legalActions(withFocus(s, 3), 'a', c).find((o) => o.cost > 0 && !o.disabled)!;
    const first = slotFrom(dear, dear.targetChoices[0]!, 0, 'a', s);
    const at = project(withFocus(s, dear.cost), [first], 1, 'a', c);
    expect(at.state.round).toBe(2);
    expect(at.state.units.find((u) => u.uid === 'a')!.focus).toBe(1);
    expect(project(s, [first], 0, 'a', c).state).toBe(s);
  });

  it('never leaves a hole, and a change to round one opens what no longer fits', () => {
    const s = begin(c, 'fx0-two-threads');
    let d: Draft = EMPTY_DRAFT;
    d = putSlot(d, 2, tug(), s, 'a', c, 3);
    expect(d.slots).toHaveLength(1);
    d = putSlot(putSlot(d, 1, tug('f1'), s, 'a', c, 3), 2, tug('f1'), s, 'a', c, 3);
    expect(d.slots.map((x) => x.targets[0])).toEqual(['f0', 'f1', 'f1']);
    expect(settleDraft(d, s, 'a', c, 1).slots).toHaveLength(1);
    expect(clearFrom(d, 1).slots).toHaveLength(1);
  });

  it('keeps the choices when the fight may be over by then', () => {
    const s = begin(c, 'fx0-two-threads');
    const nearly = { ...s, units: s.units.map((u) => (u.side === 'foe' ? { ...u, hp: 1, ...(u.uid === 'f1' && { settled: true, hp: 0 }) } : u)) };
    const at = project(nearly, [tug()], 1, 'a', c);
    expect(at.over).toBe(true);
    expect(legalActions(at.state, 'a', c).find((o) => o.use === 'basic')!.disabled).toBeUndefined();
  });

  it('lets a Frazzled hero plan for getting up again', () => {
    const s = down(begin(c, 'fx0-two-threads'), 'a');
    const d = settleDraft(EMPTY_DRAFT, s, 'a', c, 3);
    expect(d.slots).toEqual([{ use: 'guard', targets: ['a'] }]);
    const at = project(s, d.slots, 1, 'a', c);
    const me = at.state.units.find((u) => u.uid === 'a')!;
    expect([at.raised, me.frazzled, me.focus]).toEqual([true, false, 1]);
    expect(putSlot(d, 1, tug(), s, 'a', c, 3).slots).toHaveLength(2);
  });

  it('aims: where the plan already goes, then a mark that is ready, then the loosest', () => {
    const s = begin(c, 'fx0-two-threads');
    const basic = optionFor(legalActions(s, 'a', c), { use: 'basic' })!;
    expect(defaultTargets(basic, s, [tug('f1')], 'a', c)).toEqual(['f1']);
    const loose = { ...s, units: s.units.map((u) => (u.uid === 'f1' ? { ...u, hp: 2 } : u)) };
    expect(defaultTargets(basic, loose, [], 'a', c)).toEqual(['f1']);
    const cashes = c.calling('breakwater').cashes[0];
    const marked: BattleState = withFocus({ ...s, units: s.units.map((u) => (u.uid === 'f1' ? { ...u, marks: [{ id: cashes, turns: 2, by: 'b' }] } : u)) }, 3);
    const casher = legalActions(marked, 'a', c).find((o) => o.targetKind === 'foe' && !o.disabled && previewAction(marked, 'a', { use: o.use, targets: ['f1'] }, c).hits[0]?.cashReady);
    if (casher) expect(defaultTargets(casher, marked, [], 'a', c)).toEqual(['f1']);
  });

  it('falls back to Guard in later rounds and to the basic move behind a Splice', () => {
    const s = begin(c, 'fx0-two-threads', 'breakwater', 'whipcord', 5, 4);
    const options = legalActions(s, 'a', c);
    const basic = optionFor(options, { use: 'basic' })!;
    expect(slotFrom(basic, ['f0'], 0, 'a', s).orElse).toBeUndefined();
    expect(slotFrom(basic, ['f0'], 1, 'a', s).orElse).toEqual({ use: 'guard', targets: ['a'] });
    const half = optionFor(options, { use: 'splice', splice: 'open' })!;
    expect(slotFrom(half, half.targetChoices[0]!, 0, 'a', s).orElse?.use).toBe('basic');
  });

  it('carries unplayed rounds over, and drops one that cannot be done any more', () => {
    const s = begin(c, 'fx0-two-threads');
    const plan = [tug('f0'), tug('f1'), tug('f1')].map(actionOf);
    const next = { ...s, round: 2 };
    const kept = carryForward(plan, 1, next, 'a', c, 3);
    expect(kept.map((x) => [x.targets[0], x.carried])).toEqual([['f1', true], ['f1', true]]);
    const gone = { ...next, units: next.units.map((u) => (u.uid === 'f1' ? { ...u, settled: true, hp: 0 } : u)) };
    expect(carryForward(plan, 1, gone, 'a', c, 3)).toEqual([]);
    expect(carryForward(plan, 3, next, 'a', c, 3)).toEqual([]);
  });

  it('seals under 2 KB, without anything of its own in the payload, and reads it back', () => {
    const s = begin(c, 'fx0-two-threads');
    const slots = [0, 1, 2].map((i) => ({ ...tug(), orElse: { use: 'guard', targets: ['a'] }, ...(i === 0 && { carried: true as const }) }));
    const d: Draft = { ...EMPTY_DRAFT, slots, signals: ['cover-me', 'untying'], assist: { round: 1, tokenId: 't'.repeat(40), targets: ['f0'] } };
    const p = toPayload(d);
    expect(JSON.stringify(p).length).toBeLessThan(2048);
    expect(JSON.stringify(p)).not.toContain('carried');
    expect(p.signal).toBe('cover-me');
    expect(draftFrom(p, ['cover-me', 'untying']).slots).toHaveLength(3);
    expect(s.round).toBe(1);
  });

  it('warns when everything together could reach my Poise', () => {
    const s = begin(c, 'fx0-two-threads');
    const poise = s.units[0]!.hp;
    expect(mayFrazzle(s, 'a', [{ targets: ['a'], amount: [1, poise] }])).toBe(true);
    expect(mayFrazzle(s, 'a', [{ targets: ['b'], amount: [1, poise] }])).toBe(false);
    expect(mayFrazzle(s, 'a', [{ targets: ['a'], amount: [1, poise - 1] }])).toBe(false);
  });
});

describe('order and timing', () => {
  it('sets up before it cashes in within a lane, whoever does which', () => {
    const s = begin(c, 'fx0-two-threads');
    const v = orderView(s, 'a', { use: 'x', speed: 'steady', cashes: true }, { use: 'y', speed: 'steady', cashes: false }, foeIntents(s, c, SEED, 1)[0]!);
    const steady = v.lanes.find((l) => l.speed === 'steady')!.tokens;
    expect(steady.slice(0, 2).map((t) => t.uid)).toEqual(['b', 'a']);
    expect(v.partnerUnknown).toBe(false);
  });
  it('draws a finished Splice in Swift and turns the lanes round on a reversed round', () => {
    const s: BattleState = { ...begin(c, 'fx0-two-threads'), round: 4, rules: [{ k: 'reverseOrderEvery', n: 4 }] };
    const v = orderView(s, 'a', { use: 'splice', speed: 'swift', cashes: false, splice: 'open' }, { use: 'splice', speed: 'swift', cashes: false, splice: 'finish' }, []);
    expect(v.lanes.map((l) => l.speed)).toEqual(['slow', 'steady', 'swift']);
    expect(v.lanes[2]!.tokens.map((t) => t.kind)).toEqual(['splice']);
  });
  it('says something true about marks for every pair of Callings', () => {
    let timely = 0;
    for (const a of ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'] as const) {
      const s = withFocus(begin(c, 'fx0-two-threads', a, 'whipcord'), 3);
      for (const o of legalActions(s, 'a', c)) {
        if (o.disabled || !o.targetChoices[0]) continue;
        const p = previewAction(s, 'a', { use: o.use, targets: o.targetChoices[0], ...(o.splice && { splice: o.splice }) }, c);
        const t = timingOf(s, 'a', o.use, p, c);
        if (t?.k === 'timely') timely += 1;
        if (t?.k === 'timely' || t?.k === 'next') expect(p.marks.some((m) => m.id === t.mark)).toBe(true);
      }
    }
    expect(timely).toBeGreaterThan(0);
  });
});

describe('preview words', () => {
  it('is two sentences at most, filled in, for every legal move', () => {
    const s = withFocus(begin(c, 'fx0-granny', 'kelpwright', 'lightkeeper', 5, 4), 3);
    const names = unitNames(s, c, { a: 'Alder', b: 'Birch' });
    for (const o of legalActions(s, 'a', c)) {
      if (o.disabled) continue;
      const action = { use: o.use, targets: o.targetChoices[0]!, ...(o.splice && { splice: o.splice }) };
      const text = previewLine(previewAction(s, 'a', action, c), s, 'a', names, c, { use: o.use });
      expect(text.main).not.toMatch(/[{}]|undefined|…/);
      expect(text.main.split(/[.!] /).length).toBeLessThanOrEqual(3);
    }
  });
  it('numbers Loose Ends of one kind', () => {
    const names = unitNames(begin(c, 'fx0-two-threads'), c, { a: 'Alder', b: 'Birch' });
    expect(names.f0).toMatch(/ 1$/);
    expect(names.f1).toMatch(/ 2$/);
  });
});

describe('Splices', () => {
  const doc = (over: Partial<SignalsDoc>): SignalsDoc => ({ v: 1, runId: 'r', memberId: 'm-b', epoch: 3, signals: [], splice: { round: 4, half: 'open' }, ...over });
  it('offers both versions once there are three pips', () => {
    const slack = begin(c, 'fx0-two-threads', 'breakwater', 'whipcord', 5, 2);
    expect(spliceVersions(slack, 'a', legalActions(slack, 'a', c), c)).toEqual([]);
    const s = begin(c, 'fx0-two-threads', 'breakwater', 'whipcord', 5, 3);
    expect(spliceVersions(s, 'a', legalActions(s, 'a', c), c).map((v) => [v.name, v.id, v.ready])).toEqual([
      ['Seawall Whipping', 'breakwater-whipcord', true], ['Snapline Swell', 'whipcord-breakwater', true],
    ]);
    expect(spliceVersions(down(s, 'b'), 'a', legalActions(down(s, 'b'), 'a', c), c)).toEqual([]);
  });
  it('discloses the round and the half, never more, and only behind a seal of this exchange', () => {
    const offer = offerOf({ slots: [tug(), { use: 'splice', splice: 'open', targets: ['f0', 'f1'] }] }, 3);
    expect(offer).toEqual({ round: 4, half: 'open' });
    expect(partnerOffer(doc({}), 3, true, 3)).toEqual({ round: 4, slot: 1, theirs: 'open', mine: 'finish' });
    expect(partnerOffer(doc({}), 3, false, 3)).toBeNull();
    expect(partnerOffer(doc({ epoch: 2 }), 3, true, 3)).toBeNull();
    expect(partnerOffer(doc({}), 3, true, 1)).toBeNull();
    expect(answered(partnerOffer(doc({}), 3, true, 3)!, [tug(), { use: 'splice', splice: 'finish', targets: ['f0'] }])).toBe(true);
  });
});

describe('Knots', () => {
  const coiled = (knots: BattleState['knots'], lands: number): BattleState => {
    const s = withFocus(begin(c, 'fx0-the-muddle'), 3);
    return { ...s, knots, windUp: { foe: 's0', lands, effectId: 'x' } };
  };
  const knot = (id: string, by: 'a' | 'b' | 'either', need: 'any' | 'soaked' = 'any'): BattleState['knots'][number] => ({ id, by, need, untied: false, src: 's0' });
  it('knows who can help with what', () => {
    const s = coiled([knot('k1', 'a'), knot('k2', 'b')], 1);
    const help = knotHelp(s, 'a', 'b', c);
    expect(help[0]!.by.b).toEqual([]);
    expect(help[1]!.by.a).toEqual([]);
    expect(help[0]!.by.a.length).toBeGreaterThan(0);
    expect(knotCaption(s, 'a', help)).toMatchObject({ k: 'partner' });
  });
  it('says Guard when it lands now and nobody can reach it', () => {
    const s = coiled([knot('k1', 'a'), knot('k2', 'a')], 1);
    expect(knotCaption(s, 'b', knotHelp(s, 'a', 'b', c))).toEqual({ k: 'guard' });
    const later = coiled([knot('k1', 'either')], 2);
    expect(knotCaption(later, 'a', knotHelp(later, 'a', 'b', c))).toEqual({ k: 'both' });
  });
  it('marks the loop my move goes for', () => {
    const s = coiled([knot('k1', 'either')], 2);
    const mover = legalActions(s, 'a', c).find((o) => !o.disabled && o.targetKind === 'foe' && previewAction(s, 'a', { use: o.use, targets: ['s0'] }, c).unties > 0);
    expect(mover).toBeDefined();
    expect(untiedBy(s, 'a', { use: mover!.use, targets: ['s0'] }, c)).toEqual(['k1']);
    expect(untiedBy(s, 'a', { use: 'guard', targets: ['a'] }, c)).toEqual([]);
  });
});
