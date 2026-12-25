import { describe, expect, it } from 'vitest';
import { createExpiry, remainingAt, ROUND_GRACE_MS, withinRound } from './countdown';
import { clockText, timerCall } from './RoundTimer';

describe('countdown', () => {
  it('accepts entries up to and including the grace', () => {
    expect(withinRound(1000, 1000)).toBe(true);
    expect(withinRound(1000, 1000 + ROUND_GRACE_MS)).toBe(true);
    expect(withinRound(1000, 1001 + ROUND_GRACE_MS)).toBe(false);
  });
  it('never goes below zero', () => {
    expect(remainingAt(1000, 400)).toBe(600);
    expect(remainingAt(1000, 4000)).toBe(0);
  });
  it('expires once per end time, also when it starts late, and only while armed', () => {
    const expired = createExpiry();
    expect(expired(1000, 500, true)).toBe(false);
    expect(expired(1000, 0, false)).toBe(false);
    expect(expired(1000, 0, true)).toBe(true);
    expect(expired(1000, 0, true)).toBe(false);
    expect(expired(9000, 8000, true)).toBe(false);
    expect(expired(9000, 0, true)).toBe(true);
  });
  it('writes and calls out the time', () => {
    expect([0, 9, 60, 125].map(clockText)).toEqual(['0:00', '0:09', '1:00', '2:05']);
    expect(timerCall(61, 60)).toBe('1 minute left');
    expect(timerCall(31, 30)).toBe('30 seconds left');
    expect(timerCall(40, 8)).toBe('10 seconds left');
    expect(timerCall(1, 0)).toBe('Time');
    expect(timerCall(29, 28)).toBeNull();
    expect(timerCall(0, 0)).toBeNull();
  });
});
