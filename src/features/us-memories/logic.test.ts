import { describe, expect, it } from 'vitest';
import type { Keepsake, KeepsakeKind } from '@/kits/us-common-kit';
import { BANKED, COPY, EMPTY_CHIP, KEPT, LAUGH_HINTS, RESURFACE_HEADERS, SIDE_NUDGES, TITLE_HINTS } from './copy';
import {
  actionsFor, addMonthsDay, cleanSide, composeMode, cutWords, daysBetween, echoesFor, fallbackTitle, groupByMonth, laughTitle,
  lineToMirror, longDay, matchesChip, monthLabel, mosaic, mySide, parseDay, pickResurface, shortDay, sideBadge, sideScene, steady, theirSide,
  validateMemory, visibleMonths, wantForMonth, widgetState, yearsOf, type Chance, type Pair,
} from './logic';
import { CHIPS, KINDS, chipOf, kindInfo, type ChipId, type Laugh, type MemoryInput } from './model';

const ME = 'memberA';
const THEM = 'memberB';
let n = 0;
const keepsake = (over: Partial<Keepsake> = {}): Keepsake => {
  const id = over.id ?? `k${++n}`;
  return { id, day: '2026-12-01', at: n, kind: 'memory', title: 'T', by: 'both', source: { module: 'us-memories', kind: 'memory', id, title: 'T' }, ...over };
};

describe('calendar', () => {
  it('adds months on calendar fields and holds at the month end', () => {
    expect(addMonthsDay('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsDay('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsDay('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonthsDay('2026-11-25', 1)).toBe('2026-12-25');
    expect(addMonthsDay('2026-12-05', 1)).toBe('2027-01-05');
  });
  it('counts whole days, positive when the second is later', () => {
    expect(daysBetween('2026-12-24', '2026-12-25')).toBe(1);
    expect(daysBetween('2026-03-01', '2026-02-28')).toBe(-1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('nope', '2026-03-30')).toBeNaN();
  });
  it('writes days and months out', () => {
    expect(longDay('2026-12-12')).toBe('Saturday 12 December 2026');
    expect(longDay('2026-12-12', false)).toBe('Saturday 12 December');
    expect(shortDay('2026-12-12')).toBe('Sat 12');
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(parseDay('2026-02-30')).toBeNull();
  });
});

describe('timeline', () => {
  const list = [
    keepsake({ day: '2026-12-20' }), keepsake({ day: '2026-12-02' }), keepsake({ day: '2026-11-30' }),
    keepsake({ day: '2026-09-01' }), keepsake({ day: '2023-05-05' }),
  ];
  it('groups by month and keeps the order', () => {
    const groups = groupByMonth(list);
    expect(groups.map((g) => [g.month, g.items.length])).toEqual([['2026-12', 2], ['2026-11', 1], ['2026-09', 1], ['2023-05', 1]]);
    expect(groups[0]!.items[0]).toBe(list[0]);
    expect(groupByMonth([])).toEqual([]);
  });
  it('shows whole months only, at least as many as wanted', () => {
    const groups = groupByMonth(list);
    expect(visibleMonths(groups, 1).map((g) => g.month)).toEqual(['2026-12']);
    expect(visibleMonths(groups, 3).map((g) => g.month)).toEqual(['2026-12', '2026-11']);
    expect(visibleMonths(groups, 99)).toHaveLength(4);
    expect(visibleMonths([], 40)).toEqual([]);
  });
  it('jumps to a month from years back', () => {
    const groups = groupByMonth(list);
    const want = wantForMonth(groups, '2023-05');
    expect(want).toBe(5);
    expect(visibleMonths(groups, want).at(-1)!.month).toBe('2023-05');
    expect(yearsOf(groups).map((y) => [y.year, y.months.length])).toEqual([['2026', 3], ['2023', 1]]);
  });

  const byKind: Record<KeepsakeKind, ChipId[]> = {
    memory: [], doodle: [], date: ['dates'], first: ['firsts'], win: ['wins'], trip: ['trips'], laugh: ['laughs'],
    letter: ['letters'], capsule: ['letters'], answer: ['letters'], milestone: ['milestones'], dream: ['milestones'], gift: ['milestones'],
  };
  it.each(Object.keys(KINDS) as KeepsakeKind[])('files a %s under the right chips', (kind) => {
    for (const photos of [undefined, [], ['b1']]) {
      const want = new Set<ChipId>(['all', ...byKind[kind], ...(photos?.length ? (['photos'] as const) : [])]);
      for (const chip of CHIPS) expect(matchesChip({ kind, photos }, chip), `${kind}/${chip}`).toBe(want.has(chip));
    }
  });
  it('treats an unknown chip as All and an unknown kind as a plain keepsake', () => {
    expect(chipOf('nonsense')).toBe('all');
    expect(chipOf('trips')).toBe('trips');
    expect(matchesChip({ kind: 'comet' as KeepsakeKind }, 'all')).toBe(true);
    expect(matchesChip({ kind: 'comet' as KeepsakeKind }, 'dates')).toBe(false);
    expect(kindInfo('comet')).toMatchObject({ label: 'Keepsake', card: 'full' });
    expect(kindInfo('constructor').label).toBe('Keepsake');
  });
});

describe('echoes', () => {
  const today = '2026-12-25';
  it('labels years, half a year and a month, in that order', () => {
    const list = [
      keepsake({ day: '2026-11-25', id: 'month' }), keepsake({ day: '2026-06-25', id: 'half' }),
      keepsake({ day: '2025-12-25', id: 'one' }), keepsake({ day: '2022-12-25', id: 'four' }), keepsake({ day: '2026-12-24' }),
    ];
    expect(echoesFor(list, today).map((e) => [e.k.id, e.label])).toEqual([
      ['one', '1 year ago today'], ['four', '4 years ago today'], ['half', 'Half a year ago today'], ['month', 'A month ago today'],
    ]);
  });
  it('never brings back something tucked away', () => {
    expect(echoesFor([keepsake({ day: '2025-12-25', hidden: true }), keepsake({ day: '2026-11-25', hidden: true })], today)).toEqual([]);
  });
  it.each(['milestone', 'answer', 'laugh'] as const)('skips a %s for the short echoes but not for years', (kind) => {
    expect(echoesFor([keepsake({ kind, day: '2026-11-25' }), keepsake({ kind, day: '2026-06-25' })], today)).toEqual([]);
    expect(echoesFor([keepsake({ kind, day: '2024-12-25' })], today)).toHaveLength(1);
  });
  it('lets 29 February echo on the 28th of a short year', () => {
    const leap = keepsake({ day: '2024-02-29' });
    expect(echoesFor([leap], '2027-02-28').map((e) => e.label)).toEqual(['3 years ago today']);
    expect(echoesFor([leap], '2028-02-28')).toEqual([]);
    expect(echoesFor([leap], '2028-02-29')).toHaveLength(1);
  });
  it('echoes a month-end day exactly once', () => {
    const k = keepsake({ day: '2026-01-31' });
    expect(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-03'].filter((d) => echoesFor([k], d).length > 0)).toEqual(['2026-02-28']);
  });
});

describe('resurfacing', () => {
  const today = '2026-12-25';
  const at = (day: string): number => Date.parse(`${day}T12:00:00Z`);
  const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
  const laugh = (id: string, over: Partial<Laugh> = {}): Laugh =>
    ({ id, v: 1, type: 'joke', text: id, day: '2026-01-01', by: ME, at: at('2026-01-01'), ...over });
  const calls: string[] = [];
  const fixed = (yes: boolean, index = 0): Chance => ({
    chance: () => { calls.push('chance'); return yes; },
    pick: (list) => { calls.push('pick'); return list[index]!; },
  });

  it('needs a quiet day, a yes from the dice, and something old enough', () => {
    const list = [laugh('a')];
    expect(pickResurface(list, today, false, fixed(true), dayOf)).toBeNull();
    expect(pickResurface(list, today, true, fixed(false), dayOf)).toBeNull();
    expect(pickResurface([], today, true, fixed(true), dayOf)).toBeNull();
    calls.length = 0;
    expect(pickResurface(list, today, true, fixed(true), dayOf)?.id).toBe('a');
    expect(calls).toEqual(['chance', 'pick']);
  });
  it('holds the 14 and 60 day boundaries', () => {
    const got = (over: Partial<Laugh>): string | undefined => pickResurface([laugh('a', over)], today, true, fixed(true), dayOf)?.id;
    expect(got({ at: at('2026-12-12') })).toBeUndefined();
    expect(got({ at: at('2026-12-11') })).toBe('a');
    expect(got({ lastShown: '2026-10-27' })).toBeUndefined();
    expect(got({ lastShown: '2026-10-26' })).toBe('a');
  });
  it('leaves muted entries in the vault', () => {
    expect(pickResurface([laugh('a', { muted: true })], today, true, fixed(true), dayOf)).toBeNull();
    expect(pickResurface([laugh('a', { muted: true, lastShown: today })], today, true, fixed(true), dayOf)).toBeNull();
  });
  it('keeps the pick for the rest of the day, whatever the dice say', () => {
    const list = [laugh('c', { lastShown: today }), laugh('b', { lastShown: today }), laugh('a')];
    expect(pickResurface(list, today, false, fixed(false), dayOf)?.id).toBe('b');
  });
  it('does not depend on the order of the list', () => {
    const list = [laugh('c'), laugh('a'), laugh('b')];
    expect(pickResurface(list, today, true, fixed(true, 1), dayOf)?.id).toBe('b');
    expect(pickResurface([...list].reverse(), today, true, fixed(true, 1), dayOf)?.id).toBe('b');
  });
});

describe('words', () => {
  const form = (over: Partial<MemoryInput> = {}): MemoryInput => ({ title: '', caption: '', side: '', day: '2026-12-01', kind: 'memory', by: 'both', ...over });
  it('refuses an empty form and accepts any one of title, caption, photo', () => {
    expect(validateMemory(form({ title: '  ', caption: '\n' }), 0, '2026-12-25')).toEqual({ ok: false, reason: 'empty' });
    expect(validateMemory(form({ title: 'x' }), 0, '2026-12-25').ok).toBe(true);
    expect(validateMemory(form({ caption: 'x' }), 0, '2026-12-25').ok).toBe(true);
    const photo = validateMemory(form({ day: '2026-12-12' }), 1, '2026-12-25');
    expect(photo.ok && photo.value.title).toBe('Saturday 12 December');
  });
  it('trims, collapses and cuts', () => {
    const got = validateMemory(form({ title: `  ${'a'.repeat(90)}`, caption: 'one\n\n\n\ntwo', side: ' a\nb  c ' }), 0, '2026-12-25');
    expect(got.ok && [got.value.title.length, got.value.caption, got.value.side]).toEqual([80, 'one\n\ntwo', 'a b c']);
    expect(cleanSide('y'.repeat(200))).toHaveLength(140);
  });
  it('holds the day at today and repairs a broken one', () => {
    for (const day of ['2026-12-26', '2030-01-01', '', '2026-02-31']) {
      const got = validateMemory(form({ title: 'x', day }), 0, '2026-12-25');
      expect(got.ok && got.value.day).toBe('2026-12-25');
    }
  });
  it('makes a title from the caption at a word boundary', () => {
    const title = fallbackTitle('We walked the whole length of the harbour wall eating chips', '2026-12-01');
    expect(title).toBe('We walked the whole length of the…');
    expect(title.length).toBeLessThanOrEqual(41);
    expect(fallbackTitle('Short one', '2026-12-01')).toBe('Short one');
    expect(cutWords('x'.repeat(50), 10)).toBe(`${'x'.repeat(9)}…`);
  });
  it('titles laughs by type', () => {
    expect(laughTitle({ type: 'joke', text: 'pigeon with ambition' })).toBe('pigeon with ambition');
    expect(laughTitle({ type: 'quote', text: 'We are not lost, we are scenic.' })).toBe('“We are not lost, we are scenic.”');
    expect(laughTitle({ type: 'moment', text: '  ' })).toBe('You had to be there');
    expect(laughTitle({ type: 'quote', text: 'word '.repeat(50) }).length).toBeLessThanOrEqual(80);
  });
});

describe('mosaic', () => {
  it.each([[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]])('fills the frame exactly with %i photos', (count, tiles) => {
    const got = mosaic(count, 6);
    expect(got.tiles).toHaveLength(tiles);
    expect(got.more).toBe(0);
    const cells = new Set<string>();
    for (const r of got.tiles) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) cells.add(`${x},${y}`);
    expect(cells.size).toBe(24);
    expect(got.tiles.reduce((sum, r) => sum + r.w * r.h, 0)).toBe(24);
  });
  it('counts what does not fit on a card', () => {
    expect(mosaic(6, 4)).toMatchObject({ more: 2 });
    expect(mosaic(6, 4).tiles).toHaveLength(4);
    expect(mosaic(0, 4)).toEqual({ tiles: [], more: 0 });
  });
});

describe('who may do what', () => {
  const own = keepsake();
  const date = keepsake({ kind: 'date', source: { module: 'us-dates', kind: 'plan', id: 'p', title: 'Dinner' } });
  it('gives the author everything', () => {
    expect(actionsFor(own, { v: 1, author: ME }, ME, true)).toEqual(['edit', 'side', 'share', 'tuck', 'delete']);
  });
  it('takes nobody for the author while the note about who made it is missing', () => {
    expect(actionsFor(own, undefined, ME, false)).toEqual(['side', 'tuck']);
    expect(actionsFor(own, { v: 1 }, ME, false)).toEqual(['side', 'tuck']);
  });
  it('lets the partner tuck away but not edit or delete', () => {
    expect(actionsFor(own, { v: 1, author: THEM }, ME, false)).toEqual(['side', 'tuck']);
  });
  it('sends other modules’ keepsakes back to their owner', () => {
    expect(actionsFor(date, { v: 1 }, ME, false)).toEqual(['side', 'open', 'tuck']);
    const milestone = keepsake({ kind: 'milestone', source: { module: 'us-common-kit', kind: 'milestone', id: 'd500', title: '500 days' } });
    expect(actionsFor(milestone, undefined, ME, false)).toEqual(['tuck']);
  });
  it('offers to bring back what is tucked away, and never a side for a laugh', () => {
    const laugh = keepsake({ kind: 'laugh', hidden: true, source: { module: 'us-memories', kind: 'laugh', id: 'l', title: 'x' } });
    expect(actionsFor(laugh, { v: 1, author: ME }, ME, false)).toEqual(['edit', 'bring-back', 'delete']);
  });
});

describe('two sides', () => {
  const none: Pair = { ready: true, status: 'empty' };
  const mineIn: Pair = { ready: true, status: 'mine-only', mine: { body: { text: 'mine' }, sealedAt: 1, pending: false, openToPartner: false, locked: false } };
  const mineAhead: Pair = { ...mineIn, mine: { ...mineIn.mine!, openToPartner: 'released', locked: true } };
  const mineGone: Pair = { ...mineIn, mine: { sealedAt: 1, pending: false, openToPartner: 'released', locked: true, removed: true } };
  const theirsIn: Pair = { ready: true, status: 'theirs-only', theirs: { exists: true }, waiting: 'partner' };
  const letter: Pair = { ready: true, status: 'theirs-only', theirs: { exists: true, body: { text: 'theirs' }, via: 'lapsed', sealedAt: 1 } };
  const both: Pair = {
    ready: true, status: 'both',
    mine: { body: { text: 'mine' }, sealedAt: 1, pending: false, openToPartner: 'pair', locked: true },
    theirs: { exists: true, body: { text: 'theirs' }, via: 'pair', sealedAt: 2 },
  };
  const bothUnsynced: Pair = { ...both, mine: { ...both.mine!, openToPartner: false, locked: false }, theirs: { exists: true }, waiting: 'sync' };
  const opened: Pair = { ...both, status: 'revealed', seenAt: 5 };
  const line = (sides?: Record<string, string>) => ({ sides });

  it('chooses how my line is written, row by row', () => {
    expect(composeMode(line(), none, null)).toBe('plain');
    expect(composeMode(line(), mineIn, THEM)).toBe('edit');
    expect(composeMode(line(), mineAhead, THEM)).toBe('plain');
    expect(composeMode(line(), mineGone, THEM)).toBe('plain');
    expect(composeMode(line({ [THEM]: 'hi' }), none, THEM)).toBe('plain');
    expect(composeMode(line({ [THEM]: 'hi' }), letter, THEM)).toBe('sealed');
    expect(composeMode(line(), none, THEM)).toBe('sealed');
    expect(composeMode(line(), undefined, THEM)).toBe('sealed');
    expect(composeMode(line(), theirsIn, THEM)).toBe('sealed');
  });
  it('badges every state', () => {
    const badge = (k: { sides?: Record<string, string> }, P: Pair | undefined) => sideBadge(k, P, ME, THEM);
    expect(badge(line({ [ME]: 'a', [THEM]: 'b' }), none)).toBe('two');
    expect(badge(line(), opened)).toBe('two');
    expect(badge(line(), both)).toBe('both-in');
    expect(badge(line(), theirsIn)).toBe('theirs-tucked');
    expect(badge(line(), bothUnsynced)).toBe('theirs-tucked');
    expect(badge(line(), mineIn)).toBe('mine-tucked');
    expect(badge(line(), mineAhead)).toBe('one');
    expect(badge(line(), letter)).toBe('one');
    expect(badge(line({ [ME]: 'a' }), undefined)).toBe('one');
    expect(badge(line(), none)).toBeNull();
    expect(badge(line(), mineGone)).toBeNull();
    expect(sideBadge(line({ [ME]: 'a' }), undefined, ME, null)).toBe('one');
  });
  it('does not give an unopened side away once the phones have mirrored it', () => {
    const mirrored = line({ [ME]: 'mine', [THEM]: 'theirs' });
    expect(sideBadge(mirrored, both, ME, THEM)).toBe('both-in');
    expect(theirSide(mirrored, both, THEM)).toBe('');
    expect(sideScene(mirrored, both, ME, THEM)).toBe('clams');
    expect(theirSide(mirrored, opened, THEM)).toBe('theirs');
  });
  it('prefers the keepsake line, then the pair, and never a removed part', () => {
    expect(mySide(line({ [ME]: 'newer' }), opened, ME)).toBe('newer');
    expect(mySide(line(), mineIn, ME)).toBe('mine');
    expect(mySide(line(), mineGone, ME)).toBe('');
    expect(theirSide(line(), theirsIn, THEM)).toBe('');
    expect(theirSide(line(), letter, THEM)).toBe('theirs');
    expect(theirSide(line(), { ...letter, theirs: { exists: true, via: 'pair', removed: true } }, THEM)).toBe('');
  });
  it('draws clams while something is sealed, lines once anything is open', () => {
    expect(sideScene(line(), none, ME, THEM)).toBe('none');
    expect(sideScene(line(), mineIn, ME, THEM)).toBe('clams');
    expect(sideScene(line(), theirsIn, ME, THEM)).toBe('clams');
    expect(sideScene(line(), letter, ME, THEM)).toBe('lines');
    expect(sideScene(line({ [ME]: 'a' }), none, ME, null)).toBe('lines');
  });
  it('mirrors my line once it is open, once, and never while it is tucked in or taken back', () => {
    expect(lineToMirror(line(), mineIn, ME)).toBeNull();
    expect(lineToMirror(line(), both, ME)).toBe('mine');
    expect(lineToMirror(line(), mineAhead, ME)).toBe('mine');
    expect(lineToMirror(line({ [ME]: 'mine' }), both, ME)).toBeNull();
    expect(lineToMirror(line(), mineGone, ME)).toBeNull();
    expect(lineToMirror(line(), theirsIn, ME)).toBeNull();
  });
});

describe('widget', () => {
  const echo = { k: keepsake(), label: '1 year ago today', rank: 0 };
  const laugh: Laugh = { id: 'a', v: 1, type: 'joke', text: 'x', day: '2026-01-01', by: ME, at: 1 };
  const base = { echoes: [echo], laugh, total: 3, showEchoes: true, showLaughs: true };
  it('takes the first row that applies and respects both switches', () => {
    expect(widgetState(base).row).toBe('echo');
    expect(widgetState({ ...base, echoes: [] }).row).toBe('laugh');
    expect(widgetState({ ...base, echoes: [], showLaughs: false })).toEqual({ row: 'add', total: 3 });
    expect(widgetState({ ...base, showEchoes: false }).row).toBe('add');
    expect(widgetState({ ...base, echoes: [], laugh: null, total: 0 })).toEqual({ row: 'add', total: 0 });
  });
});

describe('copy', () => {
  const all = [
    ...TITLE_HINTS, ...SIDE_NUDGES, ...RESURFACE_HEADERS, ...BANKED, ...KEPT, ...Object.values(EMPTY_CHIP), ...Object.values(LAUGH_HINTS).flat(),
    ...Object.values(COPY).map((v) => (typeof v === 'function' ? v('Sam') : v)),
  ];
  it('has the full sets', () => {
    expect([TITLE_HINTS.length, SIDE_NUDGES.length, RESURFACE_HEADERS.length, BANKED.length, KEPT.length]).toEqual([12, 10, 8, 6, 6]);
    expect(Object.keys(EMPTY_CHIP)).toHaveLength(8);
    for (const set of Object.values(LAUGH_HINTS)) expect(new Set(set).size).toBe(6);
    expect(new Set(all).size).toBe(all.length);
  });
  it('never hurries anyone', () => {
    for (const text of all) expect(text).not.toMatch(/waiting|still hasn't|yet to|overdue|you haven't/i);
  });
});

describe('long lists', () => {
  const entry = (id: string, title = id, sides?: Record<string, string>) => ({ id, title, ...(sides ? { sides } : {}) });
  it('keeps the very objects that did not change, and only those', () => {
    const before = [entry('a'), entry('b', 'b', { me: 'x' }), entry('c')];
    const next = steady(before, [entry('new'), entry('a'), entry('b', 'b', { me: 'x' }), entry('c', 'other')]);
    expect(next.map((x) => x.id)).toEqual(['new', 'a', 'b', 'c']);
    expect(next[1]).toBe(before[0]);
    expect(next[2]).toBe(before[1]);
    expect(next[3]).not.toBe(before[2]);
    expect(next[3]?.title).toBe('other');
  });
  it('sees a line that came or went', () => {
    const before = [entry('a', 'a', { me: 'x' })];
    expect(steady(before, [entry('a', 'a', { me: 'x', you: 'y' })])[0]).not.toBe(before[0]);
    expect(steady(before, [entry('a')])[0]).not.toBe(before[0]);
  });
});
