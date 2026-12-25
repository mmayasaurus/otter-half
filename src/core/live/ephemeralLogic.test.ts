import { describe, expect, it } from 'vitest';
import { NEVER, isNewer, mergeLww, nextStamp, readStamp } from './ephemeralLogic';

describe('last-write-wins', () => {
  it('a later write wins; a tie goes to the higher member id on both phones', () => {
    expect(isNewer({ at: 2, by: 'a' }, { at: 1, by: 'b' })).toBe(true);
    expect(isNewer({ at: 1, by: 'b' }, { at: 2, by: 'a' })).toBe(false);
    expect(isNewer({ at: 5, by: 'b' }, { at: 5, by: 'a' })).toBe(true);
    expect(isNewer({ at: 5, by: 'a' }, { at: 5, by: 'b' })).toBe(false);
    expect(isNewer({ at: 5, by: 'a' }, { at: 5, by: 'a' })).toBe(false);
    expect(isNewer({ at: 1, by: 'a' }, NEVER)).toBe(true);
  });

  it('local stamps move forward even when the clock steps back', () => {
    const first = nextStamp(NEVER, 1000.7, 'a');
    expect(first).toEqual({ at: 1000, by: 'a' });
    expect(nextStamp(first, 900, 'a')).toEqual({ at: 1001, by: 'a' });
    expect(nextStamp(first, 5000, 'b')).toEqual({ at: 5000, by: 'b' });
  });

  it('both phones converge whatever order the writes arrive in', () => {
    const start = { value: 'initial', stamp: NEVER };
    const w1 = { value: 'one', stamp: { at: 10, by: 'a' } };
    const w2 = { value: 'two', stamp: { at: 10, by: 'b' } };
    const w3 = { value: 'three', stamp: { at: 9, by: 'b' } };
    const phoneA = [w1, w2, w3].reduce(mergeLww, start);
    const phoneB = [w3, w2, w1].reduce(mergeLww, start);
    expect(phoneA.value).toBe('two');
    expect(phoneB.value).toBe('two');
    expect(mergeLww(phoneA, w3)).toBe(phoneA);
  });

  it('rejects malformed stamps from the wire', () => {
    expect(readStamp(12, 'a')).toEqual({ at: 12, by: 'a' });
    expect(readStamp('12', 'a')).toBeNull();
    expect(readStamp(0, 'a')).toBeNull();
    expect(readStamp(Number.NaN, 'a')).toBeNull();
    expect(readStamp(12, '')).toBeNull();
    expect(readStamp(12, 7)).toBeNull();
  });
});
