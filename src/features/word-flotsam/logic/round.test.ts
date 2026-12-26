import { describe, expect, it } from 'vitest';
import { ghostAt } from '@/kits/word-duo-kit';
import { FIXTURE_B } from './fixtures';
import { accept, buildEntry, buildGhost, EMPTY_HAUL, inTime, readHaul } from './round';
import type { Haul } from './types';

const take = (words: readonly string[], step = 1000): Haul => words.reduce((h, w, i) => accept(h, w, (i + 1) * step).haul, EMPTY_HAUL);
const META = { startedAt: 100, endedAt: 90_100, endedBy: 'clock', dictVersion: 'd' } as const;

describe('in time', () => {
  it('grants a quarter of a second after the bell, and nothing before the start', () => {
    expect([inTime(999, 1000, 2000), inTime(1000, 1000, 2000), inTime(2250, 1000, 2000), inTime(2251, 1000, 2000)]).toEqual([false, true, true, false]);
    expect(inTime(9e9, 1000, null)).toBe(true);
  });
});

describe('accept', () => {
  it('adds up in order and marks the ghost with running totals', () => {
    const h = take(['ant', 'neat', 'learn']);
    expect(h.words).toEqual(['ant', 'neat', 'learn']);
    expect(h.raw).toBe(7);
    expect(h.ghost).toEqual([{ t: 1000, k: 'w', v: 1, s: 1 }, { t: 2000, k: 'w', v: 2, s: 3 }, { t: 3000, k: 'w', v: 4, s: 7 }]);
  });
  it('ignores a word that is already in', () => {
    const h = take(['ant']);
    expect(accept(h, 'ant', 5000)).toEqual({ haul: h, points: 0, caught: null });
  });
  it('plays the big moment once on a rack with three whole words', () => {
    const [one, two] = FIXTURE_B.catches;
    const first = accept(take(['rain']), one, 23_400);
    expect(first.caught).toBe('first');
    expect(first.haul.catchAt).toBe(23_400);
    expect(first.haul.ghost.at(-1)).toEqual({ t: 23_400, k: 'c', s: 11 });
    const second = accept(first.haul, two, 30_000);
    expect([second.caught, second.points, second.haul.catchAt]).toEqual(['more', 9, 23_400]);
    expect(second.haul.ghost.filter((e) => e.k === 'c')).toHaveLength(1);
  });
});

describe('finishing', () => {
  it('seals words, points and the time of the catch, never the time of a word', () => {
    const h = take(['ant', 'painter']);
    const entry = buildEntry(h, META);
    expect(entry).toEqual({ v: 1, words: ['ant', 'painter'], raw: 10, catchAt: 2000, ...META });
    expect(buildEntry(EMPTY_HAUL, { ...META, endedBy: 'early' })).toMatchObject({ words: [], raw: 0, catchAt: null, endedBy: 'early' });
  });
  it('stays inside the envelope, giving up the cheapest words', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyz';
    const words = Array.from({ length: 500 }, (_, i) => `${letters[i % 26]}${letters[Math.floor(i / 26)]}${i < 10 ? 'longer' : 'x'}`);
    const entry = buildEntry(take(words), META);
    expect(JSON.stringify(entry).length).toBeLessThanOrEqual(1800);
    expect(entry.words.slice(0, 10)).toEqual(words.slice(0, 10));
  });
  it('leaves a ghost without a single word in it', () => {
    const run = buildGhost(take(['ant', 'painter']), 'me', 12_000);
    expect(JSON.stringify(run)).not.toMatch(/ant|painter/);
    expect(ghostAt(run, 1500).score).toBe(1);
    expect(ghostAt(run, 2000).events.some((e) => e.k === 'c')).toBe(true);
    expect([run.finalScore, run.durationMs]).toEqual([10, 12_000]);
  });
});

describe('a draft', () => {
  it('comes back whole', () => {
    const h = take(['ant', 'painter']);
    expect(readHaul(JSON.parse(JSON.stringify(h)))).toEqual(h);
  });
  it('is mended where it can be and dropped where it cannot', () => {
    expect(readHaul(null)).toBeNull();
    expect(readHaul({ words: 'no' })).toBeNull();
    expect(readHaul({ words: ['ant', 'ant', 3, 'painter'], raw: 999 })).toEqual({ words: ['ant', 'painter'], raw: 10, catchAt: 0, ghost: [] });
  });
});
