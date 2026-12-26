import { describe, expect, it, vi } from 'vitest';
import type { KeyDate } from '@/kits/us-common-kit';

vi.mock('@/core/sdk', async () => (await import('../testing/fake')).sdk);
vi.mock('@/core/registry', () => ({ getFeature: () => undefined, useFeature: () => ({}), useFeatures: () => ({ features: [], loading: false }) }));

import { DAY_MS, DIGEST_GAP_MS, DIGEST_WAIT_MS } from '../constants';
import { CONSTELLATIONS, LINE_PROMPTS, THOUGHT_PROMPTS } from '../content/prompts';
import { DREAM_PLACEHOLDERS, WHY_PLACEHOLDERS, WISH_PLACEHOLDERS } from '../content/placeholders';
import { SPARKS } from '../content/sparks';
import { normalizeName } from '@/kits/us-plan-kit';
import { CATEGORIES, parseDream, parseGift, parseOnIt, parseStash, parseWish, type Dream, type StashItem, type Wish } from '../types';
import { decideDigest, digestText, pendingDreams, pendingHints, since } from './digest';
import { askedOfMe, doneDreams, keepInputOf, lastTouched, needsSettling, openDreams, pickSpotlight, pruned, stampPatch, toCredit, unstampPatch, withRecent, type DreamRow } from './dreams';
import { giftCardFrom, isUnwrapped, withUnwrapped } from './gift';
import { givenDayFor, occasionsWithin, pickable, resolveOcc, stashView, type StashRow } from './occasions';
import { placeAt, placeOnTop } from './order';
import { constellation, constellationName, starOf } from './sky';
import { dealMore, dealSparks, replaceSpark } from './sparks';
import { cleanLine, cleanText } from './text';
import { canHint, forReader, markState, notesFrom, wishesOf, type WishRow } from './wishes';

const T = Date.UTC(2026, 5, 15, 12);
const TODAY = '2026-06-15';
const dream = (id: string, over: Partial<Dream> = {}): DreamRow => ({
  id, pending: false, data: { v: 1, title: `Dream ${id}`, cat: 'places', pos: 'a0', by: 'A', createdAt: T, wants: { A: T }, ...over },
});
const wish = (id: string, over: Partial<Wish> = {}): WishRow => ({ id, pending: false, data: { v: 1, by: 'A', title: `Wish ${id}`, pos: 'a0', createdAt: T, ...over } });
const idea = (id: string, over: Partial<StashItem> = {}): StashRow => ({ id, pending: false, data: { v: 1, by: 'A', title: `Idea ${id}`, status: 'idea', createdAt: T, ...over } });
const date = (id: string, over: Partial<KeyDate> = {}): KeyDate => ({ id, kind: 'birthday', title: id, day: '1990-07-01', yearly: true, who: 'B', createdBy: 'A', ...over });

describe('text', () => {
  it('trims, collapses and cuts by code points', () => {
    expect(cleanLine('  a \n\t b  ', 80)).toBe('a b');
    expect(cleanLine('🦦'.repeat(90), 80)).toBe('🦦'.repeat(80));
    expect(cleanText(' one  two \r\n\n\n\n three ', 99)).toBe('one two\n\nthree');
    expect(cleanText('   ', 9)).toBe('');
  });
});

describe('validators', () => {
  it('skips documents without a title or an author', () => {
    for (const parse of [parseDream, parseWish, parseStash, parseOnIt]) {
      expect(parse(null)).toBeNull();
      expect(parse({ deletedAt: 5 })).toBeNull();
      expect(parse({ title: ' ', by: 'A' })).toBeNull();
      expect(parse({ title: 'x' })).toBeNull();
      expect(parse({ title: 'x', by: 'A' })).toMatchObject({ v: 1, title: 'x', by: 'A' });
    }
    expect(parseGift({ title: 'x', by: 'A' })).toBeNull();
    expect(parseGift({ title: 'x', by: 'A', day: TODAY })).toMatchObject({ day: TODAY });
  });
  it('drops optional fields of the wrong shape', () => {
    const d = parseDream({ title: 'x', by: 'A', cat: 'nope', wants: { A: 1, B: 'x' }, done: { day: 'soon', marks: { A: 1 } }, why: 3 });
    expect(d).toEqual({ v: 1, title: 'x', by: 'A', cat: 'adventures', pos: '', createdAt: 0, wants: { A: 1 } });
    expect(parseDream({ title: 'x', by: 'A', done: { day: TODAY, marks: {} } })?.done).toBeUndefined();
    expect(parseStash({ title: 'x', by: 'A', occ: { dateId: 'd' }, budget: { minor: '3' }, status: 'lost' })).toEqual({ v: 1, title: 'x', by: 'A', status: 'idea', createdAt: 0 });
  });
});

describe('order', () => {
  const rows = ['a1', 'a2', 'a3', 'a4'].map((pos, i) => ({ id: 'wxyz'[i], pos }));
  it('adds on top in the given order, and survives a broken key', () => {
    const { keys } = placeOnTop([...rows, { id: 'bad', pos: '' }], 3);
    expect([...keys].sort()).toEqual(keys);
    expect(keys[2] < 'a1').toBe(true);
  });
  it('moves within what is shown, past rows that are not', () => {
    const shown = [rows[0], rows[2], rows[3]]; // x is done and hidden
    const down = placeAt(rows, shown, 'w', 1).keys[0];
    expect(down > 'a3' && down < 'a4').toBe(true);
    expect(placeAt(rows, shown, 'w', 2).keys[0] > 'a4').toBe(true);
    expect(placeAt(rows, shown, 'z', 0).keys[0] < 'a1').toBe(true);
    expect(placeAt([rows[0]], [rows[0]], 'w', 0).keys).toHaveLength(1);
  });
});

describe('the spotlight', () => {
  const open = Array.from({ length: 8 }, (_, i) => dream(`d${i}`, { createdAt: T - i * DAY_MS, wants: { A: T - i * DAY_MS } }));
  const pick = (rows: DreamRow[], recent: string[] = [], seed: string | number = 's') => pickSpotlight(rows, { at: T, seed, recent });
  it('is the same for the same seed and leans towards the untouched half', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const id = pick(open, [], `s${i}`)?.id ?? '';
      expect(pick([...open].reverse(), [], `s${i}`)?.id).toBe(id);
      seen.add(id);
    }
    expect([...seen].sort()).toEqual(['d4', 'd5', 'd6', 'd7']);
  });
  it('never repeats one of my last five while another is there', () => {
    let recent: string[] = [];
    for (let i = 0; i < 40; i++) {
      const id = pick(open, recent, `t${i}`)?.id ?? '';
      expect(recent).not.toContain(id);
      recent = withRecent(recent, id);
    }
    expect(recent).toHaveLength(5);
    const two = open.slice(0, 2);
    expect(two.map((r) => r.id)).toContain(pick(two, ['d0', 'd1'])?.id);
  });
  it('lets a dream that went to Calendar rest for 30 days, unless all of them did', () => {
    const sent = [dream('x', { sentAt: T - 29 * DAY_MS }), dream('y', { sentAt: T - 30 * DAY_MS })];
    for (let i = 0; i < 10; i++) expect(pick(sent, [], i)?.id).toBe('y');
    expect(pick([sent[0]])?.id).toBe('x');
    expect(pick([])).toBeNull();
  });
  it('counts every kind of touch', () => {
    expect(lastTouched(dream('x', { createdAt: 1, editedAt: 5, wants: { A: 2, B: 9 } }).data)).toBe(9);
  });
});

describe('doing a dream', () => {
  const d = dream('x').data;
  const merged = (base: Dream, patch: Record<string, unknown>): Dream => {
    const go = (a: unknown, b: unknown): unknown => {
      if (typeof b !== 'object' || b === null) return b;
      const out = { ...(a as object) } as Record<string, unknown>;
      for (const [k, v] of Object.entries(b)) if (v === null) delete out[k]; else out[k] = go(out[k], v);
      return out;
    };
    return parseDream(go(base, patch)) as Dream;
  };
  const one = merged(d, stampPatch(d, 'A', { day: TODAY, line: 'Cold!', photo: 'p1' }, T));
  const two = merged(one, stampPatch(one, 'B', { day: TODAY, line: '', photo: undefined }, T + 5));

  it('stamps once per person and leaves the other alone', () => {
    expect(one.done).toEqual({ day: TODAY, marks: { A: T }, sides: { A: { line: 'Cold!', photo: 'p1' } } });
    expect(stampPatch(one, 'B', { day: TODAY, line: 'hm' }, 9).done).not.toHaveProperty('day');
    expect(stampPatch(one, 'A', { day: '2026-06-01', line: '' }, 999)).toEqual({ done: { day: '2026-06-01', marks: { A: T }, sides: { A: { line: null } } } });
    expect(two.done?.marks).toEqual({ A: T, B: T + 5 });
  });
  it('makes the same keepsake from the same dream, by one or by both', () => {
    expect(keepInputOf('x', d)).toBeNull();
    expect(keepInputOf('x', one)).toMatchObject({ by: 'A', day: TODAY, sides: { A: 'Cold!' }, photos: ['p1'], source: { module: 'us-wishes', kind: 'dream', id: 'x' } });
    const full = merged(two, stampPatch(two, 'B', { day: TODAY, line: 'Never again', photo: 'p2' }, T + 9));
    expect(keepInputOf('x', full)).toMatchObject({ by: 'both', sides: { A: 'Cold!', B: 'Never again' }, photos: ['p1', 'p2'] });
  });
  it('takes back only my own stamp', () => {
    expect(unstampPatch(d, 'A')).toBeNull();
    expect(unstampPatch(one, 'B')).toBeNull();
    const gone = unstampPatch(one, 'A');
    expect(gone).toEqual({ reopened: true, patch: { done: null } });
    expect(merged(one, gone?.patch ?? {}).done).toBeUndefined();
    const half = unstampPatch(two, 'A');
    expect(half?.reopened).toBe(false);
    const left = merged(two, half?.patch ?? {});
    expect(left.done?.marks).toEqual({ B: T + 5 });
    expect(keepInputOf('x', left)).toMatchObject({ by: 'B', sides: {}, photos: [] });
  });
  it('settles only a keepsake that is there and wrong', () => {
    expect(needsSettling(two, undefined)).toBe(false);
    expect(needsSettling(one, { by: 'A', day: '2020-01-01' })).toBe(false);
    expect(needsSettling(two, { by: 'A', day: TODAY })).toBe(true);
    expect(needsSettling(two, { by: 'both', day: '2026-06-14' })).toBe(true);
    expect(needsSettling(two, { by: 'both', day: TODAY })).toBe(false);
  });
  it('credits a pair once, within two weeks', () => {
    const rows = [{ ...dream('x'), data: two }, { ...dream('y'), data: one }];
    expect(toCredit(rows, {}, T).map((r) => r.id)).toEqual(['x']);
    expect(toCredit(rows, { x: 1 }, T)).toEqual([]);
    expect(toCredit(rows, {}, T + 5 + 14 * DAY_MS)).toHaveLength(1);
    expect(toCredit(rows, {}, T + 6 + 14 * DAY_MS)).toEqual([]);
  });
  it('asks "were you there too?" about the newest one, unless I said no', () => {
    const later = merged(d, stampPatch(d, 'A', { day: TODAY, line: '' }, T + 50));
    const rows = [{ ...dream('x'), data: one }, { ...dream('y'), data: later }, { ...dream('z'), data: two }];
    expect(askedOfMe(rows, 'B', {}, T + 60)?.id).toBe('y');
    expect(askedOfMe(rows, 'B', { y: 1 }, T + 60)?.id).toBe('x');
    expect(askedOfMe(rows, 'A', {}, T + 60)).toBeNull();
    expect(askedOfMe(rows, 'B', {}, T + 60 + 14 * DAY_MS)).toBeNull();
    expect(openDreams([...rows, dream('o'), dream('r', { deletedAt: 1 })]).map((r) => r.id)).toEqual(['o']);
    expect(doneDreams(rows)).toHaveLength(3);
  });
  it('prunes old entries and keeps the object when nothing goes', () => {
    const map = { a: T, b: T - 15 * DAY_MS };
    expect(pruned(map, T, 14)).toEqual({ a: T });
    expect(pruned(map, T, 60)).toBe(map);
  });
});

describe('wishlists', () => {
  it('allows three hints and floats them for the reader', () => {
    const rows = [wish('1'), wish('2', { hintAt: 1, pos: 'a1' }), wish('3', { hintAt: 2, pos: 'a2' }), wish('4', { hintAt: 3, pos: 'a3' }), wish('5', { by: 'B' }), wish('6', { got: { at: 1, how: 'self' } })];
    const mine = wishesOf(rows, 'A');
    expect(mine.open.map((r) => r.id)).toEqual(['1', '2', '3', '4']);
    expect(mine.true.map((r) => r.id)).toEqual(['6']);
    expect(canHint(mine.open, '1')).toBe(false);
    expect(canHint(mine.open, '4')).toBe(true);
    expect(forReader(mine.open).map((r) => r.id)).toEqual(['2', '3', '4', '1']);
  });
  it('says what became of a wish I marked', () => {
    const mark = { v: 1 as const, by: 'B', title: 'Wish 1', at: 1 };
    expect(markState(mark, wish('1').data)).toEqual({ state: 'open' });
    expect(markState(mark, wish('1', { got: { at: 1, how: 'self' } }).data)).toEqual({ state: 'has-it' });
    expect(markState(mark, wish('1', { deletedAt: 1 }).data)).toEqual({ state: 'off-list' });
    expect(markState(mark, undefined)).toEqual({ state: 'off-list' });
    expect(markState(mark, wish('1', { title: 'New' }).data)).toEqual({ state: 'open', was: 'Wish 1' });
  });
  it('turns a wish into notes', () => {
    const words = { band: (b: string) => `Band ${b}`, where: (w: string) => `At ${w}` };
    expect(notesFrom(wish('1', { note: 'Blue', band: 'treat', where: 'market' }).data, words, 500)).toBe('Blue\nBand treat\nAt market');
    expect(notesFrom(wish('1').data, words, 500)).toBe('');
  });
});

describe('occasions', () => {
  const day = (d: string, over: Partial<KeyDate> = {}) => date('d', { day: `1990-${d}`, ...over });
  it('opens at 45 days and not at 46', () => {
    const within = (d: KeyDate) => occasionsWithin([d], 'B', TODAY, 45).length;
    expect(within(day('06-15'))).toBe(1);
    expect(within(day('07-30'))).toBe(1);
    expect(within(day('07-31'))).toBe(0);
    expect(within(day('06-14'))).toBe(0);
  });
  it('never offers my own day, a countdown, a removed or an unpaired one', () => {
    const dates = [date('mine', { who: 'A' }), date('trip', { kind: 'countdown', who: 'both' }), date('gone', { deletedAt: 1 }), date('theirs'), date('ours', { who: 'both', kind: 'anniversary' })];
    expect(pickable(dates, 'B', TODAY).map((o) => o.dateId).sort()).toEqual(['ours', 'theirs']);
    expect(pickable(dates, null, TODAY).map((o) => o.dateId)).toEqual(['ours']);
  });
  it('sorts by day and then title', () => {
    const dates = [date('b'), date('a'), date('c', { day: '1990-06-20' })];
    expect(occasionsWithin(dates, 'B', TODAY, 45).map((o) => o.title)).toEqual(['c', 'a', 'b']);
  });
  const occ = { dateId: 'd', day: '2026-06-10', title: 'Old title' };
  it('keeps an idea with the day it was for', () => {
    expect(resolveOcc(occ, [day('06-10', { title: 'Birthday' })], TODAY)).toEqual({ dateId: 'd', day: '2026-06-10', title: 'Birthday', inDays: -5, moved: false, next: { dateId: 'd', day: '2027-06-10', title: 'Birthday' } });
    expect(resolveOcc({ ...occ, day: '2026-07-10' }, [day('07-10')], TODAY)).toMatchObject({ day: '2026-07-10', inDays: 25, moved: false });
  });
  it('follows a date that moved and remembers one that is gone', () => {
    expect(resolveOcc(occ, [day('08-01')], TODAY)).toMatchObject({ day: '2026-08-01', moved: true });
    expect(resolveOcc(occ, [], TODAY)).toEqual({ ...occ, inDays: -5, moved: false });
    expect(resolveOcc(occ, [day('08-01', { deletedAt: 1 })], TODAY)).toMatchObject({ title: 'Old title' });
    expect(resolveOcc(occ, [date('d', { day: '2026-06-10', yearly: false })], TODAY)).not.toHaveProperty('next');
  });
  it('treats 28 February as the day of a 29 February birthday', () => {
    const leap = date('d', { day: '1992-02-29' });
    expect(resolveOcc({ ...occ, day: '2027-02-28' }, [leap], TODAY)).toMatchObject({ day: '2027-02-28', moved: false });
    expect(resolveOcc({ ...occ, day: '2028-02-29' }, [leap], TODAY)).toMatchObject({ day: '2028-02-29', moved: false });
  });
  it('sorts the chest into its sections', () => {
    const dates = [day('07-10', { id: 'soon' }), day('12-01', { id: 'far' }), day('06-10', { id: 'past' }), day('07-12', { id: 'hid' })];
    const on = (dateId: string, d: string) => ({ occ: { dateId, day: d, title: dateId } });
    const rows = [
      idea('1', on('soon', '2026-07-10')), idea('2', on('far', '2026-12-01')), idea('3', { ...on('past', '2026-06-10'), status: 'wrapped' }),
      idea('4', on('past', '2026-06-10')), idea('5'), idea('6', { status: 'given', givenDay: TODAY }), idea('7', on('hid', '2026-07-12')), idea('8', { deletedAt: 1 }),
      idea('9', on('soon', '2025-07-10')),
    ];
    const v = stashView(rows, dates, { partner: 'B', today: TODAY, hidden: { hid: '2026-07-12' } });
    expect(v.comingUp.map((c) => [c.occ.dateId, c.ideas.map((r) => r.id)])).toEqual([['soon', ['1']]]);
    expect(v.ask.map((a) => a.row.id)).toEqual(['3']);
    expect(v.groups.map((g) => [g.occ.dateId, g.ideas.map((r) => r.id)])).toEqual([['hid', ['7']], ['far', ['2']]]);
    expect(v.justBecause.map((j) => [j.row.id, j.was?.dateId])).toEqual([['4', 'past'], ['5', undefined], ['9', 'soon']]);
    expect(v.given.map((r) => r.id)).toEqual(['6']);
    // hidden for that one occurrence only
    expect(stashView(rows, dates, { partner: 'B', today: TODAY, hidden: { hid: '2025-07-12' } }).comingUp).toHaveLength(2);
  });
  it('starts the give form on the day itself for two weeks', () => {
    expect(givenDayFor({ day: '2026-06-01', inDays: -14 }, TODAY)).toBe('2026-06-01');
    expect(givenDayFor({ day: '2026-05-31', inDays: -15 }, TODAY)).toBe(TODAY);
    expect(givenDayFor({ day: '2026-06-20', inDays: 5 }, TODAY)).toBe(TODAY);
    expect(givenDayFor(undefined, TODAY)).toBe(TODAY);
  });
});

describe('digests', () => {
  const p = [{ id: '1', title: 'One', at: T }, { id: '2', title: 'Two', at: T + 10 }];
  it('waits 90 seconds, then three hours', () => {
    expect(decideDigest([], undefined, T, true)).toEqual({ send: false });
    expect(decideDigest(p, undefined, T + 10 + DIGEST_WAIT_MS - 1, false).send).toBe(false);
    expect(decideDigest(p, undefined, T + 10 + DIGEST_WAIT_MS, false)).toEqual({ send: true, told: { upTo: T + 10, sentAt: T + 10 + DIGEST_WAIT_MS } });
    expect(decideDigest(p, undefined, T + 11, true).send).toBe(true);
    const told = { upTo: 0, sentAt: T };
    expect(decideDigest(p, told, T + DIGEST_GAP_MS - 1, true).send).toBe(false);
    expect(decideDigest(p, told, T + DIGEST_GAP_MS, true).send).toBe(true);
  });
  it('counts only mine, only new, and never a hint that was switched off', () => {
    const rows = [dream('a', { createdAt: 5 }), dream('b', { createdAt: 10 }), dream('c', { createdAt: 9, by: 'B' })];
    expect(pendingDreams(rows, 'A', 5).map((x) => x.id)).toEqual(['b']);
    expect(pendingHints([wish('a', { hintAt: 9 }), wish('b'), wish('c', { hintAt: 3 })], 5).map((x) => x.id)).toEqual(['a']);
  });
  it('greets nobody with a backlog', () => {
    expect(since(undefined, 50)).toBe(50);
    expect(since({ upTo: 80, sentAt: 0 }, 50)).toBe(80);
  });
  it('says how many, and never which wish', () => {
    expect(digestText('dreams', 'Ro', [p[0]])).toEqual({ title: 'Ro put a new dream up', body: 'One' });
    expect(digestText('dreams', 'Ro', p).body).toBe('One, Two');
    expect(digestText('dreams', 'Ro', [...p, p[0], p[1]])).toEqual({ title: 'Ro put 4 new dreams up', body: 'One, Two and 2 more' });
    expect(digestText('hints', 'Ro', p)).toEqual({ title: 'Ro left 2 hints', body: 'Something on their wishlist says hint hint.' });
    expect(JSON.stringify(digestText('hints', 'Ro', [p[0]]))).not.toContain('One');
  });
});

describe('the gift card', () => {
  it('has exactly its own fields, whatever the preview object carries along', () => {
    const everything = { ...idea('1', { notes: 'secret note', budget: { minor: 500, cur: 'EUR' }, wishId: 'w', occ: { dateId: 'd', day: TODAY, title: 'B' }, thought: 'x', shownAt: 1 }).data, title: ' A  hat ', day: TODAY, thought: 'Saw it', occasion: { title: 'Birthday', emoji: '🎂', dateId: 'd' }, photo: 'p' };
    const card = giftCardFrom(everything, 'A', 7);
    expect(Object.keys(card).sort()).toEqual(['by', 'day', 'occasion', 'photo', 'shownAt', 'thought', 'title', 'v']);
    expect(card.occasion).toEqual({ title: 'Birthday', emoji: '🎂' });
    expect(giftCardFrom({ title: 'Hat', day: TODAY, thought: ' ', occasion: null, photo: null }, 'A', 7)).toEqual({ v: 1, by: 'A', day: TODAY, title: 'Hat', shownAt: 7 });
  });
  it('remembers the newest hundred openings', () => {
    const card = giftCardFrom({ title: 'Hat', day: TODAY, thought: '', occasion: null, photo: null }, 'A', 50);
    expect(isUnwrapped('g', card, 'A', {})).toBe(true);
    expect(isUnwrapped('g', card, 'B', {})).toBe(false);
    let opened: Record<string, number> = {};
    for (let i = 0; i < 120; i++) opened = withUnwrapped(opened, `c${i}`, 100 + i);
    expect(Object.keys(opened)).toHaveLength(100);
    expect(opened.c0).toBeUndefined();
    expect(isUnwrapped('g', card, 'B', opened)).toBe(true);
    expect(isUnwrapped('g', { ...card, shownAt: 500 }, 'B', opened)).toBe(false);
  });
});

describe('the sky', () => {
  it('puts the same star in the same place, above the water', () => {
    for (const id of ['a', 'b', 'c', 'long-id-123']) {
      const s = starOf(id);
      expect(starOf(id)).toEqual(s);
      expect(s.x >= 0.05 && s.x <= 0.95 && s.y >= 0.08 && s.y <= 0.66).toBe(true);
    }
  });
  it('draws every done dream inside the picture', () => {
    for (const n of [1, 2, 5, 6, 13]) {
      const { points, height } = constellation(Array.from({ length: n }, (_, i) => `id${i}`), 320);
      expect(points).toHaveLength(n);
      for (const p of points) expect(p.x > 8 && p.x < 312 && p.y > 0 && p.y < height).toBe(true);
    }
  });
  it('gets a new name at 5, 10, 25 and 50', () => {
    expect(constellationName(4, CONSTELLATIONS)).toBeNull();
    const names = [5, 10, 25, 50].map((n) => constellationName(n, CONSTELLATIONS));
    expect(new Set(names).size).toBe(4);
    expect(constellationName(24, CONSTELLATIONS)).toBe(names[1]);
  });
});

describe('content', () => {
  const banned = /haven't|waiting on|overdue|\blate\b|forgot|bucket list/i;
  it('has the whole spark bank', () => {
    for (const cat of CATEGORIES) {
      const of = SPARKS.filter((s) => s.cat === cat);
      expect(of).toHaveLength(12);
      expect(of.filter((s) => s.free).length).toBeGreaterThanOrEqual(8);
      expect(of.filter((s) => s.apart).length).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(SPARKS.map((s) => s.id)).size).toBe(72);
    expect(new Set(SPARKS.map((s) => normalizeName(s.title))).size).toBe(72);
    for (const s of SPARKS) expect(s.title.length, s.title).toBeLessThanOrEqual(60);
  });
  it('has every list at its size and none of the words we do not use', () => {
    const lists = [[DREAM_PLACEHOLDERS, 16], [WHY_PLACEHOLDERS, 8], [WISH_PLACEHOLDERS, 12], [LINE_PROMPTS, 16], [THOUGHT_PROMPTS, 12], [CONSTELLATIONS, 12]] as const;
    for (const [list, size] of lists) {
      expect(new Set(list).size).toBe(size);
      for (const line of list) expect(line).not.toMatch(banned);
    }
    for (const s of SPARKS) expect(s.title).not.toMatch(banned);
  });
});

describe('the spark bank', () => {
  const taken = new Set<string>();
  it('deals three of different kinds, and none that is already a dream', () => {
    for (let seed = 0; seed < 40; seed++) {
      const hand = dealSparks(SPARKS, taken, { seed, n: 3 });
      expect(new Set(hand.map((s) => s.cat)).size).toBe(3);
    }
    const all = new Set(SPARKS.slice(2).map((s) => normalizeName(s.title)));
    expect(dealSparks(SPARKS, all, { seed: 1, n: 3 }).map((s) => s.id).sort()).toEqual(SPARKS.slice(0, 2).map((s) => s.id).sort());
  });
  it('replaces the used one in its place, and deals three others next', () => {
    const hand = dealSparks(SPARKS, taken, { seed: 7, n: 3 });
    const next = replaceSpark(SPARKS, new Set([normalizeName(hand[1].title)]), hand, hand[1].id, 8);
    expect([next[0], next[2]]).toEqual([hand[0], hand[2]]);
    expect(next).toHaveLength(3);
    expect(new Set(next.map((s) => s.cat)).size).toBe(3);
    expect(dealMore(SPARKS, taken, hand, 9).filter((s) => hand.includes(s))).toEqual([]);
  });
});
