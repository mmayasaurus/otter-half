import { describe, expect, it } from 'vitest';
import { hash32 } from '../hash';
import type { AvoidableNeed, Card, DealContext, Need, PackDef, Topic } from '../types';
import { cleanText, prepareBottle, textLength, toCard } from './custom';
import { eligible, needsMet, packActive, packsOnFrom, standing } from './eligible';
import { orderForCycle, orientFor } from './order';
import { advance, bottleGap, pickDeal, planSlots, wildAt, type Cadence, type CadenceRules } from './pick';
import {
  currentCycle, dealtState, encodeSeen, guardFrom, mergeSeen, progressPhrase, seenAt, seenState, shownSeen, tideComplete,
  tideProgress, tideUniverse,
} from './seen';
import { effectiveTonight, isTonightSet, tonightPatch } from './tonight';

type C = Card<{ text: string }>;
const card = (id: string, extra: Partial<C> = {}): C => ({ id, depth: 1, heat: 0, text: id, ...extra });
const ctx = (extra: Partial<DealContext> = {}): DealContext => ({
  tonight: null, fences: new Set<Topic>(), heatCap: 1, bondLevel: 1, raftAgeDays: 0, packsOn: new Set(['core']),
  needsMet: new Set<Need>(), retiredIds: new Set(), ...extra,
});
const together = { setting: 'together', setAt: 1 } as const;
const apart = { setting: 'apart', setAt: 1 } as const;

describe('eligible', () => {
  it('1 retired by content or by mark', () => {
    expect(eligible(card('a'), undefined, ctx())).toBe(true);
    expect(eligible(card('a', { retired: true }), undefined, ctx())).toBe(false);
    expect(eligible(card('a'), undefined, ctx({ retiredIds: new Set(['a']) }))).toBe(false);
  });
  it('2 heat cap', () => {
    expect(eligible(card('a', { heat: 1 }), undefined, ctx())).toBe(true);
    expect(eligible(card('a', { heat: 2 }), undefined, ctx())).toBe(false);
    expect(eligible(card('a', { heat: 2 }), undefined, ctx({ heatCap: 2 }))).toBe(true);
  });
  it('3 fenced topics', () => {
    const fenced = ctx({ fences: new Set<Topic>(['money']) });
    expect(eligible(card('a', { topics: ['work', 'money'] }), undefined, fenced)).toBe(false);
    expect(eligible(card('a', { topics: ['work'] }), undefined, fenced)).toBe(true);
  });
  it('4 setting', () => {
    const t = card('t', { setting: 'together' });
    const a = card('a', { setting: 'apart' });
    const dealt = (c: DealContext) => [t, a, card('x')].filter((k) => eligible(k, undefined, c)).map((k) => k.id);
    expect(dealt(ctx())).toEqual(['x']);
    expect(dealt(ctx({ tonight: together }))).toEqual(['t', 'x']);
    expect(dealt(ctx({ tonight: apart }))).toEqual(['a', 'x']);
  });
  it('5 needs', () => {
    const c = card('a', { needs: ['voice', 'both-online'] });
    expect(eligible(c, undefined, ctx({ needsMet: new Set<Need>(['voice']) }))).toBe(false);
    expect(eligible(c, undefined, ctx({ needsMet: new Set<Need>(['voice', 'both-online']) }))).toBe(true);
  });
  it('6 to 9 the filter', () => {
    const c = card('a', { depth: 2, mood: ['silly'], category: 'x' });
    expect(eligible(c, { depth: [2, 3] }, ctx())).toBe(true);
    expect(eligible(c, { depth: [3, 4] }, ctx())).toBe(false);
    expect(eligible(c, { moods: [] }, ctx())).toBe(true);
    expect(eligible(c, { moods: ['cozy'] }, ctx())).toBe(false);
    expect(eligible(c, { moods: ['cozy', 'silly'] }, ctx())).toBe(true);
    expect(eligible(c, { minutesMax: 1 }, ctx())).toBe(false);
    expect(eligible(c, { minutesMax: 3 }, ctx())).toBe(true);
    expect(eligible(c, { categories: ['y'] }, ctx())).toBe(false);
    expect(eligible(c, { categories: ['x'] }, ctx())).toBe(true);
    expect(eligible(card('b'), { categories: ['x'] }, ctx())).toBe(false);
  });
  it('standing checks ignore Tonight and passing needs', () => {
    const s = { heatCap: 1 as const, fences: new Set<Topic>(), avoided: new Set<AvoidableNeed>(), retiredIds: new Set<string>(),
      facts: { home: false, history: false }, raftAgeDays: 0 };
    expect(standing(card('a', { setting: 'together', needs: ['movement', 'props', 'both-online'] }), s)).toBe(true);
    expect(standing(card('a', { needs: ['movement'] }), { ...s, avoided: new Set<AvoidableNeed>(['movement']) })).toBe(false);
    expect(standing(card('a', { needs: ['cohabiting'] }), s)).toBe(false);
    expect(standing(card('a', { needs: ['shared-history'] }), s)).toBe(false);
    expect(standing(card('a', { needs: ['shared-history'] }), { ...s, raftAgeDays: 180 })).toBe(true);
    expect(standing(card('a', { topics: ['loss'] }), { ...s, fences: new Set<Topic>(['loss']) })).toBe(false);
    expect(standing(card('a', { heat: 2 }), s)).toBe(false);
  });
});

describe('needsMet', () => {
  const met = (i: Partial<Parameters<typeof needsMet>[0]>) =>
    [...needsMet({ tonight: null, facts: { home: false, history: false }, raftAgeDays: 0, avoided: new Set(), ...i })].sort();
  it.each<[string, Partial<Parameters<typeof needsMet>[0]>, Need[]]>([
    ['nothing', {}, []],
    ['history by fact', { facts: { home: false, history: true } }, ['shared-history']],
    ['history by age', { raftAgeDays: 180 }, ['shared-history']],
    ['not quite old enough', { raftAgeDays: 179 }, []],
    ['a shared home', { facts: { home: true, history: false } }, ['cohabiting']],
    ['together', { tonight: together }, ['drawing', 'movement', 'props', 'voice']],
    ['apart', { tonight: apart }, []],
    ['offered by the round', { have: ['voice', 'drawing', 'camera', 'both-online'] }, ['both-online', 'camera', 'drawing', 'voice']],
    ['movement cannot be offered', { have: ['movement', 'props'] }, []],
    ['left out', { tonight: together, have: ['camera', 'voice'], avoided: new Set<AvoidableNeed>(['voice', 'camera', 'drawing', 'movement']) }, ['props']],
  ])('%s', (_name, input, expected) => expect(met(input)).toEqual([...expected].sort()));
});

describe('packs', () => {
  const pack = (extra: Partial<PackDef<unknown>> = {}): PackDef<unknown> =>
    ({ id: 'core', title: '', blurb: '', kind: 'core', maxHeat: 1, count: 1, load: async () => [], ...extra });
  it('defaults and toggles', () => {
    const packs = [pack(), pack({ id: 'snow', kind: 'season', optIn: true })];
    expect([...packsOnFrom(packs, undefined)]).toEqual(['core']);
    expect([...packsOnFrom(packs, { core: false, snow: true })]).toEqual(['snow']);
    expect(packActive(packs[0], ctx({ packsOn: new Set() }))).toBe(false);
  });
  it('unlocks', () => {
    const p = pack({ unlock: { bondLevel: 5, raftAgeDays: 30 } });
    expect(packActive(p, ctx({ bondLevel: 5, raftAgeDays: 29 }))).toBe(false);
    expect(packActive(p, ctx({ bondLevel: 4, raftAgeDays: 30 }))).toBe(false);
    expect(packActive(p, ctx({ bondLevel: 5, raftAgeDays: 30 }))).toBe(true);
  });
  it('heat', () => {
    const at = (kind: 'warm' | 'hot') => ([1, 2, 3] as const).map((heatCap) => packActive(pack({ kind }), ctx({ heatCap })));
    expect(at('warm')).toEqual([false, true, true]);
    expect(at('hot')).toEqual([false, false, true]);
  });
});

describe('order of a tide', () => {
  const ids = Array.from({ length: 200 }, (_, i) => `tt-${String(i).padStart(4, '0')}`);
  it('is a repeatable permutation that differs per tide', () => {
    const o = orderForCycle(ids, 's', 1, []);
    expect(orderForCycle([...ids].reverse(), 's', 1, [])).toEqual(o);
    expect([...o].sort()).toEqual(ids);
    expect(orderForCycle(ids, 's', 2, [])).not.toEqual(o);
  });
  it('keeps everyone else in place when a card comes or goes', () => {
    const o = orderForCycle(ids, 's', 1, []);
    expect(orderForCycle(ids.filter((id) => id !== 'tt-0050'), 's', 1, [])).toEqual(o.filter((id) => id !== 'tt-0050'));
    expect(orderForCycle([...ids, 'zz-0001'], 's', 1, []).filter((id) => id !== 'zz-0001')).toEqual(o);
  });
  it('keeps the guard away from both ends', () => {
    const guard = ids.slice(0, 20);
    const o = orderForCycle(ids, 's', 2, guard);
    expect([...o].sort()).toEqual(ids);
    for (const id of guard) {
      expect(o.indexOf(id)).toBeGreaterThanOrEqual(20);
      expect(o.indexOf(id)).toBeLessThan(180);
    }
  });
  it('does what it can in a small deck', () => {
    const small = ids.slice(0, 30);
    const o = orderForCycle(small, 's', 2, small.slice(0, 20));
    expect([...o].sort()).toEqual(small);
    expect(o.slice(0, 5).concat(o.slice(-5)).every((id) => !small.slice(0, 20).includes(id))).toBe(true);
    expect([...orderForCycle(small, 's', 2, small)].sort()).toEqual(small);
  });
  it('is walked from opposite ends', () => {
    expect(orientFor(['a', 'b'], 'm1', ['m2', 'm1'])).toEqual(['a', 'b']);
    expect(orientFor(['a', 'b'], 'm2', ['m2', 'm1'])).toEqual(['b', 'a']);
    expect(orientFor(['a', 'b'], 'm2', ['m2'])).toEqual(['a', 'b']);
  });
});

describe('pickDeal', () => {
  const ids = (l: C[]) => l.map((c) => c.id);
  const pool = ['a', 'b', 'c', 'd', 'e'].map((id) => card(id));
  const order = ['a', 'b', 'c', 'd', 'e'];
  const none = new Set<string>();

  it('fresh, then waiting, then longest ago', () => {
    const opts = { skipped: new Set(['a']), age: (id: string) => (id === 'b' ? 9 : 3) };
    expect(ids(pickDeal(pool, new Set(['b', 'c']), order, 5, undefined, [], opts))).toEqual(['d', 'e', 'a', 'c', 'b']);
    expect(ids(pickDeal(pool, new Set(['b', 'c']), order, 5, undefined, [], { ...opts, repeats: false }))).toEqual(['d', 'e', 'a']);
  });
  it('never repeats from the trail and never pads', () => {
    expect(ids(pickDeal(pool, new Set(order), order, 5, undefined, [], { trail: new Set(['a', 'b', 'c']) }))).toEqual(['d', 'e']);
    expect(ids(pickDeal([...pool, ...pool], none, order, 9, undefined, []))).toEqual(order);
    expect(pickDeal([], none, order, 3, undefined, [])).toEqual([]);
  });
  it('prefers a mood without dropping the rest', () => {
    const p = pool.map((c) => (c.id === 'd' ? { ...c, mood: ['cozy' as const] } : c));
    expect(ids(pickDeal(p, none, order, 5, undefined, [], { preferMood: 'cozy' }))).toEqual(['d', 'a', 'b', 'c', 'e']);
  });
  it('brings over what the last tide never reached', () => {
    expect(ids(pickDeal(pool, none, order, 5, undefined, [], { prevSeen: new Set(['a', 'b', 'd']) }))).toEqual(['c', 'e', 'a', 'b', 'd']);
  });
  it('defers a card that would break spacing, and yields when all would', () => {
    const p = [card('a', { category: 'x' }), card('b', { category: 'x' }), card('c', { category: 'y' }), card('d', { category: 'x' })];
    expect(ids(pickDeal(p, none, order, 4, undefined, [card('z', { category: 'x' })]))).toEqual(['c', 'a', 'b', 'd']);
    expect(ids(pickDeal(p, none, order, 4, { noRepeatCategory: false }, [card('z', { category: 'x' })]))).toEqual(['a', 'b', 'c', 'd']);
    const dives = [card('a', { depth: 4 }), card('b', { depth: 4 }), card('c')];
    expect(ids(pickDeal(dives, none, order, 3, undefined, []))).toEqual(['a', 'c', 'b']);
    expect(ids(pickDeal(dives.slice(0, 2), none, order, 2, undefined, []))).toEqual(['a', 'b']);
  });
});

describe('cadence', () => {
  const start: Cadence = { sinceWild: 0, wilds: 0, sinceBottle: 0, bottles: 0, tail: null };
  const rules: CadenceRules = { seed: 's', wildcardEvery: [6, 8], bottles: true, rate: 8, cycle: 1 };

  it('leaves 5 to 7 cards between wildcards', () => {
    const { slots } = planSlots(700, start, { ...rules, bottles: false }, 0);
    const gaps = slots.join(' ').split('wild').slice(0, -1).map((g) => g.split(' ').filter(Boolean).length);
    expect(gaps.length).toBeGreaterThan(80);
    expect([...new Set(gaps)].sort()).toEqual([5, 6, 7]);
  });
  it('averages one bottle per rate, denser in later tides, never beside another special', () => {
    const share = (cycle: number) => {
      const { slots } = planSlots(2000, start, { ...rules, wildcardEvery: undefined, cycle }, 5000);
      return slots.filter((s) => s !== 'bottle').length / slots.filter((s) => s === 'bottle').length;
    };
    expect(share(1)).toBeGreaterThan(6.5);
    expect(share(1)).toBeLessThan(7.5);
    expect(share(2)).toBeGreaterThan(4.5);
    expect(share(2)).toBeLessThan(5.5);
    const { slots } = planSlots(2000, start, rules, 5000);
    slots.forEach((s, i) => { if (s !== 'card' && i > 0) expect(slots[i - 1]).toBe('card'); });
  });
  it('gaps stay in range and only count while a bottle waits', () => {
    for (let i = 0; i < 100; i++) {
      expect(bottleGap('s', i, 8, 1)).toBeGreaterThanOrEqual(5);
      expect(bottleGap('s', i, 8, 1)).toBeLessThanOrEqual(9);
      expect(bottleGap('s', i, 8, 2)).toBeGreaterThanOrEqual(3);
      expect(bottleGap('s', i, 8, 2)).toBeLessThanOrEqual(7);
      expect([6, 7, 8]).toContain(wildAt('s', i, [6, 8]));
    }
    expect(planSlots(50, start, { ...rules, wildcardEvery: undefined }, 0).cadence.sinceBottle).toBe(0);
    expect(planSlots(50, start, rules, 1).slots.filter((s) => s === 'bottle')).toHaveLength(1);
    expect(advance(start, 'card', true)).toMatchObject({ sinceWild: 1, sinceBottle: 1, tail: 'card' });
  });
});

describe('seen', () => {
  it('encodes and merges, the later deal wins', () => {
    const v = encodeSeen(17, 3);
    expect([seenAt(v), seenState(v)]).toEqual([17, 3]);
    expect([dealtState(undefined), dealtState(encodeSeen(1, 1)), dealtState(encodeSeen(1, 2)), dealtState(encodeSeen(1, 3))]).toEqual([1, 1, 3, 3]);
    const m = mergeSeen([{ ids: { a: encodeSeen(9, 1), b: 5 } }, { ids: { a: encodeSeen(4, 3), c: null } }, {}]);
    expect(Object.fromEntries(m)).toEqual({ a: encodeSeen(9, 1), b: 5 });
  });
  it('finds the tide and the guard', () => {
    expect([currentCycle(undefined), currentCycle({}), currentCycle({ 1: 5, 3: 9 }), currentCycle({ 1: 5, x: 1 })]).toEqual([1, 1, 4, 2]);
    const prev = new Map(Array.from({ length: 30 }, (_, i) => [`c${i}`, encodeSeen(i, 1)] as const));
    expect(guardFrom(prev)).toHaveLength(20);
    expect(guardFrom(prev)[0]).toBe('c29');
  });
  it('completes without Dive, not while something waits, never empty', () => {
    const u = tideUniverse([card('a'), card('b', { depth: 3 }), card('d', { depth: 4 })], ctx());
    expect(u.map((c) => c.id)).toEqual(['a', 'b']);
    expect(tideComplete(u, new Map([['a', encodeSeen(0, 1)], ['b', encodeSeen(1, 2)]]))).toBe(false);
    expect(tideComplete(u, new Map([['a', encodeSeen(0, 1)], ['b', encodeSeen(1, 3)]]))).toBe(true);
    expect(tideComplete([], new Map())).toBe(false);
    expect(tideProgress(u, new Map([['a', 1]]))).toBe(0.5);
    expect(tideProgress([], new Map())).toBe(0);
  });
  it('shows a scaled figure and a phrase', () => {
    expect([shownSeen(300, 0), shownSeen(300, 0.001), shownSeen(300, 0.5), shownSeen(300, 0.9999), shownSeen(300, 1), shownSeen(0, 0)])
      .toEqual([0, 1, 150, 299, 300, 0]);
    expect([0, 0.15, 0.4, 0.6, 0.85, 0.99].map(progressPhrase)).toEqual(
      ['fresh deck', 'just dipped in', 'wading in', 'about halfway', 'well past halfway', 'nearly through']);
  });
});

describe('tonight', () => {
  const H = 3_600_000;
  it('lapses after eight hours without a write', () => {
    const doc = { setting: 'together' as const, mood: 'cozy' as const, setAt: 10 * H };
    expect(effectiveTonight(doc, 18 * H - 1)).toEqual({ setting: 'together', mood: 'cozy', setAt: 10 * H });
    expect(effectiveTonight(doc, 18 * H)).toBeNull();
    expect(isTonightSet({ ...doc, setAt: 0 }, 1)).toBe(false);
    expect(effectiveTonight(undefined, 1)).toBeNull();
  });
  it('defaults to apart, keeps what is set, clears a mood', () => {
    expect(tonightPatch(undefined, { mood: 'silly' }, 5, false)).toEqual({ setAt: 5, setting: 'apart', mood: 'silly' });
    expect(tonightPatch({ setting: 'together', setAt: 1 }, { mood: undefined }, 5, true)).toEqual({ setAt: 5, mood: null });
    expect(tonightPatch({ setting: 'together', mood: 'silly', setAt: 1 }, { setting: 'apart' }, 5, false)).toEqual({ setAt: 5, setting: 'apart', mood: null });
  });
});

describe('bottles', () => {
  it('cleans text', () => {
    expect(cleanText('  a \n\t b\u0000\u0007c\u202E  ')).toBe('a bc');
    expect(textLength('🦦🦦')).toBe(2);
  });
  it('takes out what cannot be seen, and keeps what holds emoji and scripts together', () => {
    expect(cleanText('\uFEFFhow\u200B are\u2060 you\u00AD?')).toBe('how are you?');
    expect(cleanText('👩\u200D🚀 می\u200Cخواهم')).toBe('👩\u200D🚀 می\u200Cخواهم');
    for (const blank of ['\u200B\u200B\u200B', '\u200D\u200C\u200D', '\u3164\u3164\u3164', '\u2800 \u2800', '\uFE0F\uFE0F\uFE0F']) {
      expect(cleanText(blank)).toBe('');
      expect(() => prepareBottle({ text: blank }, undefined)).toThrow(new RangeError('too-short'));
    }
    const slot = { deckId: 'x.y', moduleId: 'x', label: '', hint: '', placeholder: '', fields: [{ key: 'a', label: 'A', required: true }] };
    expect(() => prepareBottle({ text: 'fine text', extra: { a: '\u200B\u200B' } }, slot)).toThrow('too-short');
  });
  it('checks limits in code points', () => {
    expect(prepareBottle({ text: '🦦'.repeat(140) }, undefined).text).toHaveLength(280);
    expect(() => prepareBottle({ text: 'x'.repeat(141) }, undefined)).toThrow(new RangeError('too-long'));
    expect(() => prepareBottle({ text: ' ab ' }, undefined)).toThrow(new RangeError('too-short'));
    expect(() => prepareBottle({ text: 'x'.repeat(31) }, undefined, 30)).toThrow('too-long');
  });
  it('handles fields', () => {
    const slot = { deckId: 'x.y', moduleId: 'x', label: '', hint: '', placeholder: '', noText: true,
      fields: [{ key: 'a', label: 'A', required: true, maxLen: 10 }, { key: 'b', label: 'B', required: true }] };
    expect(prepareBottle({ text: 'ignored', extra: { a: ' tea ', b: 'soup' } }, slot)).toEqual({ text: 'tea / soup', extra: { a: 'tea', b: 'soup' } });
    expect(() => prepareBottle({ text: '', extra: { a: 'tea' } }, slot)).toThrow('too-short');
    expect(() => prepareBottle({ text: '', extra: { a: 'x'.repeat(11), b: 'soup' } }, slot)).toThrow('too-long');
    expect(() => prepareBottle({ text: 'fine text', extra: { z: 'x'.repeat(61) } }, undefined)).toThrow('too-long');
  });
  it('takes only the payload from the deck', () => {
    const def = { id: 'x.y', title: '', packs: [], custom: { fromCustom: () =>
      ({ id: 'nope', depth: 4 as const, heat: 3 as const, topics: ['money' as const], category: 'z', retired: true, text: 'hi' }) } };
    const doc = { id: 'd1', deckId: 'x.y', authorId: 'm', text: 'hi', sealed: true, createdAt: 1 };
    expect(toCard(doc, def)).toEqual({ id: 'btl_d1', depth: 2, heat: 0, category: 'bottle', setting: 'anywhere', minutes: 3, text: 'hi' });
    expect(toCard({ ...doc, tags: { depth: 3, setting: 'apart', topics: ['loss'] } }, def)).toMatchObject({ depth: 3, setting: 'apart', topics: ['loss'] });
    expect(toCard(doc, { id: 'x.y', title: '', packs: [] })).toBeUndefined();
    expect(toCard(doc, { ...def, custom: { fromCustom: () => { throw new Error('unreadable'); } } })).toBeUndefined();
  });
});

it('hash32 is what orders a tide', () => {
  const [a, b] = ['tt-0001', 'tt-0002'];
  const first = hash32(`s|1|${a}`) < hash32(`s|1|${b}`) ? a : b;
  expect(orderForCycle([a, b], 's', 1, [])[0]).toBe(first);
});
