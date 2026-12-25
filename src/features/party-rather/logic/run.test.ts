import { describe, expect, it } from 'vitest';
import { answerOf, newRun, remaining, runReduce } from './run';
import type { RunEvent, RunState } from './run';

const go = (s: RunState, ...events: RunEvent[]): RunState => events.reduce(runReduce, s);
const pair = (n = 3, pace: 'brisk' | 'easy' | 'untimed' = 'brisk', hidden: boolean[] = Array(n).fill(false)): RunState =>
  go(newRun(hidden, pace), { type: 'start', at: 0 }, { type: 'tick', at: 3000 });

describe('runReduce', () => {
  it('counts down three seconds, or to a shared moment', () => {
    const s = go(newRun([false], 'brisk'), { type: 'start', at: 100 });
    expect(s).toMatchObject({ phase: 'countdown', at: 3100 });
    expect(runReduce(s, { type: 'tick', at: 3099 }).phase).toBe('countdown');
    expect(runReduce(s, { type: 'tick', at: 3100 })).toMatchObject({ phase: 'pair', index: 0, at: 3100 });
    expect(go(newRun([false], 'brisk'), { type: 'start', at: 100, goAt: 5000 }).at).toBe(5000);
    expect(go(newRun([false], 'brisk'), { type: 'start', at: 100, goAt: 50 }).at).toBe(3100);
  });
  it('guards the first moment, records the pick and moves on after the gap', () => {
    const s = pair();
    expect(runReduce(s, { type: 'pick', side: 'L', at: 3119 })).toBe(s);
    const picked = runReduce(s, { type: 'pick', side: 'L', at: 4240 });
    expect(picked).toMatchObject({ phase: 'gap', picks: 'L', t: [12] });
    expect(runReduce(picked, { type: 'pick', side: 'R', at: 4400 })).toBe(picked);
    expect(runReduce(picked, { type: 'tick', at: 4489 }).phase).toBe('gap');
    expect(runReduce(picked, { type: 'tick', at: 4490 })).toMatchObject({ phase: 'pair', index: 1, at: 4490 });
  });
  it('lets the clock skip a pair, but never when untimed', () => {
    expect(runReduce(pair(), { type: 'tick', at: 6000 })).toMatchObject({ phase: 'gap', picks: '-', t: [30] });
    const calm = pair(3, 'untimed');
    expect(runReduce(calm, { type: 'tick', at: 999_999 })).toBe(calm);
    expect(runReduce(calm, { type: 'skip', at: 5000 })).toMatchObject({ phase: 'gap', picks: '-' });
    expect(runReduce(pair(), { type: 'skip', at: 5000 }).phase).toBe('pair');
    expect(remaining(pair(3, 'easy'), 4000)).toBe(4000);
    expect(remaining(calm, 4000)).toBe(0);
  });
  it('pauses when the phone is put away and gives the pair a fresh clock', () => {
    const paused = runReduce(pair(), { type: 'hide', at: 5000 });
    expect(paused.phase).toBe('paused');
    expect(runReduce(paused, { type: 'tick', at: 90_000 })).toBe(paused);
    expect(runReduce(paused, { type: 'resume', at: 90_000 })).toMatchObject({ phase: 'pair', index: 0, at: 90_000, picks: '' });
    const inGap = go(pair(), { type: 'pick', side: 'R', at: 4000 }, { type: 'hide', at: 4100 });
    expect(inGap).toMatchObject({ phase: 'paused', index: 1, picks: 'R' });
    expect(go(pair(1), { type: 'pick', side: 'R', at: 4000 }, { type: 'hide', at: 4100 }).phase).toBe('done');
  });
  it('never shows a hidden pair', () => {
    const s = pair(4, 'brisk', [true, false, true, true]);
    expect(s).toMatchObject({ phase: 'pair', index: 1, picks: '-' });
    const end = go(s, { type: 'pick', side: 'L', at: 4000 }, { type: 'tick', at: 4300 });
    expect(end).toMatchObject({ phase: 'done', picks: '-L--' });
    expect(answerOf(end)).toEqual({ picks: '-L--', t: [30, 10, 30, 30], w: 30 });
    expect(pair(2, 'brisk', [true, true])).toMatchObject({ phase: 'done', picks: '--' });
  });
  it('runs twenty pairs in about sixty-five seconds when nobody picks', () => {
    let s = pair(20);
    let at = 3000;
    while (s.phase !== 'done') s = runReduce(s, { type: 'tick', at: (at += 10) });
    expect(s.picks).toBe('-'.repeat(20));
    expect(at).toBe(3000 + 20 * 3250);
    expect(answerOf(pair(1, 'untimed')).w).toBe(0);
  });
});
