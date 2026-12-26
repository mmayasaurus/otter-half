import { describe, expect, it } from 'vitest';
import type { PartySession } from '@/kits/party-play-kit';
import { TALE_CARDS } from '../content';
import { bookPages, forkLine } from './book';
import { FIXTURE } from './fixture';
import { chartOf, edgesOf, mapOf } from './map';
import {
  canonicalSession, endingKey, foundFirst, openTales, parseEndingKey, placesTaken, startSeat, startTide, suggestOrder, suggestTale,
} from './shelf';
import type { SessionLists, TaleSession } from './shelf';
import { fill, howYouGotHere, passedOn, sayAnswer, tideAt, visibleHalf } from './text';
import { nodeOf } from './walk';
import type { RunRecord } from '../types';

const names = { a: 'Sam', b: 'Kit' };

describe('words', () => {
  it('puts names in, whatever is in them', () => {
    expect(fill("{a}'s hat is on {b}, not {a}.", names)).toBe("Sam's hat is on Kit, not Sam.");
    expect(fill('{a} and {b}', { a: '$& {b}', b: '$1' })).toBe('$& {b} and $1');
  });
  it('says what was passed on', () => {
    const dark = nodeOf(FIXTURE, 'dark');
    expect(passedOn(dark, 'a', { n: 'dark', s: 1 })).toBe('THE LAMP HAS A BABY.');
    expect(passedOn(dark, 'b', { n: 'dark', s: 0 })).toBe('A bell and a cough.');
    expect(passedOn(dark, 'b', { n: 'dark', s: 'say', text: 'hm' })).toBe('hm');
    for (const a of [null, { n: 'dark', s: 'told' as const }, { n: 'gate', s: 0 as const }, { n: 'dark', v: 'a' as const }]) expect(passedOn(dark, 'a', a)).toBeNull();
    expect(visibleHalf(nodeOf(FIXTURE, 'one'), 'a')).toBeUndefined();
  });
  it('tidies a line of my own', () => {
    expect(sayAnswer('x', '  two \n lamps ')).toEqual({ n: 'x', s: 'say', text: 'two lamps' });
    expect(sayAnswer('x', '   ')).toBeNull();
    expect((sayAnswer('x', 'y'.repeat(300)) as { text: string }).text).toHaveLength(140);
  });
  it('knows whose tide it was', () => {
    const stops = [{ slot: 0, how: 'tide' as const }, { slot: 1 }, { slot: 2, how: 'sync' as const }, { slot: 3, how: 'tide' as const }];
    expect([0, 1, 3, 4].map((s) => tideAt('a', stops, s))).toEqual(['a', 'b', 'b', 'a']);
  });
  it('tells how you got here, leaving out what did not happen', () => {
    const how = (...hows: (string | undefined)[]) => howYouGotHere(hows.map((h) => ({ how: h as never })));
    expect(how('sync', 'sync', undefined, 'sync', 'compromise', 'tide')).toBe('In sync at 3 of 5 forks, one third way, and the tide stepped in once.');
    expect(how('sync', 'sync')).toBe('In sync at 2 of 2 forks.');
    expect(how('tide', 'tide', 'drift')).toBe('The tide stepped in twice, and one pure drift.');
    expect(how('easy', 'easy', 'tide', 'tide', 'tide')).toBe('The tide stepped in three times, and two easy nods.');
    expect(how()).toBe('');
  });
});

const run = (id: string, at: number, over: Partial<RunRecord> = {}): RunRecord => ({
  id, at, taleId: 'tale-0001', rev: 1, endingId: 'toast', a: 'me', b: 'sam', path: [], stops: [], tideNext: 'me', ...over });

describe('the book', () => {
  const path = ['one', 'gate', 'over', 'dark', 'hall', 'fork', 'down'];
  const stops = [{ n: 'gate', how: 'compromise' as const }, { n: 'dark' }, { n: 'fork', how: 'tide' as const, pick: 'b' as const }];
  const pages = bookPages(FIXTURE, { path, stops }, { a: 'S$&m', b: '{a}' });
  it('has every page, both halves marked, the forks as sentences, and the ending', () => {
    expect(pages.map((p) => p.by)).toEqual([undefined, undefined, undefined, undefined, undefined, 'a', 'b', undefined, undefined, undefined, undefined, undefined]);
    expect(pages[1]?.text).toBe('Two gates, says S$&m to {a}. One of them hums.');
    expect(pages[2]?.text).toBe('So you climb over the wall between them.');
    expect(pages[5]?.text).toContain('smaller lamp');
    expect(pages[6]?.text).toContain('polite cough');
    expect(pages[9]?.text).toBe('So you two went down.');
    expect(pages.at(-1)?.text).toBe('All the Cheese\n\nNobody hurried.');
  });
  it('has no sentence for a split scene', () => expect(forkLine(nodeOf(FIXTURE, 'dark'), stops[1])).toBeNull());
});

describe('the map', () => {
  const map = mapOf(FIXTURE);
  it('keeps the start, the stops and the endings', () => {
    expect(map.points.map((p) => [p.id, p.kind, p.row])).toEqual([
      ['one', 'start', 0], ['gate', 'fork', 1], ['dark', 'split', 2], ['fork', 'fork', 3], ['down', 'ending', 4], ['end-up', 'ending', 4]]);
    expect(map.edges.map((e) => e.key)).toEqual(['one>gate', 'gate>left', 'gate>right', 'gate>over', 'dark>hall', 'fork>up', 'fork>down']);
    expect(new Set(map.edges.map((e) => e.d)).size).toBe(map.edges.length);
    for (const p of map.points) expect(p.x > 0 && p.x < map.width && p.y > 0 && p.y < map.height).toBe(true);
  });
  it('colours in what was followed, and hints at what was not', () => {
    const one = { path: ['one', 'gate', 'left', 'dark', 'hall', 'fork', 'down'], endingId: 'cheese' };
    expect([...edgesOf(map, one.path)]).toEqual(['one>gate', 'gate>left', 'dark>hall', 'fork>down']);
    expect(chartOf(FIXTURE, [one])).toMatchObject({ streams: 1, hiddenStream: true, allFound: false });
    const two = { path: ['one', 'gate', 'over', 'dark', 'hall', 'fork', 'up', 'end-up'], endingId: 'stars' };
    expect(chartOf(FIXTURE, [one, two, two])).toMatchObject({ streams: 2, hiddenStream: false, allFound: true });
    expect(chartOf(FIXTURE, [])).toMatchObject({ streams: 0, hiddenStream: false, allFound: false });
  });
});

const session = (id: string, over: Partial<PartySession> = {}): TaleSession => ({
  id, moduleId: 'party-tales', mode: 'read', createdBy: 'me', createdAt: 1, updatedAt: 1, pace: 'async', reveal: 'per-step', setting: 'apart',
  seed: 's', config: { taleId: 'tale-0001', rev: 1, creatorSeat: 'a', tide: 'a' }, steps: [0, 1], sealed: {}, watched: {}, revealedSteps: [],
  status: 'collecting', ...over }) as TaleSession;
const of = (taleId: string) => ({ config: { taleId, rev: 1, creatorSeat: 'a', tide: 'a' } });
const lists = (over: Partial<SessionLists>): SessionLists => ({ forMe: [], mineWaiting: [], toReveal: [], resumable: [], ...over });
const ALL = new Set(TALE_CARDS.map((c) => c.id));

describe('open tales', () => {
  it('have a status each, in the order of what is ready for me', () => {
    const last = session('s1', { ...of('tale-0001'), status: 'finished' });
    const fresh = session('s2', { ...of('tale-0002'), updatedAt: 5 });
    const older = session('s3', { ...of('tale-0003'), updatedAt: 2 });
    const vote = session('s4', of('tale-0004'));
    const carry = session('s5', of('tale-0005'));
    const nap = session('s6', of('tale-0006'));
    const { open } = openTales(lists({ toReveal: [fresh, last, older], forMe: [vote, fresh], resumable: [carry], mineWaiting: [nap] }), ALL);
    expect(open.map((o) => [o.session.id, o.status])).toEqual([['s1', 'last'], ['s3', 'new'], ['s2', 'new'], ['s4', 'vote'], ['s5', 'carry'], ['s6', 'asleep']]);
    expect(placesTaken(open)).toBe(5);
  });
  it('leave out what was put back, and what is resting', () => {
    const left = session('s1', { status: 'finished', summary: { left: true } });
    const resting = session('s2', of('tale-0004'));
    expect(openTales(lists({ toReveal: [left], forMe: [resting] }), new Set(['tale-0001']))).toEqual({ open: [], doubles: [] });
  });
  it('keep one session for each tale: the one with more in it, then the smaller id', () => {
    const thin = session('s1');
    const full = session('s2', { sealed: { me: [0], sam: [0] } });
    expect(canonicalSession([thin, full])?.id).toBe('s2');
    expect(canonicalSession([session('s9'), session('s3')])?.id).toBe('s3');
    const { open, doubles } = openTales(lists({ resumable: [thin], forMe: [full] }), ALL);
    expect([open.map((o) => o.session.id), doubles.map((s) => s.id)]).toEqual([['s2'], ['s1']]);
    const done = session('s0', { status: 'finished' });
    expect(openTales(lists({ toReveal: [done], resumable: [thin] }), ALL).open).toHaveLength(2);
  });
});

describe('the suggestion', () => {
  const ctx = { runs: [], hearts: new Set<string>(), day: '2026-01-02' };
  const ids = (cards: { id: string }[]) => cards.map((c) => c.id);
  it('puts tales you never finished first, then the mood, the hearts and the endings left', () => {
    const runs = [run('r1', 10), run('r2', 20, { taleId: 'tale-0002', endingId: 'hat' }), run('r3', 30, { endingId: 'alibi' })];
    const order = ids(suggestOrder(TALE_CARDS, { ...ctx, runs, mood: 'dreamy' }));
    expect(order[0]).toBe('tale-0003');
    expect(order.slice(-2)).toEqual(['tale-0002', 'tale-0001']);
    expect(ids(suggestOrder(TALE_CARDS, { ...ctx, hearts: new Set(['tale-0005']) }))[0]).toBe('tale-0005');
    expect(new Set(order).size).toBe(6);
  });
  it('shuffles by the day, the same on both phones', () => {
    const orders = Array.from({ length: 12 }, (_, i) => ids(suggestOrder(TALE_CARDS, { ...ctx, day: `2026-01-${i + 10}` }))[0]);
    expect(new Set(orders).size).toBeGreaterThan(2);
    expect(suggestOrder(TALE_CARDS, ctx)).toEqual(suggestOrder([...TALE_CARDS].reverse(), ctx));
  });
  it('skips open tales, relaxes mood and minutes, never depth', () => {
    const order = suggestOrder(TALE_CARDS, ctx);
    expect(suggestTale(order, new Set([order[0]!.id]))?.id).toBe(order[1]!.id);
    expect(suggestTale(order, new Set(), { moods: ['romantic'] })?.id).toBe('tale-0003');
    expect(suggestTale(order, new Set(), { moods: ['grateful'], minutesMax: 1 })?.id).toBe(order[0]!.id);
    expect(suggestTale(order, new Set(), { depth: [1, 1], moods: ['romantic'] })?.depth).toBe(1);
    expect(suggestTale(order, new Set(), { depth: [3, 4] })).toBeNull();
    expect(suggestTale(order, ALL)).toBeNull();
  });
});

describe('seats and the tide', () => {
  const runs = [run('r1', 10, { a: 'me', b: 'sam' }), run('r2', 20, { a: 'sam', b: 'me', tideNext: 'sam' })];
  it('swaps the seats each time a tale is read again', () => {
    expect(startSeat(runs, 'tale-0001', 'me', 'sam', 's')).toBe('a');
    expect(startSeat(runs, 'tale-0001', 'sam', 'me', 's')).toBe('b');
    expect(startSeat(runs.slice(0, 1), 'tale-0001', 'me', 'sam', 's')).toBe('b');
    expect(new Set(Array.from({ length: 20 }, (_, i) => startSeat(runs, 'tale-0002', 'me', 'sam', `s${i}`)))).toEqual(new Set(['a', 'b']));
  });
  it('carries the tide from tale to tale, by person', () => {
    expect(startTide(runs, 'me', 'sam', 'a')).toBe('b');
    expect(startTide(runs, 'sam', 'me', 'a')).toBe('a');
    expect(startTide(runs.slice(0, 1), 'me', 'sam', 'b')).toBe('b');
    expect(startTide([], 'me', 'sam', 'b')).toBe('a');
  });
  it('lets one run be the first to an ending, on both phones alike', () => {
    const [early, late] = [run('r1', 10), run('r2', 20)];
    expect([foundFirst([early, late], early), foundFirst([early, late], late)]).toEqual([true, false]);
    const [x, y] = [run('x', 10), run('y', 10)];
    expect([foundFirst([y, x], x), foundFirst([x, y], y)]).toEqual([true, false]);
    expect(foundFirst([], early)).toBe(true);
    expect(foundFirst([late], run('r3', 30, { endingId: 'alibi' }))).toBe(true);
  });
  it('reads ending keys', () => {
    expect(parseEndingKey(endingKey('tale-0001', 'next-door'))).toEqual({ taleId: 'tale-0001', endingId: 'next-door' });
    for (const bad of ['', 'x', '.x', 'x.']) expect(parseEndingKey(bad)).toBeNull();
  });
});
