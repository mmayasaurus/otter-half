import { beforeAll, describe, expect, it } from 'vitest';
import type { Dictionary } from '@/kits/word-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { ENTRY_BYTES, GHOST_EVENTS, GRACE_MS } from '../config';
import { gridOf } from './boards';
import { FIXTURE_A as A } from './fixtures';
import { addWord, buildEntry, buildGhost, EMPTY_TALLY, fitEntry, judge, readDraft, seenIn, tallyOf, type JudgeContext } from './round';
import { findPath } from './trace';
import type { WordAt } from './types';

let dict: Dictionary;
beforeAll(() => {
  dict = loadTestDictionary();
});
const ctx = (over: Partial<JudgeContext> = {}): JudgeContext => ({
  dict, grid: gridOf(A), minLength: 3, seen: new Set(), at: 5000, startedAt: 1000, endsAt: 121_000, ...over,
});
const path = (word: string): number[] => findPath(A, word) ?? [];

describe('judge', () => {
  it('accepts a real word and prices it', () => {
    expect(judge(path('tide'), ctx())).toMatchObject({ type: 'accept', word: 'tide', points: 2 });
  });
  it('ignores what is not a trace', () => {
    expect(judge([0], ctx())).toEqual({ type: 'ignore' });
    expect(judge([], ctx())).toEqual({ type: 'ignore' });
    expect(judge([0, 15, 3], ctx())).toEqual({ type: 'ignore' }); // not neighbours
    expect(judge([0, 1, 0], ctx())).toEqual({ type: 'ignore' }); // the same cell twice
  });
  it('keeps to the clock, with a quarter second of grace', () => {
    expect(judge(path('tide'), ctx({ at: 999 }))).toEqual({ type: 'ignore' });
    expect(judge(path('tide'), ctx({ at: 121_000 + GRACE_MS })).type).toBe('accept');
    expect(judge(path('tide'), ctx({ at: 121_001 + GRACE_MS }))).toEqual({ type: 'ignore' });
    expect(judge(path('tide'), ctx({ at: 9e12, endsAt: null })).type).toBe('accept');
  });
  it('says why a word is turned down', () => {
    expect(judge([0, 1], ctx())).toMatchObject({ type: 'reject', reason: 'too-short', word: 'ti' });
    expect(judge(path('tide'), ctx({ seen: new Set(['tide']) }))).toMatchObject({ type: 'reject', reason: 'repeat' });
    expect(judge([5, 6, 9], ctx())).toMatchObject({ type: 'reject', reason: 'unknown', word: 'ano' });
    expect(judge(path('and'), ctx({ minLength: 4 }))).toMatchObject({ type: 'reject', reason: 'too-short' });
  });
});

describe('the tally', () => {
  it('collects words once, in order, with running points', () => {
    let t = addWord(EMPTY_TALLY, 'tide', 1200.4);
    t = addWord(t, 'and', 2500);
    t = addWord(t, 'tide', 2600);
    expect(t).toEqual({ words: [['tide', 1200], ['and', 2500]], raw: 3 });
    expect(seenIn(t)).toEqual(new Set(['tide', 'and']));
    expect(tallyOf(t.words)).toEqual(t);
  });
  it('restores a draft and survives a broken one', () => {
    expect(readDraft({ words: [['tide', 5], ['x'], 7], unknown: ['zzz', 4], turns: 2 })).toEqual({ words: [['tide', 5]], unknown: ['zzz'], turns: 2 });
    expect(readDraft({ words: [] })).toEqual({ words: [], unknown: [], turns: 0 });
    for (const bad of [null, 4, 'x', {}, { words: 'no' }]) expect(readDraft(bad)).toBeNull();
  });
});

describe('finishing', () => {
  const meta = { asked: ['zorp'], startedAt: 1_800_000_000_000, endedAt: 1_800_000_120_000, endedBy: 'clock' as const, dictVersion: 'wk-1' };
  const many = (n: number, len = 4): WordAt[] =>
    Array.from({ length: n }, (_, i) => [i.toString(26).replace(/[0-9]/g, (d) => 'qrstuvwxyz'[Number(d)]).padStart(len, 'a'), 700 * i + 123]);
  const size = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;

  it('builds an entry, also from no words at all', () => {
    expect(buildEntry(tallyOf([['tide', 5], ['and', 9]]), meta)).toMatchObject({ v: 1, raw: 3, words: [['tide', 5], ['and', 9]], asked: ['zorp'], endedBy: 'clock' });
    expect(buildEntry(EMPTY_TALLY, { ...meta, endedBy: 'recovered' })).toMatchObject({ raw: 0, words: [], endedBy: 'recovered' });
  });
  it('gives up times before it gives up words', () => {
    const small = buildEntry(tallyOf(many(40)), meta);
    expect(small.words[1][1]).toBe(823);
    const big = buildEntry(tallyOf(many(150)), meta);
    expect(size(big)).toBeLessThanOrEqual(ENTRY_BYTES);
    expect(big.words).toHaveLength(150);
    expect(big.raw).toBe(300);
  });
  it('sheds the cheapest words last of all, and stays honest about the points', () => {
    const entry = fitEntry({ v: 1, words: [...many(200, 6), ...many(60, 3)], asked: [], raw: 9999, startedAt: 1, endedAt: 2, endedBy: 'clock', dictVersion: 'x' });
    expect(size(entry)).toBeLessThanOrEqual(ENTRY_BYTES);
    expect(entry.words.every(([w]) => w.length === 6)).toBe(true);
    expect(entry.raw).toBe(entry.words.length * 6);
  });
  it('records a ghost of times and totals, without words', () => {
    const ghost = buildGhost(tallyOf([['tide', 1000], ['and', 3000]]), 'me', 60_000);
    expect(ghost).toEqual({ by: 'me', durationMs: 60_000, finalScore: 3, events: [{ t: 1000, k: 'w', v: 2, s: 2 }, { t: 3000, k: 'w', v: 1, s: 3 }] });
    expect(JSON.stringify(ghost)).not.toContain('tide');
  });
  it('folds words beyond the cap into the last event', () => {
    const ghost = buildGhost(tallyOf(many(GHOST_EVENTS + 10)), 'me', 1);
    expect(ghost.events).toHaveLength(GHOST_EVENTS);
    expect(ghost.finalScore).toBe(2 * (GHOST_EVENTS + 10));
    expect(ghost.events.at(-1)?.s).toBe(ghost.finalScore);
    expect(ghost.durationMs).toBeGreaterThanOrEqual(ghost.events.at(-1)?.t ?? 0);
  });
});
