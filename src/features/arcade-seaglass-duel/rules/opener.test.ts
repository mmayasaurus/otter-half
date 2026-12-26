import { describe, expect, it } from 'vitest';
import type { MatchDoc } from '@/core/match/game';
import { ROPE_DAYS } from './constants';
import { lastPartnerMatch, nextOpener, ropeOutcome } from './opener';

const view = (players: [string, string], startedAt: number) => ({ data: { players, startedAt } });

describe('who opens', () => {
  it('the creator opens the first board, then the second seat of the last one', () => {
    expect(nextOpener(undefined, 'mara')).toBe('me');
    expect(nextOpener({ players: ['mara', 'jo'] }, 'mara')).toBe('partner');
    expect(nextOpener({ players: ['mara', 'jo'] }, 'jo')).toBe('me');
    expect(nextOpener({ players: ['jo', 'mara'] }, 'mara')).toBe('me');
  });

  it('looks at the newest board against the partner, running or finished, and never at practice', () => {
    const active = [view(['mara', 'jo'], 50), view(['mara', 'ai'], 900)];
    const finished = [view(['jo', 'mara'], 70), view(['mara', 'jo'], 20), view(['ai', 'jo'], 800)];
    expect(lastPartnerMatch(active, finished)?.startedAt).toBe(70);
    expect(lastPartnerMatch([view(['mara', 'jo'], 90)], finished)?.startedAt).toBe(90);
    expect(lastPartnerMatch([view(['mara', 'ai'], 1)], [])).toBeUndefined();
  });
});

describe('what the rope hears', () => {
  const now = 1_800_000_000_000;
  const match = (patch: Partial<MatchDoc>) => ({
    players: ['mara', 'jo'] as [string, string], status: 'finished' as const, result: { winner: 1 as const, reason: 'target' }, finishedAt: now - 1000, ...patch,
  });

  it('a knot for the winner, one together for a tie', () => {
    expect(ropeOutcome('m1', match({}), now)).toEqual({ gameId: 'arcade-seaglass-duel', kind: 'versus', winner: 'jo', key: 'pass:m1' });
    expect(ropeOutcome('m1', match({ result: { winner: 'draw' } }), now)?.winner).toBe('tie');
  });

  it('nothing for resigned, running, called-off or practice boards', () => {
    expect(ropeOutcome('m', match({ result: { winner: 0, reason: 'resign' } }), now)).toBeNull();
    expect(ropeOutcome('m', match({ status: 'active', result: null, finishedAt: null }), now)).toBeNull();
    expect(ropeOutcome('m', match({ status: 'abandoned', result: null }), now)).toBeNull();
    expect(ropeOutcome('m', match({ players: ['mara', 'ai'] }), now)).toBeNull();
    expect(ropeOutcome('m', match({ players: ['ai', 'mara'] }), now)).toBeNull();
  });

  it('nothing once the board is more than 14 days old', () => {
    const limit = ROPE_DAYS * 86_400_000;
    expect(ropeOutcome('m', match({ finishedAt: now - limit }), now)).not.toBeNull();
    expect(ropeOutcome('m', match({ finishedAt: now - limit - 1 }), now)).toBeNull();
  });
});
