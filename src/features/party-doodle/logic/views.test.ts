import { describe, expect, it } from 'vitest';
import { isMilestone } from '../config';
import type { GalleryEntry, RoundView } from './types';
import { inkColl, lobbyBuckets, monthBefore, paidToday, roundView, setStars, starsFor, tierFor, utcDay, utcMonth } from './views';

const round = (id: string, over: Partial<RoundView> = {}, cardId?: string, outcome: RoundView['state']['outcome'] = null): RoundView => ({
  id, drawerId: 'a', guesserId: 'b', iDraw: false, myTurn: true, status: 'active', moveCount: 0,
  startedAt: Number(id.slice(1)), updatedAt: 0, finishedAt: null, pending: false,
  config: { v: 1, rid: id, kind: 'ink', pace: 'async', tier: 1, a: '', alts: '', source: 'pack', ...(cardId ? { cardId } : {}) },
  state: { v: 1, k: id, a: '', alts: '', tier: 1, maxHints: 0, guesses: [], hints: [], outcome, points: 0 },
  ...over,
});
const none = new Set<string>();

describe('dates', () => {
  const at = Date.UTC(2026, 0, 31, 23, 59);
  it('shards by UTC day and month', () => {
    expect([utcDay(at), utcMonth(at), inkColl(at)]).toEqual(['2026-01-31', '2026-01', 'party-doodle.ink.2026-01-31']);
    expect([monthBefore('2026-01'), monthBefore('2026-03', 3)]).toEqual(['2025-12', '2025-12']);
  });
});

describe('roundView', () => {
  it('covers every state', () => {
    const rest = new Set(['c1']);
    expect(roundView(round('r1'), none)).toBe('guess');
    expect(roundView(round('r1', { iDraw: true }), none)).toBe('floating');
    expect(roundView(round('r1', { status: 'finished' }, undefined, 'solved'), none)).toBe('result');
    expect(roundView(round('r1', { status: 'finished' }, undefined, 'dropped'), none)).toBe('gone');
    expect(roundView(round('r1', { status: 'abandoned' }), none)).toBe('gone');
    expect(roundView(round('r1', {}, 'c1'), rest)).toBe('resting');
  });
});

describe('lobbyBuckets', () => {
  const rounds = [
    round('r3'), round('r1'), round('r2', {}, 'c1'),
    round('r4', { iDraw: true }), round('r5', { iDraw: true }, 'c1'), round('r9', { iDraw: true }),
    round('r6', { iDraw: true, status: 'finished', finishedAt: 5 }, undefined, 'missed'),
    round('r7', { iDraw: true, status: 'finished', finishedAt: 4 }, undefined, 'solved'),
    round('r8', { status: 'finished', finishedAt: 4 }, undefined, 'solved'),
  ];
  const ids = (list: RoundView[]) => list.map((r) => r.id);
  it('sorts rounds into stacks', () => {
    const b = lobbyBuckets(rounds, { resting: none, seen: new Set(['r7']), openSets: none });
    expect([ids(b.forMe), ids(b.cameBack), ids(b.floating)]).toEqual([['r1', 'r2', 'r3'], ['r6'], ['r9', 'r5', 'r4']]);
  });
  it('leaves resting cards out of both roles and the floating count', () => {
    const b = lobbyBuckets(rounds, { resting: new Set(['c1']), seen: none, openSets: none });
    expect([ids(b.forMe), ids(b.floating)]).toEqual([['r1', 'r3'], ['r9', 'r4']]);
  });
  it('leaves the rounds of a live set in progress to the set', () => {
    const r = round('r1');
    r.config.set = { id: 's1', index: 0 };
    expect(lobbyBuckets([r], { resting: none, seen: none, openSets: new Set(['s1']) }).forMe).toHaveLength(1);
    const mine = { ...r, iDraw: true, myTurn: false };
    expect(lobbyBuckets([mine], { resting: none, seen: none, openSets: new Set(['s1']) }).floating).toEqual([]);
    expect(lobbyBuckets([r], { resting: none, seen: none, openSets: none }).forMe).toHaveLength(1);
  });
});

describe('paying', () => {
  it('pays four solved rounds a day', () => {
    const entries = ['2026-01-02', '2026-01-02', '2026-01-01'].map((d): Pick<GalleryEntry, 'paid'> => ({ paid: { a: d } }));
    expect([paidToday(entries, 'a', '2026-01-02'), paidToday(entries, 'b', '2026-01-02')]).toEqual([2, 0]);
    expect([tierFor('solved', 3), tierFor('solved', 4), tierFor('missed', 0)]).toEqual(['quick', 'none', 'none']);
  });
  it('never gives three stars', () => {
    expect([starsFor({ outcome: 'passed', hints: 0 }), starsFor({ outcome: 'solved', hints: 1 }), starsFor({ outcome: 'solved', hints: 0 })]).toEqual([0, 1, 2]);
    expect([setStars(0, 4), setStars(3, 4), setStars(4, 4)]).toEqual([0, 1, 2]);
  });
  it('knows its milestones', () => {
    expect([4, 5, 10, 99, 100, 125, 150, 200].filter(isMilestone)).toEqual([5, 10, 100, 150, 200]);
  });
});
