import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import type { Gift } from '@/kits/pet-goods-kit';
import { OTTER_CALLS } from '@/kits/pet-otter-kit';
import { CHIRP_DELETE_MS, CHIRP_KEEP_MS, JAR_DRAWS_PER_DAY, JAR_LINES_MAX, NOTE_MAX } from '../limits';
import type { ChirpDoc, JarState, KeptDoc, MeaningDoc, OpenedDoc, OtterCall, ParcelDoc, Row } from '../types';
import { answerTo, answersMine, canChirp, defaultLabel, isQuiet, labelFor, nextFav, pendingChirps, quickCalls, staleChirpIds, wasLive } from './chirps';
import { EMPTY_JAR, canAddLine, drawFromJar, drawsLeft, jarLevel, spendDraw } from './jar';
import { keptFor, overflowKept } from './kept';
import { kindnessDue } from './kindness';
import { arrivalOf, buildTray, paperLeftToday, paperNoun, parcelState, parseOpenKey, triggerOf } from './parcels';
import { cleanText, textLength } from './text';

const T = 1_800_000_000_000;
const HOUR = 3_600_000;

describe('cleanText', () => {
  it('trims and folds every run of whitespace, line breaks included', () => {
    expect(cleanText('  soup\n\n is\t ready  ', 40)).toEqual({ ok: true, text: 'soup is ready' });
  });
  it('refuses nothing at all', () => {
    expect(cleanText(' \n\t ', 10)).toEqual({ ok: false, why: 'empty' });
  });
  it('counts code points, so an emoji is one', () => {
    expect(textLength('🦦🦦')).toBe(2);
    expect(cleanText('🦦'.repeat(NOTE_MAX), NOTE_MAX).ok).toBe(true);
    expect(cleanText('🦦'.repeat(NOTE_MAX + 1), NOTE_MAX)).toEqual({ ok: false, why: 'long' });
  });
  it('measures after cleaning', () => {
    expect(cleanText(`a${' '.repeat(50)}b`, 3)).toEqual({ ok: true, text: 'a b' });
  });
});

describe('chirps', () => {
  const chirp = (id: string, over: Partial<ChirpDoc> = {}): Row<ChirpDoc> => ({ id, data: { from: 'b', to: 'a', call: 'coo', at: T, ...over } });

  it('plays only mine, strictly after the cursor, oldest first', () => {
    const rows = [chirp('04'), chirp('02'), chirp('03', { from: 'a', to: 'b' }), chirp('01')];
    expect(pendingChirps(rows, 'a', '01', T).map((c) => c.id)).toEqual(['02', '04']);
    expect(pendingChirps(rows, 'a', undefined, T).map((c) => c.id)).toEqual(['01', '02', '04']);
    expect(pendingChirps(rows, 'a', '04', T)).toEqual([]);
  });
  it('keeps the newest five of eight', () => {
    const rows = Array.from({ length: 8 }, (_, i) => chirp(`0${i}`));
    expect(pendingChirps(rows, 'a', undefined, T).map((c) => c.id)).toEqual(['03', '04', '05', '06', '07']);
  });
  it('lets a call go after 48 hours', () => {
    expect(pendingChirps([chirp('1')], 'a', undefined, T + CHIRP_KEEP_MS)).toHaveLength(1);
    expect(pendingChirps([chirp('1')], 'a', undefined, T + CHIRP_KEEP_MS + 1)).toHaveLength(0);
  });
  it('ignores calls it does not know', () => {
    expect(pendingChirps([chirp('1', { call: 'moo' as OtterCall })], 'a', undefined, T)).toEqual([]);
  });
  it('tidies by age alone, whoever sent it, fifty at a time', () => {
    const old = Array.from({ length: 60 }, (_, i) => chirp(`x${i}`, i % 2 ? { from: 'a', to: 'b' } : {}));
    expect(staleChirpIds(old, T + CHIRP_DELETE_MS)).toEqual([]);
    expect(staleChirpIds(old, T + CHIRP_DELETE_MS + 1)).toHaveLength(50);
  });
  it('allows six a minute and says how long the breath is', () => {
    const at = [0, 5, 10, 15, 20].map((s) => T + s * 1000);
    expect(canChirp(at, T + 25_000).ok).toBe(true);
    const six = [...at, T + 25_000];
    expect(canChirp(six, T + 30_000)).toEqual({ ok: false, waitMs: 30_000 });
    expect(canChirp(six, T + 59_999)).toEqual({ ok: false, waitMs: 1 });
    expect(canChirp(six, T + 60_000)).toEqual({ ok: true, waitMs: 0 });
    // two devices put a seventh in: the second oldest is the gate
    expect(canChirp([...six, T + 26_000], T + 30_000).waitMs).toBe(35_000);
  });
  it('prefers our own meaning', () => {
    const m = new Map<string, MeaningDoc>([['coo', { text: "soup's ready", by: 'b', at: T }]]);
    expect(labelFor('coo', m)).toBe("soup's ready");
    expect(labelFor('hah', m)).toBe(defaultLabel('hah'));
    expect(OTTER_CALLS).toHaveLength(10);
  });
  it('knows an answer when it hears one', () => {
    expect(answerTo({ id: 'x', finishedAt: T }, T + 8_000)).toBe('x');
    expect(answerTo({ id: 'x', finishedAt: T }, T + 8_001)).toBeUndefined();
    expect(answerTo(null, T)).toBeUndefined();
    const rows = [chirp('mine', { from: 'a', to: 'b' }), chirp('theirs')];
    expect(answersMine('mine', rows, 'a', T + 30_000)).toBe(true);
    expect(answersMine('mine', rows, 'a', T + 30_001)).toBe(false);
    expect(answersMine('theirs', rows, 'a', T)).toBe(false);
    expect(answersMine(undefined, rows, 'a', T)).toBe(false);
    expect(wasLive(T, T + 30_000)).toBe(true);
    expect(wasLive(T, T + 30_001)).toBe(false);
  });
  it('remembers three favourites and fills up with the usual ones', () => {
    expect(nextFav(['coo', 'hum', 'hah'], 'hum')).toEqual(['hum', 'coo', 'hah']);
    expect(nextFav(['coo', 'hum', 'hah'], 'buzz')).toEqual(['buzz', 'coo', 'hum']);
    expect(quickCalls(undefined)).toEqual(['chirp', 'coo', 'hum']);
    expect(quickCalls(['coo'])).toEqual(['coo', 'chirp', 'hum']);
  });
  it('reads quiet water', () => {
    expect(isQuiet(null, T)).toBe(false);
    expect(isQuiet(undefined, T)).toBe(false);
    expect(isQuiet(T, T)).toBe(false);
    expect(isQuiet(Number.MAX_SAFE_INTEGER, T)).toBe(true);
  });
});

describe('paper parcels', () => {
  const parcel = (over: Partial<ParcelDoc> = {}): ParcelDoc => ({ from: 'b', to: 'a', slips: [{ k: 'note', text: 'hi' }], wrap: 'wrap-kelp-ribbon', deliver: 'now', sentAt: T, ...over });
  const row = (id: string, over: Partial<ParcelDoc> = {}): Row<ParcelDoc> => ({ id, data: parcel(over) });
  const gift = (id: string, over: Partial<Gift> = {}): Gift => ({ id, from: 'b', to: 'a', ownedIds: ['o'], wrap: 'wrap-net-bundle', deliver: 'now', sentAt: T, state: 'in-pocket', ...over });
  const none = new Map<string, OpenedDoc>();

  it('the sender can only ever compute "sent"', () => {
    const variants: ParcelDoc[] = [parcel(), parcel({ deliver: { at: T + HOUR } }), parcel({ deliver: { at: T - HOUR } }), parcel({ deliver: 'rainy-day' })];
    const opened: (OpenedDoc | undefined)[] = [undefined, { arrivedAt: T, trigger: 'now' }, { arrivedAt: T, openedAt: T, trigger: 'rainy' }];
    for (const p of variants) for (const o of opened) expect(parcelState(p, o, 'b', T)).toBe('sent');
  });
  it('the receiver sees it arrive, then open', () => {
    expect(parcelState(parcel(), undefined, 'a', T)).toBe('in-pocket');
    expect(parcelState(parcel({ deliver: { at: T + 1 } }), undefined, 'a', T)).toBe('wrapped');
    expect(parcelState(parcel({ deliver: { at: T } }), undefined, 'a', T)).toBe('in-pocket');
    expect(parcelState(parcel({ deliver: 'rainy-day' }), undefined, 'a', T + 90 * 24 * HOUR)).toBe('wrapped');
    expect(parcelState(parcel({ deliver: 'rainy-day' }), { arrivedAt: T, trigger: 'rainy' }, 'a', T)).toBe('in-pocket');
    expect(parcelState(parcel(), { arrivedAt: T, openedAt: T, trigger: 'now' }, 'a', T)).toBe('opened');
    expect(arrivalOf(parcel({ deliver: { at: T - 5 } }), undefined, T)).toBe(T - 5);
    expect(triggerOf(parcel(), undefined)).toBe('now');
    expect(triggerOf(parcel({ deliver: { at: T } }), undefined)).toBe('time');
    expect(triggerOf(parcel(), { arrivedAt: T, trigger: 'rainy' })).toBe('rainy');
  });
  it('shows three at most, and the fourth steps up when one is opened', () => {
    const rows = [row('4', { sentAt: T + 4 }), row('1', { sentAt: T + 1 }), row('3', { sentAt: T + 3 }), row('2', { sentAt: T + 2 })];
    expect(buildTray([], rows, none, 'a', T + 9).map((e) => e.key)).toEqual(['p.1', 'p.2', 'p.3']);
    const opened = new Map<string, OpenedDoc>([['2', { arrivedAt: T + 2, openedAt: T + 5, trigger: 'now' }]]);
    expect(buildTray([], rows, opened, 'a', T + 9).map((e) => e.key)).toEqual(['p.1', 'p.3', 'p.4']);
  });
  it('mixes gifts and paper by arrival, rainy days first, ties by key', () => {
    const rows = [row('b', { sentAt: T + 2 }), row('a', { sentAt: T + 2 })];
    const gifts = [gift('z', { sentAt: T + 1 }), gift('r', { sentAt: T + 8, deliver: 'rainy-day' })];
    expect(buildTray(gifts, rows, none, 'a', T + 9).map((e) => e.key)).toEqual(['g.r', 'g.z', 'p.a']);
    expect(buildTray([gift('t', { deliver: { at: T + 7 } })], rows, none, 'a', T + 9).map((e) => e.key)).toEqual(['p.a', 'p.b', 'g.t']);
  });
  it('never shows what I sent, or paper that travels with a gift', () => {
    expect(buildTray([], [row('1', { from: 'a', to: 'b' }), row('2', { giftId: 'g' })], none, 'a', T)).toEqual([]);
  });
  it('three papers a day, mine only, a new day starts over', () => {
    const key = (ts: number): string => (ts < T + HOUR ? 'd1' : 'd2');
    const mine = (id: string, sentAt = T): Row<ParcelDoc> => row(id, { from: 'a', to: 'b', sentAt });
    expect(paperLeftToday([], 'a', 'd1', key)).toBe(3);
    expect(paperLeftToday([mine('1'), row('x'), row('y')], 'a', 'd1', key)).toBe(2);
    expect(paperLeftToday([mine('1'), mine('2'), mine('3'), mine('4')], 'a', 'd1', key)).toBe(0);
    expect(paperLeftToday([mine('1'), mine('2'), mine('3')], 'a', 'd2', key)).toBe(3);
  });
  it('reads the keys in the route', () => {
    expect(parseOpenKey('g.abc')).toEqual({ kind: 'gift', id: 'abc' });
    expect(parseOpenKey('p.a.b')).toEqual({ kind: 'paper', id: 'a.b' });
    expect(parseOpenKey('q.abc')).toBeNull();
    expect(parseOpenKey('p.')).toBeNull();
    expect(paperNoun([{ k: 'coupon', text: 'x' }])).toBe('coupon');
    expect(paperNoun([{ k: 'note', text: 'x' }])).toBe('note');
  });
});

describe('the comfort jar', () => {
  const otterIds = Array.from({ length: 24 }, (_, i) => `o${String(i + 1).padStart(2, '0')}`);
  const run = (partnerIds: string[], n: number, start: JarState = EMPTY_JAR) => {
    let state = start;
    return Array.from({ length: n }, () => {
      const r = rng(`me|jar|${state.n}`);
      const d = drawFromJar({ partnerIds, otterIds, state, rand: () => r.next() });
      state = d.next;
      return d;
    });
  };
  const cycles = (ids: string[], size: number): string[][] => Array.from({ length: Math.floor(ids.length / size) }, (_, i) => ids.slice(i * size, (i + 1) * size));

  it('goes through every partner line before any comes back', () => {
    const partnerIds = Array.from({ length: 7 }, (_, i) => `p${i}`);
    const draws = run(partnerIds, 200);
    const theirs = draws.filter((d) => d.source === 'partner').map((d) => d.id);
    expect(theirs.length).toBeGreaterThan(120);
    for (const cycle of cycles(theirs, 7)) expect([...cycle].sort()).toEqual(partnerIds);
    const otters = draws.filter((d) => d.source === 'otter').map((d) => d.id);
    expect(new Set(otters.slice(0, 24)).size).toBe(Math.min(24, otters.length));
    draws.forEach((d, i) => { if (i) expect(d.id).not.toBe(draws[i - 1]?.id); });
  });
  it('never says the same line twice running, even with a single one', () => {
    const draws = run(['only'], 120);
    draws.forEach((d, i) => { if (i) expect(d.id).not.toBe(draws[i - 1]?.id); });
    expect(draws.filter((d) => d.id === 'only').length).toBeGreaterThan(20);
  });
  it('answers with the otter when nobody has written, all 24 before a repeat', () => {
    const draws = run([], 72);
    expect(draws.every((d) => d.source === 'otter')).toBe(true);
    for (const cycle of cycles(draws.map((d) => d.id), 24)) expect(new Set(cycle).size).toBe(24);
  });
  it('forgets lines that were taken out', () => {
    const start: JarState = { n: 9, drawn: ['gone', 'p1'], otterDrawn: ['o01', 'o99'], last: 'gone' };
    const draws = run(['p1', 'p2'], 40, start);
    expect(draws.some((d) => d.id === 'gone')).toBe(false);
    expect(draws[0]?.next.drawn).not.toContain('gone');
    expect(draws[0]?.next.otterDrawn).not.toContain('o99');
  });
  it('is the same on two of my devices', () => {
    expect(run(['p1', 'p2', 'p3'], 30).map((d) => d.id)).toEqual(run(['p1', 'p2', 'p3'], 30).map((d) => d.id));
  });
  it('three draws a day, then a new day', () => {
    let s = EMPTY_JAR;
    expect(drawsLeft(s, 'd1')).toBe(JAR_DRAWS_PER_DAY);
    for (let i = 0; i < 3; i++) s = spendDraw(s, 'd1');
    expect(drawsLeft(s, 'd1')).toBe(0);
    expect(drawsLeft(s, 'd2')).toBe(3);
    expect(spendDraw(s, 'd2')).toMatchObject({ day: 'd2', count: 1 });
  });
  it('holds forty lines and shows only a level', () => {
    expect(canAddLine(JAR_LINES_MAX - 1)).toBe(true);
    expect(canAddLine(JAR_LINES_MAX)).toBe(false);
    expect([0, 1, 5, 6, 15, 16, 40].map(jarLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('kept and kindness', () => {
  const kept = (id: string, over: Partial<KeptDoc> = {}): Row<KeptDoc> => ({ id, data: { kind: 'note', text: id, from: 'b', at: T, ...over } });
  it('pinned first, then newest', () => {
    const rows = [kept('1'), kept('2', { at: T + 2 }), kept('3', { at: T + 1, pinned: true }), kept('4', { kind: 'word' })];
    expect(keptFor(rows, 'notes').map((r) => r.id)).toEqual(['3', '2', '1']);
    expect(keptFor(rows, 'words').map((r) => r.id)).toEqual(['4']);
    expect(keptFor(rows, 'coupons')).toEqual([]);
  });
  it('lets the oldest unpinned ones go beyond the limit', () => {
    const rows = [kept('old', { at: T - 9 }), kept('pin', { at: T - 99, pinned: true }), kept('mid', { at: T - 5 }), kept('new')];
    expect(overflowKept(rows, 4)).toEqual([]);
    expect(overflowKept(rows, 2)).toEqual(['old', 'mid']);
  });
  it('one kindness a local day, again after an undo', () => {
    expect(kindnessDue(undefined, 'd1')).toBe(true);
    expect(kindnessDue({ kindDay: 'd1' }, 'd1')).toBe(false);
    expect(kindnessDue({ kindDay: 'd1' }, 'd2')).toBe(true);
    expect(kindnessDue({}, 'd1')).toBe(true);
  });
});
