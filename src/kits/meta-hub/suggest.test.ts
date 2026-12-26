import { describe, expect, it } from 'vitest';
import { FEATURES, UNLISTED, hub, make } from './__fixtures__/manifests';
import { hash32 } from './seed';
import { NEW_FOR_MS, firstPick, isNew, rankFeatures, surprisePick, surprisePool } from './suggest';
import type { HubFeature, RankSignals, SuggestCtx } from './types';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 25, 12);
const signals: RankSignals = { opened: {}, myPins: [], ourPins: [], featured: [], online: true, nowMs: NOW };
const rank = (all: HubFeature[], s: Partial<RankSignals> = {}, c: Partial<SuggestCtx> = {}) =>
  rankFeatures(all, { ...signals, ...s }, { partnerHere: false, seed: 's', ...c }).map((f) => f.id);

/** Rules must beat the 0–7 jitter, so check them under many seeds. */
const always = (check: (seed: string) => void) => {
  for (let i = 0; i < 40; i++) check(`seed${i}`);
};

describe('rankFeatures', () => {
  it('prefers live games while the partner is aboard, and solo-friendly ones otherwise', () => {
    const live = make('arcade-live', { models: ['realtime'], soloPlay: 'prepare' });
    const tool = make('us-tool', { models: ['shared-state'] });
    always((seed) => {
      expect(rank([tool, live], {}, { seed, partnerHere: true })[0]).toBe('arcade-live');
      expect(rank([live, tool], {}, { seed })[0]).toBe('us-tool');
    });
  });

  it('respects the hard filters', () => {
    const long = make('word-long', { minutes: [6, 20] });
    const wired = make('word-wired', { offlineSolo: false });
    const all = [long, wired, hub(UNLISTED), make('us-a')];
    expect(rank(all, {}, { minutes: 5 })).not.toContain('word-long');
    expect(rank(all, { online: false })).not.toContain('word-wired');
    expect(rank(all)).not.toContain(UNLISTED.id);
    expect(rank(all, {}, { pillar: 'together' })).toEqual(['us-a']);
    expect(rank(all, {}, { limit: 2 })).toHaveLength(2);
  });

  it('lets something just opened rest, and lifts shared pins', () => {
    const [a, b] = [make('word-a'), make('arcade-b', { models: ['async-turns'] })]; // same base score
    always((seed) => {
      expect(rank([a, b], { opened: { 'word-a': { last: NOW - HOUR } } }, { seed })[0]).toBe('arcade-b');
      expect(rank([a, b], { ourPins: ['word-a'], myPins: ['word-a'] }, { seed })[0]).toBe('word-a');
      expect(rank([a, b], { myPins: ['arcade-b'] }, { seed })[0]).toBe('arcade-b');
    });
  });

  it('mixes shelves near the top', () => {
    const words = ['a', 'b', 'c', 'd'].map((x) => make(`word-${x}`));
    const others = ['a', 'b', 'c', 'd'].map((x) => make(`arcade-${x}`, { models: ['async-turns'] }));
    always((seed) => {
      const top = rank([...words, ...others], {}, { seed }).slice(0, 4);
      expect(top.filter((id) => id.startsWith('word-')).length).toBe(2);
    });
  });

  it('gives the same order for the same inputs, whatever the input order', () => {
    expect(rank([...FEATURES].reverse())).toEqual(rank(FEATURES));
    expect(rank(FEATURES)).toHaveLength(FEATURES.length);
  });
});

describe('Surprise us', () => {
  const pool = ['a', 'b', 'c'].map((x) => make(`word-${x}`));
  it('goes through the whole pool without repeats, then stops', () => {
    const rejected: string[] = [];
    for (let roll = 0; roll < 3; roll++) rejected.push(surprisePick(pool, 'me', roll, rejected)!.id);
    expect(new Set(rejected).size).toBe(3);
    expect(surprisePick(pool, 'me', 3, rejected)).toBeNull();
  });
  it('is the highest hash for the seed and roll', () => {
    const want = [...pool].sort((a, b) => hash32(`me|7|${b.id}`) - hash32(`me|7|${a.id}`))[0];
    expect(surprisePick(pool, 'me', 7, [])).toBe(want);
  });
  it('never opens on the same pick twice a day, until every one has had its turn', () => {
    always((seed) => {
      let firsts: string[] = [];
      const shown: string[] = [];
      for (let roll = 0; roll < 12; roll++) {
        const next = firstPick(pool, seed, roll, firsts);
        firsts = next.firsts;
        shown.push(next.pick!.id);
      }
      for (const round of [0, 3, 6, 9]) expect(new Set(shown.slice(round, round + 3)).size).toBe(3);
      shown.slice(1).forEach((id, i) => expect(id).not.toBe(shown[i])); // not across two rounds either
    });
  });
  it('remembers other pages’ first picks, and copes with a pool of one or none', () => {
    expect(firstPick([pool[0]], 'me', 1, ['us-x', 'word-a'])).toEqual({ pick: pool[0], firsts: ['us-x', 'word-a'] });
    expect(firstPick([], 'me', 0, ['us-x'])).toEqual({ pick: null, firsts: ['us-x'] });
  });
  it('widens a short list, skips utilities and my two latest opens', () => {
    const lists = make('us-lists', { featurable: false });
    const five = ['a', 'b', 'c', 'd', 'e'].map((x) => make(`arcade-${x}`));
    const ids = (p: HubFeature[]) => p.map((f) => f.id);
    expect(ids(surprisePool([lists, pool[0]], [...pool, lists], [], true))).toEqual(['word-a', 'word-b', 'word-c']);
    expect(ids(surprisePool(five, five, ['arcade-a', 'arcade-c', 'arcade-e'], true))).toEqual(['arcade-b', 'arcade-d', 'arcade-e']);
    expect(ids(surprisePool(pool, pool, ['word-a'], true))).toHaveLength(3);
    expect(surprisePool([make('word-x', { offlineSolo: false })], [], [], false)).toEqual([]);
  });
});

it('isNew: not on day 0, not once opened, and only for 21 days', () => {
  const me = { seen: { a: 0, b: NOW - HOUR, c: NOW - NEW_FOR_MS } };
  const none = new Set<string>();
  expect(isNew('a', me, none, NOW)).toBe(false);
  expect(isNew('b', me, none, NOW)).toBe(true);
  expect(isNew('b', me, new Set(['b']), NOW)).toBe(false);
  expect(isNew('c', me, none, NOW)).toBe(false);
  expect(isNew('unknown', me, none, NOW)).toBe(false);
});
