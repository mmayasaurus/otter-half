import { createRng } from '@/core/match/rng';
import { describe, expect, it } from 'vitest';
import { setupDuel, type DuelState } from '../rules/duel';
import { statusOf, type StatusInput } from './status';

const base = setupDuel(createRng('status'));
const say = (patch: Partial<StatusInput>, state: Partial<DuelState> = {}): string => {
  const { title, detail } = statusOf({
    state: { ...base, ...state }, view: { phase: 'idle', watch: null, sending: false, round: 1 }, rested: true, mySeat: 0, names: ['Ana', 'Jo'],
    practice: false, online: true, here: false, over: false, resignedBy: null, line: null, ...patch,
  });
  return [title, detail].filter(Boolean).join(' | ');
};
const watching = { phase: 'watch' as const, watch: { seat: 1 as const, swap: 1, of: 2, film: true }, sending: false, round: 1 };

describe('the banner of a passed board', () => {
  it('counts my swaps', () => {
    expect(say({})).toContain('Your turn · 2 swaps');
    expect(say({}, { swapsLeft: 1 })).toBe('1 swap left');
  });
  it('says when the partner is here and when they are away', () => {
    expect(say({ here: true }, { turnSeat: 1 })).toBe('Jo is here, choosing…');
    expect(say({}, { turnSeat: 1 })).toBe("Jo's turn. We'll let you know.");
  });
  it('names the turn being played back, even when it is my turn by now', () => {
    expect(say({ view: watching, rested: false })).toBe("Jo's turn · swap 1 of 2");
  });
  it('explains a missing connection on my turn', () => {
    expect(say({ online: false })).toBe('Swaps need a connection. A Same Tide dip works offline.');
  });
  it('keeps the result to itself until the last swap has settled', () => {
    const over = { over: { winner: 0 as const, reason: 'target' as const }, meters: [61, 54] as [number, number] };
    expect(say({ over: true, rested: false, view: watching }, over)).not.toContain('61');
    expect(say({ over: true }, over)).toContain('61 to 54');
  });
  it('handles a resigned board, a called-off one, and somebody looking on', () => {
    expect(say({ over: true, resignedBy: 1 })).toContain('Jo');
    expect(say({ over: true })).toContain('put away');
    expect(say({ mySeat: null })).toBe('Watching from the shore.');
  });
  it('lets the otter think', () => {
    expect(say({ practice: true, names: ['Ana', 'the otter'] }, { turnSeat: 1 })).toBe('The otter is thinking…');
  });
});
