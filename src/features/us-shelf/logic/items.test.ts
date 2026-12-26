import { describe, expect, it } from 'vitest';
import { keysBetween } from '@/kits/us-plan-kit';
import type { Item } from '../types';
import { ALEX, BOTH, DAY, SAM, T0, item } from '../testing/make';
import {
  againPatch, backOfShelf, canRecommend, dropIndex, effectiveState, exactMatch, findTwins, finishPatch, finishedDay, matches,
  newTitles, nowCard, planFold, pruneDays, readItem, readers, recommendations, sortWant, togetherCounts, topKey, type PairGlance,
} from './items';

describe('effectiveState', () => {
  it('needs every reader, whoever they are', () => {
    const d = '2026-12-01';
    expect(effectiveState(item('a', { state: 'going', doneBy: { [ALEX]: d } }), BOTH)).toBe('going');
    expect(effectiveState(item('a', { state: 'going', doneBy: { [ALEX]: d, [SAM]: d } }), BOTH)).toBe('done');
    expect(effectiveState(item('a', { state: 'going', who: ALEX, doneBy: { [ALEX]: d } }), BOTH)).toBe('done');
    expect(effectiveState(item('a', { state: 'going', who: ALEX, doneBy: { [SAM]: d } }), BOTH)).toBe('going');
    expect(effectiveState(item('a', { state: 'going', doneBy: { [ALEX]: d } }), [ALEX])).toBe('done');
  });
  it('keeps a stored done and any other stored state', () => {
    expect(effectiveState(item('a', { state: 'done' }), BOTH)).toBe('done');
    expect(effectiveState(item('a'), BOTH)).toBe('want');
    expect(effectiveState(item('a', { state: 'going' }), BOTH)).toBe('going');
  });
  it('knows the readers and the latest day', () => {
    expect(readers({ who: 'both' }, BOTH)).toEqual(BOTH);
    expect(readers({ who: SAM }, BOTH)).toEqual([SAM]);
    expect(finishedDay({ doneBy: { [ALEX]: '2026-12-03', [SAM]: '2026-11-30' } })).toBe('2026-12-03');
    expect(finishedDay({})).toBeUndefined();
  });
});

describe('finishing and going again', () => {
  it('two halves make a whole', () => {
    const fresh = item('a', { state: 'going' });
    expect(finishPatch(fresh, BOTH, ALEX, '2026-12-01', false)).toEqual({ outcome: 'finished', doneBy: { [ALEX]: '2026-12-01' } });
    expect(finishPatch(item('a'), BOTH, ALEX, '2026-12-01', false).state).toBe('going');
    expect(finishPatch(fresh, BOTH, ALEX, '2026-12-01', true)).toEqual({ outcome: 'finished', state: 'done', doneBy: { [ALEX]: '2026-12-01', [SAM]: '2026-12-01' } });
    expect(finishPatch(item('a', { doneBy: { [SAM]: '2026-11-30' } }), BOTH, ALEX, '2026-12-01', false).state).toBe('done');
    expect(finishPatch(item('a', { who: ALEX }), BOTH, ALEX, '2026-12-01', false).state).toBe('done');
  });
  it('moves on to an absolute round and remembers the last one', () => {
    const p = againPatch(item('a', { state: 'done', round: 2, outcome: 'finished', doneBy: { [ALEX]: '2026-12-01' } }), 'Zz');
    expect(p).toMatchObject({ state: 'want', round: 3, pos: 'Zz', doneBy: null, keen: null, past: { 2: { day: '2026-12-01', outcome: 'finished' } } });
  });
});

describe('matching titles', () => {
  const shelf = [
    item('1', { title: 'Nine Quiet Ferries', createdAt: 1 }),
    item('2', { title: 'The Quiet Nine', createdAt: 2 }),
    item('3', { title: 'Ninety Umbrellas', createdAt: 3, kind: 'book' }),
    item('4', { title: 'Crème at Dawn', createdAt: 4 }),
  ];
  it('puts a prefix before a later word, and newer before older', () => {
    expect(matches('nine', shelf).map((i) => i.id)).toEqual(['3', '1', '2']);
    expect(matches('nin', shelf).map((i) => i.id)).toEqual(['3', '1', '2']);
    expect(matches('quiet fer', shelf).map((i) => i.id)).toEqual(['1']);
  });
  it('folds accents and plurals, also halfway through a word', () => {
    expect(matches('creme', shelf).map((i) => i.id)).toEqual(['4']);
    expect(matches('nine quiet ferry', shelf).map((i) => i.id)).toEqual(['1']);
    for (const typed of ['nine quiet ferri', 'nine quiet ferrie', 'NINE quiet ferries']) expect(matches(typed, shelf)[0]?.id, typed).toBe('1');
  });
  it('shows four at most and nothing for nothing', () => {
    const many = Array.from({ length: 7 }, (_, n) => item(`m${n}`, { title: `Fog ${n}`, createdAt: n }));
    expect(matches('fog', many).map((i) => i.id)).toEqual(['m6', 'm5', 'm4', 'm3']);
    expect(matches('  ', shelf)).toEqual([]);
    expect(matches('zebra', shelf)).toEqual([]);
  });
  it('is exact only for the same kind', () => {
    expect(exactMatch('nine quiet ferry', 'film', shelf)?.id).toBe('1');
    expect(exactMatch('Nine Quiet Ferries', 'book', shelf)).toBeUndefined();
    expect(exactMatch('Nine Quiet', 'film', shelf)).toBeUndefined();
    expect(exactMatch('🌊', 'film', [item('w', { title: '🌊' })])?.id).toBe('w');
  });
  it('keeps the new lines of a paste, each once', () => {
    expect(newTitles(['Marmalade Weather', 'nine quiet ferries', ' marmalade weather ', '', 'The Third Oar'], 'film', shelf)).toEqual(['Marmalade Weather', 'The Third Oar']);
    expect(newTitles(Array.from({ length: 80 }, (_, i) => `Fog ${i}`), 'film', [])).toHaveLength(50);
  });
});

describe('order', () => {
  const [a, b, c, d] = keysBetween(null, null, 4) as [string, string, string, string];
  const want = [item('d', { pos: d }), item('a', { pos: a }), item('c', { pos: c, keen: { [SAM]: 1 }, createdAt: T0 + 5 }), item('b', { pos: b })];
  const ids = (list: Item[]): string => list.map((i) => i.id).join('');
  it('sorts three ways', () => {
    expect(ids(sortWant(want, 'ours'))).toBe('abcd');
    expect(ids(sortWant(want, 'keen'))).toBe('cabd');
    expect(ids(sortWant(want, 'newest'))).toBe('cabd');
    expect(topKey(want) < a).toBe(true);
  });
  it('drops before the next row in view, or after the last one', () => {
    const others = [{ id: 'a' }, { id: 'h1' }, { id: 'b' }, { id: 'h2' }, { id: 'c' }, { id: 'h3' }]; // h* are filtered away
    expect(dropIndex(others, ['a', 'X', 'b', 'c'], 'X')).toBe(2);
    expect(dropIndex(others, ['X', 'a', 'b', 'c'], 'X')).toBe(0);
    expect(dropIndex(others, ['a', 'b', 'c', 'X'], 'X')).toBe(5);
    expect(dropIndex(others, ['X'], 'X')).toBe(6);
    const all = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect([0, 1, 2, 3].map((n) => dropIndex(all, [...['a', 'b', 'c'].slice(0, n), 'X', ...['a', 'b', 'c'].slice(n)], 'X'))).toEqual([0, 1, 2, 3]);
  });
});

describe('great minds', () => {
  const one = item('b1', { title: 'The Third Oar', by: ALEX, createdBy: ALEX, keen: { [ALEX]: 10 }, note: 'mine', createdAt: 10 });
  const two = item('a2', { title: 'third oars', by: SAM, createdBy: SAM, moods: { cozy: true }, note: 'theirs', from: 'the baker', createdAt: 20 });
  it('finds the pair once, and folds the same way on both phones', () => {
    expect(findTwins([one, two]).map((p) => p.map((i) => i.id))).toEqual([['a2', 'b1']]);
    expect(findTwins([two, one])).toEqual(findTwins([one, two]));
    expect(planFold(one, two)).toEqual(planFold(two, one));
    expect(planFold(one, two)).toEqual({ keep: 'a2', drop: 'b1', patch: { keen: { [ALEX]: 10, [SAM]: 20 }, moods: { cozy: true } } });
    expect(planFold({ ...one, id: 'a0' }, two)).toEqual({ keep: 'a0', drop: 'a2', patch: { keen: { [ALEX]: 10, [SAM]: 20 }, moods: { cozy: true }, from: 'the baker' } });
  });
  it('leaves alone what is started, finished, personal, another kind or marked different', () => {
    for (const over of [
      { state: 'going' }, { state: 'done' }, { doneBy: { [SAM]: '2026-12-01' } }, { who: SAM }, { kind: 'book' }, { round: 2 }, { notTwin: { b1: true } },
    ] as Partial<Item>[]) expect(findTwins([one, { ...two, ...over }]), JSON.stringify(over)).toEqual([]);
    expect(findTwins([{ ...one, notTwin: { a2: true } }, two])).toEqual([]);
  });
  it('still sees a third copy beside two that are different', () => {
    const three = item('c3', { title: 'The Third Oar' });
    expect(findTwins([{ ...one, notTwin: { a2: true } }, { ...two, notTwin: { b1: true } }, three]).map((p) => p.map((i) => i.id))).toEqual([['a2', 'c3']]);
  });
});

describe('small derived things', () => {
  it('counts what both of you finished, once each', () => {
    const d = { [ALEX]: '2026-12-01', [SAM]: '2026-12-01' };
    const list = [
      item('1', { state: 'done', outcome: 'finished', doneBy: d, round: 3, past: { 1: { day: '2026-01-01', outcome: 'finished' } } }),
      item('2', { kind: 'book', state: 'done', outcome: 'finished', doneBy: d }),
      item('3', { state: 'done', outcome: 'drifted', doneBy: d }),
      item('4', { state: 'done', outcome: 'finished', doneBy: { [ALEX]: '2026-12-01' } }),
    ];
    expect(togetherCounts(list, BOTH)).toEqual([{ kind: 'film', n: 1 }, { kind: 'book', n: 1 }]);
    expect(togetherCounts(list, [ALEX])).toEqual([]);
  });

  it('looks at the back of the shelf after thirty days, the same all week', () => {
    const c = { weekKey: '2026-W50', spaceId: 's1', now: T0, members: BOTH, hushed: {} };
    expect(backOfShelf([item('a', { createdAt: T0 - 30 * DAY + 1 })], c)).toBeNull();
    expect(backOfShelf([item('a', { createdAt: T0 - 30 * DAY })], c)?.id).toBe('a');
    const many = ['a', 'b', 'c', 'd', 'e'].map((id) => item(id, { createdAt: T0 - 60 * DAY }));
    expect(backOfShelf([...many].reverse(), c)).toEqual(backOfShelf(many, { ...c, now: T0 + DAY }));
    expect(backOfShelf([item('a', { createdAt: 0, keen: { [SAM]: T0 - DAY } })], c)).toBeNull();
    expect(backOfShelf([item('a', { createdAt: 0, keen: { [SAM]: T0 - 40 * DAY } })], c)?.id).toBe('a');
    expect(backOfShelf([item('a', { createdAt: 0 })], { ...c, hushed: { 'a-r1': '2026-12-01' } })).toBeNull();
    expect(backOfShelf([item('a', { createdAt: 0, who: ALEX }), item('b', { createdAt: 0, state: 'going' })], c)).toBeNull();
  });

  it('says one thing at the top, in this order', () => {
    const today = '2026-12-01';
    const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);
    const done = { state: 'done', outcome: 'finished', doneBy: { [ALEX]: today, [SAM]: today } } as const;
    const items = [
      item('open', done), item('add', done),
      item('rec', { who: SAM, by: SAM, rec: { at: 1 } }),
      item('pick', { state: 'going', startedAt: T0 }),
      item('how', { state: 'going', startedAt: T0 - DAY }),
    ];
    const pairs = new Map<string, PairGlance>([['open-r1', { ready: 'open' }], ['add-r1', { ready: 'add-mine' }]]);
    const c = {
      items, me: ALEX, members: BOTH, night: { by: SAM } as { by: string; pick?: string; pickedAt?: number }, cardsLeft: 3, pairs,
      hushedRecs: [] as string[], hushed: {} as Record<string, string>, today, dayOf,
      diff: (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / DAY),
    };
    expect(nowCard(c)).toEqual({ type: 'cards', by: SAM });
    const later = { ...c, cardsLeft: 0 };
    expect(nowCard(later)).toMatchObject({ type: 'open', item: { id: 'open' } });
    const noOpen = { ...later, pairs: new Map([['add-r1', { ready: 'add-mine' as const }]]) };
    expect(nowCard(noOpen)).toMatchObject({ type: 'add-mine', item: { id: 'add' } });
    const noPairs = { ...later, pairs: new Map<string, PairGlance>() };
    expect(nowCard(noPairs)).toMatchObject({ type: 'rec', item: { id: 'rec' } });
    const noRec = { ...noPairs, hushedRecs: ['rec'], night: { by: SAM, pick: 'pick', pickedAt: T0 } };
    expect(nowCard(noRec)).toMatchObject({ type: 'tonight', item: { id: 'pick' } });
    expect(nowCard({ ...noRec, night: { by: SAM, pick: 'pick', pickedAt: T0 - DAY } })).toMatchObject({ type: 'how', item: { id: 'how' } });
    expect(nowCard({ ...noRec, night: null, hushed: { 'how-r1': '2026-11-29' } })).toBeNull();
    expect(nowCard({ ...noRec, night: null, hushed: { 'how-r1': '2026-11-28' } })).toMatchObject({ type: 'how' });
    // a verdict I may not add yet says nothing
    expect(nowCard({ ...noOpen, items: [item('add', { ...done, doneBy: { [SAM]: today } })] })).toBeNull();
    // series and books are never asked about
    expect(nowCard({ ...noRec, night: null, items: [item('s', { kind: 'series', state: 'going', startedAt: T0 - DAY })] })).toBeNull();
  });

  it('offers a recommendation until it has been answered', () => {
    const mine = item('m', { who: ALEX, title: 'Teaspoons at Dawn', rec: { at: 1 } });
    expect(recommendations([mine], SAM, []).map((i) => i.id)).toEqual(['m']);
    expect(recommendations([mine], ALEX, [])).toEqual([]);
    expect(recommendations([mine], SAM, ['m'])).toEqual([]);
    expect(recommendations([mine, item('m-p', { who: SAM })], SAM, [])).toEqual([]);
    expect(recommendations([{ ...mine, who: 'both' }], SAM, [])).toEqual([]);
    const plain = item('p', { who: ALEX, title: 'Teaspoons at Dawn' });
    expect(canRecommend(plain, [plain], ALEX, SAM)).toBe(true);
    expect(canRecommend(plain, [plain], ALEX, null)).toBe(false);
    expect(canRecommend(plain, [plain], SAM, ALEX)).toBe(false);
    expect(canRecommend(plain, [plain, item('q', { who: SAM, title: 'TEASPOONS at dawn' })], ALEX, SAM)).toBe(false);
  });

  it('prunes days and refuses documents that are not items', () => {
    expect(Object.keys(pruneDays({ a: '2026-01-01', b: '2026-03-01', c: '2026-02-01' }, 2))).toEqual(['b', 'c']);
    const shell = { id: 'a', createdAt: 1, createdBy: ALEX, pending: false };
    expect(readItem({ ...shell, data: JSON.parse('{"keen":{"m":1}}') })).toBeNull();
    expect(readItem({ ...shell, data: JSON.parse('{"title":"Fog","kind":"hologram"}') })).toBeNull();
    expect(readItem({ ...shell, data: JSON.parse('{"title":"Fog","kind":"book"}') })).toMatchObject({ round: 1, state: 'want', who: 'both', by: ALEX });
  });
});
