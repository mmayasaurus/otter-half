import { describe, expect, it } from 'vitest';
import { pass } from './fixtures/fakePort';
import { ROBIN, SAM, T0 } from './fixtures/match';
import { robin, run, sam, server } from './fixtures/twoPhones';
import { recordLiveOn, recordPracticeOn } from './live';
import { headToHead, personalBest, statsFor } from './results.logic';
import type { LiveResult } from './live';
import type { ResultRecord } from './types';

const set: LiveResult = { matchId: 'set1', game: 'table-speed', finishedAt: T0, winner: ROBIN, scores: { [SAM]: 1, [ROBIN]: 2 }, presetId: 'same-rank' };

describe('live results', () => {
  it('are one record however many phones report them, and pay both', async () => {
    const both = await run(Promise.all([recordLiveOn(sam, set), recordLiveOn(robin, set)]), 500);
    expect([...both].sort()).toEqual(['already', 'recorded']);
    expect(server.doc('table-core-kit.results', 'set1')).toMatchObject({
      live: true, rewarded: true, weight: 1, commits: 0, scores: [1, 2], outcome: { kind: 'win', winner: 1, reason: 'live' }, passport: true,
    });
    expect(server.grants.has(`table:set1:shells:${SAM}`)).toBe(true);
    expect(server.grants.has(`table:set1:shells:${ROBIN}`)).toBe(true);
    expect(await run(recordLiveOn(sam, set))).toBe('already');
  });
  it('are refused for other games, strangers and phones without a connection', async () => {
    await expect(recordLiveOn(sam, { ...set, game: 'table-chess' })).rejects.toMatchObject({ reason: 'unavailable' });
    await expect(recordLiveOn(sam, { ...set, winner: 'm-else' })).rejects.toMatchObject({ reason: 'setup' });
    await expect(recordLiveOn(sam, { ...set, scores: { [SAM]: 1 } })).rejects.toMatchObject({ reason: 'setup' });
    sam.setOnline(false);
    await expect(recordLiveOn(sam, set)).rejects.toMatchObject({ reason: 'offline' });
  });
  it('count in the head-to-head, but not for who started', async () => {
    await run(recordLiveOn(sam, { ...set, winner: null }), 300);
    const r = server.doc<ResultRecord>('table-core-kit.results', 'set1')!;
    expect(headToHead([r, { ...r, outcome: { kind: 'win', winner: 0, reason: 'live' } }])).toMatchObject({ played: 2, draws: 1, byFirstSeat: [0, 0] });
    expect(statsFor(r, SAM)[0]).toMatchObject({ mode: 'live', result: 'draw' });
  });
});

describe('live practice', () => {
  it('counts once per key and pays a Shell, also without a connection', async () => {
    const p = { game: 'table-speed', key: 'k1', result: 'win', level: 'ripple' } as const;
    sam.setOnline(false);
    void recordPracticeOn(sam, p);
    await pass(50);
    sam.setOnline(true);
    await pass(100);
    await run(recordPracticeOn(sam, p));
    expect([...server.plays.values()]).toEqual([expect.objectContaining({ key: 'solo:k1', vs: 'ai', mode: 'ripple', result: 'win' })]);
    expect([...server.grants.values()].filter((g) => g.shells === 1)).toHaveLength(1);
  });
});

describe('personalBest', () => {
  const r = (over: Partial<ResultRecord>): ResultRecord => ({
    matchId: 'x', game: 'table-golf', mode: 'partner', finishedAt: T0, outcome: { kind: 'win', winner: 0, reason: '' }, seats: [SAM, ROBIN], firstSeat: 0,
    scores: [12, 20], commits: 10, presetId: 'quick', feats: [], tags: {}, rewarded: true, weight: 2, ...over,
  });
  const list = [r({}), r({ scores: [9, 30] }), r({ scores: [2, 3], presetId: 'classic' }), r({ scores: [1, 1], called: true }), r({ scores: [0, 0], headStart: { forSeat: 0, optionId: 'x' } })];
  it('takes the lowest where low is good, within one preset', () => {
    expect(personalBest(list, { game: 'table-golf', member: SAM, presetId: 'quick' })).toBe(9);
    expect(personalBest(list, { game: 'table-golf', member: ROBIN, presetId: 'quick' })).toBe(20);
    expect(personalBest(list, { game: 'table-golf', member: SAM })).toBeNull();
    expect(personalBest(list, { game: 'table-golf', member: SAM, presetId: 'jokers' })).toBeNull();
    expect(personalBest(list.map((x) => ({ ...x, game: 'table-yacht' })), { game: 'table-yacht', member: SAM, presetId: 'quick' })).toBe(12);
    expect(statsFor(r({}), SAM)[0]).not.toHaveProperty('score');
  });
});
