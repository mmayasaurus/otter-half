import { describe, expect, it } from 'vitest';
import { MIN_TAP_GAP_MS, RACE_MS, initRace, raceResult, reduceRace, tapsPerSecond, trackPosition } from './tapRace';

const tap = { tap: 1 } as const;

describe('Tap Race rules', () => {
  it('starts everyone at zero', () => {
    expect(initRace({ players: ['a', 'b'] }).taps).toEqual({ a: 0, b: 0 });
    expect(initRace({ players: ['a'] }).taps).toEqual({ a: 0 });
  });

  it('counts a tap for whoever sent it', () => {
    let s = initRace({ players: ['a', 'b'] });
    s = reduceRace(s, tap, { from: 'a', elapsed: 100 });
    s = reduceRace(s, tap, { from: 'b', elapsed: 120 });
    s = reduceRace(s, tap, { from: 'a', elapsed: 300 });
    expect(s.taps).toEqual({ a: 2, b: 1 });
  });

  it('counts the very first tap at time zero', () => {
    const s = reduceRace(initRace({ players: ['a'] }), tap, { from: 'a', elapsed: 0 });
    expect(s.taps.a).toBe(1);
  });

  it('ignores accidental double taps, strangers and taps after the bell', () => {
    let s = initRace({ players: ['a', 'b'] });
    s = reduceRace(s, tap, { from: 'a', elapsed: 500 });
    const same = reduceRace(s, tap, { from: 'a', elapsed: 500 + MIN_TAP_GAP_MS - 1 });
    expect(same).toBe(s);
    expect(reduceRace(s, tap, { from: 'b', elapsed: 501 }).taps.b).toBe(1);
    expect(reduceRace(s, tap, { from: 'zed', elapsed: 600 })).toBe(s);
    expect(reduceRace(s, tap, { from: 'a', elapsed: RACE_MS })).toBe(s);
  });

  it('has no result until ten seconds of play, then names the winner', () => {
    let s = initRace({ players: ['a', 'b'] });
    s = reduceRace(s, tap, { from: 'b', elapsed: 100 });
    expect(raceResult(s, { elapsed: RACE_MS - 1 })).toBeNull();
    expect(raceResult(s, { elapsed: RACE_MS })).toEqual({ winner: 'b', taps: { a: 0, b: 1 } });
  });

  it('calls a tie a tie, and a solo run a win', () => {
    expect(raceResult(initRace({ players: ['a', 'b'] }), { elapsed: RACE_MS })!.winner).toBeNull();
    expect(raceResult(initRace({ players: ['a'] }), { elapsed: RACE_MS + 50 })!.winner).toBe('a');
  });

  it('formats speed and track position', () => {
    expect(tapsPerSecond(63)).toBe('6.3');
    const s = { taps: { a: 40, b: 10 }, last: { a: 0, b: 0 } };
    expect(trackPosition(40, s)).toBe(1);
    expect(trackPosition(10, s)).toBe(0.25);
    expect(trackPosition(5, { taps: { a: 5 }, last: { a: 0 } })).toBe(0.25);
  });
});
