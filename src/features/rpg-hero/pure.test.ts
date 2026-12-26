import { describe, expect, it } from 'vitest';
import { firstLetters } from './screens/steps/NameStep';
import { CORE_IDS, defaultLoadout, defaultOrders, knownSkillsAt, loadIndex, offerKnacks, spliceName } from '@/kits/rpg-content';
import { deriveStats, TRAITS, validateBuild } from '@/kits/rpg-engine';
import type { CallingId, HeroBuild, Id, StandingOrders, TraitId } from '@/kits/rpg-engine';
import { DEFAULT_ORDERS } from '@/kits/rpg-save';
import { heroBuild, itemSeed } from '@/kits/rpg-save/testing';
import { mintItem } from '@/kits/rpg-engine';
import { callings, gearArt, leanOf, origins, sentenceOf, skillsOf } from './core';
import {
  firstIncomplete, isComplete, isCreationArray, nameSuggestions, newDraft, readDraft, shuffleLook, STEPS, swapTraits, toggleTemperament,
  withSuggestion, type HeroDraft,
} from './draft';
import {
  buildLocked, fillLoadout, legalSpread, pendingChoices, pointsLeft, repickPath, same, statRows, suggestTraits, swapSkill, syncPlan, traitPoints,
  traitSum, type Traits,
} from './growth';
import { knackState, offerFor, pairLinks, settleKnack } from './pair';
import { allowedStep, resolve } from './routes';

const index = await loadIndex();
const ALL = CORE_IDS.callings as readonly CallingId[];
const spread = (brawn: number, finesse: number, wits: number, heart: number): Traits => ({ brawn, finesse, wits, heart });
const hero = (calling: CallingId, level: number, over: Partial<HeroBuild> = {}): HeroBuild =>
  ({ ...heroBuild('Mo', calling, index, level), memberId: 'm-a', equip: {}, traits: spread(2, 1, 1, 0), ...over });
const done = (over: Partial<HeroDraft> = {}): HeroDraft => ({
  ...newDraft({ id: 'm-a', color: '#4F9D8F' }, 'u1', 1), name: 'Mo', origin: 'sorter', temperaments: ['wry', 'sunny'], calling: 'whipcord',
  traits: spread(1, 2, 1, 0), ...over,
});

describe('the draft', () => {
  it('starts complete enough to go on, and the same for the same ids', () => {
    const d = newDraft({ id: 'm-a', color: '#4F9D8F' }, 'u1', 1);
    expect(d.seed).toBe('hero|m-a|u1');
    expect(isComplete('look', d)).toBe(true);
    expect(newDraft({ id: 'm-a', color: '#4F9D8F' }, 'u1', 1).look).toEqual(d.look);
  });

  it('names the first step that wants something', () => {
    const steps: [Partial<HeroDraft>, string][] = [
      [{ name: '  ' }, 'name'], [{ origin: undefined }, 'origin'], [{ temperaments: ['wry'] }, 'temperaments'],
      [{ temperaments: ['wry', 'wry'] }, 'temperaments'], [{ calling: undefined }, 'calling'], [{ traits: spread(2, 2, 0, 0) }, 'traits'], [{}, 'sign'],
    ];
    for (const [over, want] of steps) expect(firstIncomplete(done(over))).toBe(want);
    expect(firstIncomplete(done({ name: '', calling: undefined }))).toBe('name');
  });

  it('never shows a step past the first unfinished one', () => {
    expect(allowedStep('traits', done({ name: '' }))).toBe('name');
    expect(allowedStep('look', done({ name: '' }))).toBe('look');
    expect(allowedStep(undefined, done({ step: 'origin' }))).toBe('origin');
    expect(allowedStep('nonsense', done({ step: 'sign', name: '' }))).toBe('name');
    expect(allowedStep('sign', done())).toBe('sign');
  });

  it('reads back what it stored and repairs what it cannot draw', () => {
    const d = done();
    expect(readDraft(JSON.parse(JSON.stringify(d)))).toEqual(JSON.parse(JSON.stringify(d)));
    expect(readDraft(undefined)).toBeUndefined();
    expect(readDraft({ v: 2 })).toBeUndefined();
    expect(readDraft({ ...d, look: { kin: 'dragon' }, step: 'somewhere' })).toMatchObject({ step: 'look', look: { kin: 'otter' } });
  });

  it('shuffles by count, so a reload shows the same Tender', () => {
    const d = done();
    const one = shuffleLook(d);
    expect(one.shuffles).toBe(1);
    expect(shuffleLook(d)).toEqual(one);
    expect(shuffleLook({ ...d, ...one }).look).not.toEqual(one.look);
  });

  it('keeps two Temperaments: a third replaces the older one', () => {
    expect(toggleTemperament([], 'wry')).toEqual(['wry']);
    expect(toggleTemperament(['wry', 'sunny'], 'bold')).toEqual(['sunny', 'bold']);
    expect(toggleTemperament(['wry', 'sunny'], 'wry')).toEqual(['sunny']);
  });

  it('cuts a long name after twelve whole characters, without dots', () => {
    expect(firstLetters('Pepperwort Longname')).toBe('Pepperwort L');
    expect(firstLetters('Zoe\u0308 of the Long Pier')).toBe('Zoe\u0308 of the L');
    expect(firstLetters('Mo')).toBe('Mo');
  });

  it('suggests names three at a time without repeating one within the list', () => {
    const all = Array.from({ length: 20 }, (_, i) => nameSuggestions('s', i)).flat();
    expect(new Set(all).size).toBe(60);
    expect(nameSuggestions('s', 20)).toEqual(nameSuggestions('s', 0));
  });

  it('fills Traits in until the player touches them', () => {
    expect(withSuggestion(done({ traits: undefined, origin: 'clerk' }), index).traits).toEqual(spread(1, 2, 1, 0));
    const mine = done({ traits: spread(0, 1, 1, 2), traitsTouched: true });
    expect(withSuggestion({ ...mine, calling: 'rigger' }, index).traits).toEqual(spread(0, 1, 1, 2));
    expect(swapTraits(spread(2, 1, 1, 0), 'brawn', 'heart')).toEqual(spread(0, 1, 1, 2));
  });
});

describe('Traits', () => {
  it('suggests 2, 1, 1, 0 for every Calling and lean', () => {
    expect(suggestTraits('finesse', 'brawn', 'wits')).toEqual(spread(1, 2, 1, 0));
    for (const c of callings(index)) {
      for (const lean of [undefined, ...TRAITS]) {
        const t = suggestTraits(c.keyTrait, c.secondTrait, lean);
        expect(isCreationArray(t)).toBe(true);
        expect(t[c.keyTrait]).toBe(2);
        expect(t[c.secondTrait]).toBe(1);
        if (lean && lean !== c.keyTrait) expect(t[lean]).toBe(1);
      }
    }
  });

  it('lets Second Career lean where the player says', () => {
    const by = (id: Id) => origins(index).find((o) => o.id === id);
    expect(leanOf(by('second-career'), undefined)).toBe('wits');
    expect(leanOf(by('second-career'), 'heart')).toBe('heart');
    expect(leanOf(by('deckhand'), 'heart')).toBe('brawn');
  });

  it('brings a point every five levels, and the engine agrees', () => {
    expect([1, 4, 5, 9, 10, 29, 30].map(traitPoints)).toEqual([4, 4, 5, 5, 6, 9, 10]);
    for (const level of [1, 5, 10, 15, 20, 25, 30]) {
      const codes = (n: number) => validateBuild(hero('breakwater', level, { traits: spread(4, 4, n, 0), path: level >= 10 ? 'bulwark' : undefined }), level, index);
      const left = traitPoints(level) - 8;
      if (left >= 0) expect(codes(left)).toEqual([]);
      expect(codes(Math.max(0, left + 1))).toContain('trait-total');
    }
  });

  it('keeps the shape of a creation array', () => {
    expect(legalSpread(spread(3, 2, 0, 0), 5)).toBe(false);
    expect(legalSpread(spread(3, 1, 1, 0), 5)).toBe(true);
    expect(legalSpread(spread(2, 2, 1, 0), 5)).toBe(true);
    expect(legalSpread(spread(3, 1, 1, 0), 4)).toBe(false);
    expect(legalSpread(spread(5, 1, 1, 0), 30)).toBe(false);
    expect(legalSpread(spread(2, 1, 1, 0), 30)).toBe(true);
    expect(legalSpread(spread(1, 1, 1, 1), 5)).toBe(false);
    expect(legalSpread(spread(1.5, 1, 1, 2), 9)).toBe(false);
    let count = 0;
    const n = [0, 1, 2, 3, 4];
    for (const a of n) for (const b of n) for (const c of n) for (const d of n) if (a + b + c + d === 5 && legalSpread(spread(a, b, c, d), 5)) count++;
    expect(count).toBe(28);
    expect(pointsLeft(spread(2, 1, 1, 0), 12)).toBe(2);
  });
});

describe('what a level brings', () => {
  const none = { filled: [] as Id[], hasPair: true, mineSealed: false };
  it('lists Knack, Path, Traits and skills in that order', () => {
    const h = hero('whipcord', 12);
    expect(pendingChoices(h, 12, none, { skills: [] }).map((p) => p.kind)).toEqual(['knack', 'path', 'trait', 'skill']);
    expect(pendingChoices(h, 12, { ...none, mineSealed: true }, { skills: h.knownSkillIds }).map((p) => p.kind)).toEqual(['path', 'trait']);
    expect(pendingChoices(h, 12, { ...none, hasPair: false }, { skills: h.knownSkillIds })[0]).toMatchObject({ kind: 'path' });
    expect(pendingChoices(h, 12, { ...none, filled: ['kn-1-shared-knots'] }, { skills: h.knownSkillIds })[0]).toMatchObject({ kind: 'path' });
    expect(pendingChoices(h, 16, { ...none, filled: ['kn-1-shared-knots'] }, { skills: [] })[0]).toMatchObject({ kind: 'knack', level: 16 });
  });
  it('has nothing to say at level 1 once the skills were seen', () => {
    const h = hero('rigger', 1);
    expect(pendingChoices(h, 1, none, { skills: h.knownSkillIds })).toEqual([]);
  });

  it('gives a Tender who joins at level 12 all 8 skills, 4 equipped and 2 points', () => {
    for (const id of ALL) {
      expect(knownSkillsAt(index, id, 12)).toHaveLength(8);
      expect(defaultLoadout(index, id, 12)).toHaveLength(4);
    }
    expect(pointsLeft(spread(2, 1, 1, 0), 12)).toBe(2);
  });

  it('fills the fourth place at level 3 and plans nothing twice', () => {
    for (const id of ALL) {
      const young = hero(id, 1);
      expect(young.skillIds).toHaveLength(3);
      const orders = defaultOrders(index, id, 1);
      const plan = syncPlan(index, young, 3, orders);
      expect(plan.hero?.skillIds).toHaveLength(4);
      expect(plan.hero?.skillIds?.slice(0, 3)).toEqual(young.skillIds);
      expect(syncPlan(index, { ...young, ...plan.hero }, 3, plan.orders ?? orders)).toEqual({});
    }
  });

  it('replaces only Orders that nobody wrote', () => {
    const h = hero('whipcord', 3);
    expect(syncPlan(index, h, 3, structuredClone(DEFAULT_ORDERS)).orders).toEqual(defaultOrders(index, 'whipcord', 3));
    const own: StandingOrders = { stance: 'bold', rules: [{ when: { k: 'always' }, use: 'guard', target: 'self' }] };
    expect(syncPlan(index, h, 3, own)).toEqual({});
    // a set from an earlier level counts as untouched once content has a later one
    const calling = index.calling('whipcord');
    const later = { ...calling, defaultOrders: [...calling.defaultOrders, { from: 3, orders: own }] };
    const other = { ...index, get: (k: string, id: Id) => (k === 'calling' && id === 'whipcord' ? later : index.get(k as 'skill', id)), calling: () => later };
    expect(syncPlan(other as unknown as typeof index, h, 3, defaultOrders(index, 'whipcord', 1)).orders).toBeDefined();
  });

  it('drops skills it no longer knows and never repeats one', () => {
    const known = knownSkillsAt(index, 'whipcord', 5);
    expect(fillLoadout(index, { calling: 'whipcord', skillIds: ['gone', known[1]!, known[1]!] }, known, 5)).toHaveLength(4);
    expect(new Set(fillLoadout(index, { calling: 'whipcord', skillIds: [] }, known, 5)).size).toBe(4);
  });

  it('trades one Path for the other in place', () => {
    const [p, q] = index.calling('whipcord').pathIds;
    const one = repickPath(index, hero('whipcord', 20), 20, p);
    const [first, second] = skillsOf(index, 'whipcord', p).map((s) => s.id);
    const [third, fourth] = skillsOf(index, 'whipcord', q).map((s) => s.id);
    expect(one.knownSkillIds).toContain(first);
    const h = hero('whipcord', 20, { ...one, skillIds: [first!, 'wc-wring-out', second!, 'wc-sidestep'] });
    const two = repickPath(index, h, 20, q);
    expect(two.skillIds).toEqual([third, 'wc-wring-out', fourth, 'wc-sidestep']);
    expect(two.knownSkillIds).not.toContain(first);
    // at level 10 the second skill of a Path is still to come
    const low = repickPath(index, { ...h, skillIds: ['wc-wring-out', second!, 'wc-sidestep', first!] }, 10, q);
    expect(low.skillIds).toHaveLength(4);
    expect(low.skillIds.every((id) => low.knownSkillIds.includes(id))).toBe(true);
    expect(low.skillIds[3]).toBe(third);
    expect(validateBuild({ ...h, ...two, traits: spread(2, 1, 1, 0) }, 20, index)).toEqual(['trait-unspent']);
  });

  it('swaps two places, or one with a skill from outside', () => {
    expect(swapSkill(['a', 'b', 'c'], 'a', 'c')).toEqual(['c', 'b', 'a']);
    expect(swapSkill(['a', 'b', 'c'], 'b', 'x')).toEqual(['a', 'x', 'c']);
    expect(swapSkill(['a', 'b', 'c'], 'x', 'b')).toEqual(['a', 'x', 'c']);
    expect(swapSkill(['a'], 'x', 'y')).toEqual(['a']);
  });

  it('locks Path and Traits only while an open run has begun', () => {
    type Run = Parameters<typeof buildLocked>[0][number];
    const run = (r: object): Run => ({ status: 'open', ...r }) as Run;
    expect(buildLocked([])).toBe(false);
    expect(buildLocked([undefined, run({})])).toBe(false);
    expect(buildLocked([run({ battle: { phase: 'plan' } })])).toBe(true);
    expect(buildLocked([run({ battle: { phase: 'done' } })])).toBe(false);
    expect(buildLocked([run({ scene: { at: 'x', history: [] } })])).toBe(false);
    expect(buildLocked([run({ scene: { at: 'x', history: [{ beat: 'b', by: 'both' }] } })])).toBe(true);
    expect(buildLocked([run({ status: 'done', battle: { phase: 'plan' } })])).toBe(false);
  });
});

describe('numbers', () => {
  it('adds up to what a battle would use', () => {
    const mint = (id: Id, owner: string) => mintItem(itemSeed(id, { rarity: 2 }, index), { uid: `${owner}.${id}`, ownerId: owner, foundBy: owner, foundAt: 1 });
    const mine = [mint('it-second-best-oar', 'm-a'), mint('it-needle', 'm-a'), mint('it-ticket-punch', 'm-a')];
    const theirs = [mint('it-thread', 'm-b')];
    const knacks = ['kn-1-shared-knots', 'kn-2-one-more-paw', 'kn-3-old-hands'];
    for (const id of ALL) {
      const h = hero(id, 24);
      const rows = statRows(index, h, 24, knacks, mine, theirs);
      const real = deriveStats(h, 24, mine, knacks, index, theirs);
      const add = (k: 'poise' | 'power' | 'ward') => rows.reduce((n, r) => n + r[k], 0);
      expect([add('poise'), add('power'), add('ward')]).toEqual([real.maxPoise, real.power, real.ward]);
      expect(rows[1]!.poise).toBeGreaterThan(0);
    }
    expect(gearArt(index, { tool: mine[0], charm: undefined })).toEqual([index.item('it-second-best-oar').art]);
  });
  it('introduces a Tender in one sentence', () => {
    expect(sentenceOf(index, hero('whipcord', 1, { origin: 'sorter', temperaments: ['wry', 'sunny'] }))).toBe('Mo, a Mail Sorter turned Whipcord. Mostly Wry, a little Sunny.');
  });
  it('compares by value', () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(same({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(same([1, 2], [2, 1])).toBe(false);
    expect(same({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });
});

describe('the pair', () => {
  const TOTAL: Record<string, number[]> = {
    breakwater: [2, 1, 2, 2, 1], whipcord: [2, 1, 1, 2], weatherhand: [1, 2, 2], kelpwright: [2, 2], lightkeeper: [1],
  };
  it('counts the links of all 15 mixed pairs, both ways round', () => {
    let two = 0;
    ALL.forEach((x, i) => ALL.slice(i + 1).forEach((y, j) => {
      const links = pairLinks(index.calling(x), index.calling(y));
      expect(links, `${x} and ${y}`).toHaveLength(TOTAL[x]![j]!);
      expect(pairLinks(index.calling(y), index.calling(x))).toHaveLength(links.length);
      if (links.length === 2) two++;
    }));
    expect(two).toBe(9);
    for (const x of ALL) expect(pairLinks(index.calling(x), index.calling(x))).toEqual([]);
  });
  it('names the Splices of a Whipcord and a Breakwater', () => {
    expect(spliceName(index, 'breakwater', 'whipcord')).toBe('Seawall Whipping');
    expect(spliceName(index, 'whipcord', 'breakwater')).toBe('Snapline Swell');
  });
  it('offers both phones the same three', () => {
    const [a, b] = [{ id: 'm-2', calling: 'whipcord' as const }, { id: 'm-1', calling: 'breakwater' as const }];
    for (const tier of [1, 2, 3] as const) {
      expect(offerFor(index, a, b, tier, 'seed')).toEqual(offerFor(index, b, a, tier, 'seed'));
      expect(offerFor(index, a, b, tier, 'seed')).toEqual(offerKnacks(index, 'breakwater', 'whipcord', tier, 'seed'));
    }
  });

  const seal = (status: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both') => ({ status });
  it('knows every state of a tier', () => {
    const base = { level: 8, tier: 1 as const, hasPair: true, filled: [] as Id[], seal: seal('draft') };
    expect(knackState({ ...base, hasPair: false })).toBe('no-pair');
    expect(knackState({ ...base, level: 7 })).toBe('ahead');
    expect(knackState(base)).toBe('open');
    expect(knackState({ ...base, seal: seal('mine-sealed') })).toBe('mine-sealed');
    expect(knackState({ ...base, seal: seal('theirs-sealed') })).toBe('theirs-sealed');
    expect(knackState({ ...base, seal: seal('both') })).toBe('reveal');
    expect(knackState({ ...base, level: 16, tier: 2 })).toBe('queued');
    expect(knackState({ ...base, level: 16, tier: 2, filled: ['x'] })).toBe('open');
    expect(knackState({ ...base, filled: ['x'], hasPair: false })).toBe('chosen');
    expect(knackState({ ...base, filled: ['x'], seal: seal('both'), revealed: false })).toBe('reveal');
    expect(knackState({ ...base, filled: ['x'], seal: seal('both'), revealed: true })).toBe('chosen');
    expect(knackState({ ...base, filled: ['x'], revealed: false })).toBe('chosen');
  });

  it('settles In Sync, by Sway and by coin', () => {
    const o = { a: 'x', b: 'y', seatA: 'm-a', seatB: 'm-b', sway: null, seed: 's', tier: 1 as const };
    expect(settleKnack({ ...o, b: 'x', sway: 'm-a' })).toEqual({ winner: 'x', how: 'in-sync' });
    expect(settleKnack({ ...o, sway: 'm-a' })).toEqual({ winner: 'x', how: 'sway', swayTo: 'm-b' });
    expect(settleKnack({ ...o, sway: 'm-b' })).toEqual({ winner: 'y', how: 'sway', swayTo: 'm-a' });
    const coins = Array.from({ length: 40 }, (_, i) => settleKnack({ ...o, seed: `s${i}` }));
    expect(new Set(coins.map((c) => c.winner)).size).toBe(2);
    for (const c of coins) expect(c).toMatchObject({ how: 'coin', swayTo: c.winner === 'x' ? 'm-b' : 'm-a' });
    expect(settleKnack({ ...o, sway: 'somebody-who-left' }).how).toBe('coin');
  });
});

describe('addresses', () => {
  const who = { me: 'm-a', partner: 'm-b' as string | null, mine: true, theirs: true, dev: true };
  it.each([
    ['/', who, { at: 'redirect', to: '/h/m-a/sheet' }],
    ['/', { ...who, mine: false }, { at: 'redirect', to: '/new' }],
    ['/new', { ...who, mine: false }, { at: 'wizard', step: undefined }],
    ['/new/traits', { ...who, mine: false }, { at: 'wizard', step: 'traits' }],
    ['/new/traits', who, { at: 'redirect', to: '/h/m-a/sheet' }],
    ['/welcome', who, { at: 'welcome' }],
    ['/h/m-a', who, { at: 'sheet', memberId: 'm-a', tab: 'sheet' }],
    ['/h/m-a/orders', who, { at: 'sheet', memberId: 'm-a', tab: 'orders' }],
    ['/h/m-a', { ...who, mine: false }, { at: 'redirect', to: '/new' }],
    ['/h/m-b/knacks', who, { at: 'sheet', memberId: 'm-b', tab: 'knacks' }],
    ['/h/m-b', { ...who, theirs: false }, { at: 'empty', memberId: 'm-b' }],
    ['/h/other', { ...who, partner: null, theirs: false }, { at: 'empty', memberId: null }],
    ['/h/stranger', who, { at: 'redirect', to: '/h/m-a/sheet' }],
    ['/h/m-a/pockets', who, { at: 'redirect', to: '/h/m-a/sheet' }],
    ['/h/m-a/sheet/more', who, { at: 'redirect', to: '/h/m-a/sheet' }],
    ['/dev', who, { at: 'dev' }],
    ['/dev', { ...who, dev: false }, { at: 'redirect', to: '/h/m-a/sheet' }],
  ])('%s', (path, w, want) => { expect(resolve(path, w)).toEqual(want); });
  it('lists six steps and the signature', () => { expect(STEPS).toHaveLength(7); expect(traitSum(spread(2, 1, 1, 0))).toBe(4); });
  it('keeps the trait ids of the engine', () => { expect(TRAITS satisfies readonly TraitId[]).toHaveLength(4); });
});
