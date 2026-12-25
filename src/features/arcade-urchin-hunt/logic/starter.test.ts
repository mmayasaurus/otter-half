import { describe, expect, it } from 'vitest';
import { nextStarter, type PastHunt } from './starter';

const hunt = (id: string, players: string[], starter: 0 | 1): PastHunt => ({ id, players, starter });

describe('who starts the next hunt', () => {
  it('lets the invited partner start the very first one', () => {
    expect(nextStarter([], 'a', 'b')).toBe(1);
    expect(nextStarter([hunt('9', ['a', 'ai'], 0)], 'a', 'b')).toBe(1);
  });

  it('alternates by member, whoever creates the hunt', () => {
    // a created, b started: now a starts, from either seat.
    const first = hunt('1', ['a', 'b'], 1);
    expect(nextStarter([first], 'a', 'b')).toBe(0);
    expect(nextStarter([first], 'b', 'a')).toBe(1);
  });

  it('looks at the newest hunt between the two, not at bot hunts', () => {
    const hunts = [hunt('3', ['b', 'a'], 1), hunt('1', ['a', 'b'], 1), hunt('7', ['a', 'ai'], 0)];
    // In hunt 3, a sat in seat 1 and started, so b is next.
    expect(nextStarter(hunts, 'a', 'b')).toBe(1);
    expect(nextStarter(hunts, 'b', 'a')).toBe(0);
  });
});
