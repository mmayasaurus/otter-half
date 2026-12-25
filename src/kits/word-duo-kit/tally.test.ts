import { describe, expect, it } from 'vitest';
import { markTodayCore, readTally, recordBestCore } from './tally';
import { pair, solo } from './testing/fake-io';

const M = 'word-tide-table';

describe('days we both played', () => {
  it('counts a day once, whoever marks it, and sums the years', async () => {
    const { raft, robin, sam } = pair();
    const read = () => readTally(robin.db.list(`${M}.tally`), new Date(raft.clock).toISOString().slice(0, 10));
    raft.clock = Date.parse('2026-12-30T12:00:00Z');
    expect(read()).toEqual({ days: 0, today: false });
    await Promise.all([markTodayCore(robin, M), markTodayCore(sam, M)]);
    expect(read()).toEqual({ days: 1, today: true });
    raft.clock += 5 * 86_400_000;
    expect(read()).toEqual({ days: 1, today: false });
    await markTodayCore(sam, M);
    expect(read()).toEqual({ days: 2, today: true });
    expect([...raft.docs.keys()].sort()).toEqual([`${M}.tally/y2026`, `${M}.tally/y2027`]);
  });
});

describe('personal bests', () => {
  it('start with a baseline, then only improve', async () => {
    const { robin } = solo();
    const high = (v: number) => recordBestCore(robin, M, 'score', v, true);
    const low = (v: number) => recordBestCore(robin, M, 'time.easy', v, false);
    expect([await high(10), await high(10), await high(9), await high(11)]).toEqual([false, false, false, true]);
    expect([await low(60), await low(61), await low(59)]).toEqual([false, false, true]);
    expect(await high(Number.NaN)).toBe(false);
    expect(robin.db.get(`${M}.tally`, 'best.m_robin')?.data).toEqual({ b: { score: 11, 'time.easy': 59 } });
  });
});
