import { describe, expect, it, vi } from 'vitest';
import { hash32, type Cond, type Effect, type ItemInstance, type Order, type SkillDef, type TargetRule } from '@/kits/rpg-engine';
import { frayLine } from './countdown';
import { diceLayout, oddsPhrase, plainBand, rollSentence, sumLine, validDice } from './dice';
import { BELL, GANSEY, ITEMS, NAMES, OAR, OLD_OAR, PARTY, RECEIPT } from './gallery/samples';
import { graphemes } from './graphemes';
import { compareItems } from './item-view';
import { whole } from './num';
import { orderText } from './order-text';
import { rewardCount, rewardHeading, toRewardView } from './reward-view';
import { sealStateOf } from './seal';
import { skillMarks } from './skill-view';
import { tintOf } from './tint';
import { typeTimes } from './typewriter';

describe('skillMarks', () => {
  const of = (effects: Effect[]): ReturnType<typeof skillMarks> => skillMarks({ effects } as SkillDef);
  it('walks cash and both branches of if, without repeats, in the fixed order', () => {
    expect(of([
      { op: 'mark', mark: 'lit', turns: 1 }, { op: 'mark', mark: 'lit', turns: 1 },
      { op: 'cash', mark: 'warmed', bonusPct: 50, then: [{ op: 'mark', mark: 'dizzy', turns: 1 }] },
      { op: 'if', cond: { k: 'always' }, then: [{ op: 'mark', mark: 'soaked', turns: 1 }], else: [{ op: 'cash', mark: 'soaked', bonusPct: 50 }] },
    ])).toEqual({ applies: ['soaked', 'dizzy', 'lit'], cashes: ['soaked', 'warmed'] });
  });
  it('is empty for a plain hit', () => expect(of([{ op: 'hit', power: 50 }])).toEqual({ applies: [], cashes: [] }));
});

describe('orderText', () => {
  const names = { skill: (id: string) => ({ 'cold-shoulder': 'Cold Shoulder' })[id] };
  const say = (when: Cond, use = 'basic', target: TargetRule = 'self'): string => orderText({ when, use, target } as Order, names);
  it.each<[Cond, string]>([
    [{ k: 'always' }, 'Always'], [{ k: 'selfPoiseBelow', pct: 40 }, 'When my Poise is under 40%'],
    [{ k: 'partnerPoiseBelow', pct: 25 }, "When my partner's Poise is under 25%"], [{ k: 'partnerFrazzled' }, 'When my partner is Frazzled'],
    [{ k: 'foeHasMark', mark: 'lit' }, 'When a Loose End is Lit'], [{ k: 'foeCountAtLeast', n: 2 }, 'When 2 or more Loose Ends are about'],
    [{ k: 'focusAtLeast', n: 3 }, 'When I have 3 Focus'], [{ k: 'tetherAtLeast', n: 4 }, 'When the Tether is at 4'],
    [{ k: 'knotsShowing' }, 'When Knots are showing'], [{ k: 'partnerSignal', signal: 'cover-me' }, 'When my partner signals Cover me'],
  ])('%j', (when, phrase) => expect(say(when)).toBe(`${phrase}: basic move.`));
  it.each<[TargetRule, string]>([
    ['mostTangled', ' on the most tangled'], ['leastTangled', ' on the least tangled'], ['threatening', ' on whoever is winding up'],
    ['markedForMe', ' on one I can cash'], ['partner', ' on my partner'], ['sameAsPartner', " on my partner's pick"],
    ['mostFocus', ' on whoever has the most Focus'], ['self', ''],
  ])('target %s', (target, suffix) => expect(say({ k: 'always' }, 'cold-shoulder', target)).toBe(`Always: Cold Shoulder${suffix}.`));
  it.each([
    ['guard', 'Guard'], ['rally', 'Rally on my partner'], ['auto:cash', 'cash a mark on my partner'], ['auto:setup', 'leave a mark on my partner'],
    ['auto:protect', 'protect on my partner'], ['auto:untie', 'untie a Knot on my partner'], ['auto:big', 'the biggest move on my partner'],
    ['far-too-new', 'Far Too New on my partner'],
  ])('use %s', (use, text) => expect(say({ k: 'always' }, use, 'partner')).toBe(`Always: ${text}.`));
  it('matches the two examples of the spec', () => {
    expect(say({ k: 'selfPoiseBelow', pct: 40 }, 'guard')).toBe('When my Poise is under 40%: Guard.');
    expect(say({ k: 'foeHasMark', mark: 'soaked' }, 'cold-shoulder', 'markedForMe')).toBe('When a Loose End is Soaked: Cold Shoulder on one I can cash.');
  });
});

describe('dice', () => {
  const kept = (l: ReturnType<typeof diceLayout>): string => l.map((d) => `${d.face}${d.kept ? '' : '-'}`).join(' ');
  it('sets one of three aside', () => {
    expect(kept(diceLayout([5, 2, 5], [5, 5]))).toBe('5 2- 5');
    expect(kept(diceLayout([4, 4, 4], [4, 4]))).toBe('4 4 4-');
    expect(kept(diceLayout([1, 6, 3], [6, 3]))).toBe('1- 6 3');
    expect(kept(diceLayout([3, 4], [4, 3]))).toBe('3 4');
  });
  it('falls back to the two highest when kept does not fit', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(kept(diceLayout([2, 6, 5], [1, 1]))).toBe('2- 6 5');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
  it('reads a roll aloud', () => {
    expect(rollSentence([5, 2, 5], [5, 5], 2, 'flourish')).toBe('Rolled 5, 2 and 5. Kept 5 and 5. Plus 2. Total 12. Flourish.');
    expect(rollSentence([3, 4], [4, 3], 0, 'mixed')).toBe('Rolled 3 and 4. Total 7. Mixed.');
    expect(rollSentence([1, 2], [2, 1], -1, 'setback')).toBe('Rolled 1 and 2. Minus 1. Total 2. Setback.');
  });
  it('small helpers', () => {
    expect([sumLine([5, 5], 2), sumLine([5, 1], 0), sumLine([5, 1], -2)]).toEqual(['5 + 5 + 2 =', '5 + 1 =', '5 + 1 - 2 =']);
    expect([6, 7, 9, 10, 11, 12].map(plainBand)).toEqual(['setback', 'mixed', 'mixed', 'clean', 'clean', 'flourish']);
    expect([validDice([1, 6]), validDice([1, 2, 3]), validDice([]), validDice([0, 3]), validDice([1, 2, 3, 4]), validDice([2.5, 1])]).toEqual([true, true, false, false, false, false]);
    const phrase = (setback: number): string => oddsPhrase({ setback, mixed: 100 - setback, clean: 0, flourish: 0 });
    expect([15, 16, 40, 41, 60, 61].map(phrase)).toEqual(['very likely fine', 'likely fine', 'likely fine', 'could go either way', 'could go either way', 'a long shot']);
  });
});

it('sealStateOf', () => {
  const mine = { locked: true };
  expect(sealStateOf({ mine, theirsLocked: true, bothLocked: true })).toBe('both');
  expect(sealStateOf({ mine, theirsLocked: false, bothLocked: false })).toBe('mine-sealed');
  expect(sealStateOf({ mine, theirsLocked: true, bothLocked: false })).toBe('mine-sealed');
  expect(sealStateOf({ mine: { locked: false }, theirsLocked: true, bothLocked: false })).toBe('theirs-sealed');
  expect(sealStateOf({ theirsLocked: false, bothLocked: false })).toBe('draft');
});

describe('compareItems', () => {
  const p = (value: number, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...OLD_OAR, traitId: undefined, stat: { id: 'power', value }, plus: 0, ...over });
  it('same stat: up, down and same', () => {
    expect(compareItems(p(11), p(8))).toEqual({ kind: 'same-stat', dir: 'up', delta: 3, text: '+3 Power' });
    expect(compareItems(p(8), p(11))).toMatchObject({ dir: 'down', delta: -3, text: '-3 Power' });
    expect(compareItems(p(8), p(8))).toMatchObject({ dir: 'same', delta: 0, text: 'Same Power' });
  });
  it('different stats swap', () => expect(compareItems(p(11), p(8, { stat: { id: 'ward', value: 8 } }))).toMatchObject({ kind: 'swap', dir: 'swap', delta: 0, text: 'Swaps Ward +8 for Power +11' }));
  it('counts upgrades through the engine, unless the caller knows better', () => {
    expect(compareItems(p(8, { plus: 2 }), p(8)).delta).toBeGreaterThan(0);
    expect(compareItems(p(8), p(8), 20, 5)).toMatchObject({ delta: 15 });
  });
  it('names trait changes only when they differ', () => {
    expect(compareItems(OAR, OLD_OAR)).toMatchObject({ gains: 'good-grip', givesUp: 'dry-socks' });
    expect(compareItems(GANSEY, OLD_OAR)).not.toHaveProperty('gains');
    expect(compareItems(OAR, BELL)).not.toHaveProperty('givesUp');
  });
});

describe('toRewardView', () => {
  const ctx = { party: PARTY, names: NAMES, item: (uid: string) => ITEMS[uid] };
  it('reads a GrantReceipt per hero, viewer first', () => {
    const v = toRewardView(RECEIPT, ctx);
    expect(v.heroes.map((h) => [h.name, h.me, h.items.map((i) => i.name), h.mats.map((m) => `${m.n} ${m.name}`)])).toEqual([
      ['Mo', true, ['Second-Best Oar', 'Bell for Ending Arguments'], ['4 spare line']],
      ['Juniper', false, ['Sunday Gansey'], ['4 spare line', '2 tumbled glass']],
    ]);
    expect(v).toMatchObject({ xp: 180, together: true, level: { from: 4, to: 5 } });
    expect(v.unlocks).toHaveLength(2);
    expect(rewardCount(v)).toBe(6);
  });
  it('leaves out a uid that is not cached yet and keeps an empty hero', () => {
    const v = toRewardView({ ...RECEIPT, joint: false, items: { 'm-mo': ['nope'] }, mats: {} }, ctx);
    expect(v.heroes.map((h) => h.items.length + h.mats.length)).toEqual([0, 0]);
    expect(v.together).toBe(false);
  });
  it('gives an engine Bundle to both, with one wrapped row for unrolled loot', () => {
    const v = toRewardView({ xp: 5, items: [{ baseId: 'odd-hat', ilvl: 1, rarity: 0, plus: 0, stat: { id: 'ward', value: 2 }, twinKey: 'k' }], mats: { 'ember-salt': 2, none: 0 }, loot: [{ tableId: 't', level: 1 }] }, { ...ctx, names: undefined, together: true });
    expect(v.heroes).toHaveLength(2);
    for (const h of v.heroes) {
      expect(h).toMatchObject({ wrapped: true, items: [{ name: 'Odd Hat', item: { ownerId: h.memberId, twinOf: 'k' } }], mats: [{ name: 'Ember Salt', n: 2 }] });
    }
    expect(v.together).toBe(true);
  });
  it('works without a party', () => {
    expect(toRewardView({}, {}).heroes).toEqual([{ memberId: '', name: 'Tender', me: true, items: [], mats: [] }]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(toRewardView(RECEIPT, { item: ctx.item }).heroes.map((h) => h.name)).toEqual(['Tender', 'Tender']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
  it('keeps the Fray tag of the party', () => {
    const party = { ...PARTY, heroes: PARTY.heroes.map((h) => ({ ...h, heldByFray: h.memberId === 'm-ju' })) };
    expect(toRewardView(RECEIPT, { ...ctx, party }).heroes.map((h) => Boolean(h.heldByFray))).toEqual([false, true]);
  });
  it('picks one heading for one result', () => expect(rewardHeading(toRewardView(RECEIPT, ctx))).toBe(rewardHeading(toRewardView(RECEIPT, ctx))));
});

it('frayLine buckets', () => {
  const m = 60_000;
  const h = 60 * m;
  const about = (what: string): string => `Fray can take the other end in about ${what}`;
  expect([5 * h + 10 * m, 90 * m + 1, 90 * m, 61 * m, 2 * m, 2 * m - 1, 1, 0, -5 * h].map(frayLine)).toEqual([
    about('6 hours'), about('2 hours'), about('90 minutes'), about('65 minutes'), about('5 minutes'),
    'Fray is almost ready', 'Fray is almost ready', 'Fray is ready when you are', 'Fray is ready when you are',
  ]);
});

it('tintOf', () => {
  expect(tintOf('unposted-coast')).toBe(`hsl(${hash32('unposted-coast') % 360} 42% 52%)`);
  expect(tintOf('unposted-coast', '#123456')).toBe('#123456');
  expect(tintOf()).toBeUndefined();
});

it('typewriter units and times', () => {
  expect(graphemes('a👩‍🚀🇳🇴é')).toHaveLength(4);
  const t = typeTimes(['a', '.', 'b', ',', 'c']).map(Math.round);
  expect(t).toEqual([22, 44, 247, 269, 381]);
});

it('whole clamps and survives NaN', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  expect([whole(3.9), whole(-2), whole(120, 0, 88), whole(NaN), whole(Infinity, 0, 9)]).toEqual([3, 0, 88, 0, 9]);
  expect(whole(NaN)).toBe(0);
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});
