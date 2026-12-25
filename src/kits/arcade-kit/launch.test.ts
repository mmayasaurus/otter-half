import { describe, expect, it, vi } from 'vitest';
import { FakePhone, FakeServer, JO, MARA } from './testing/fakeDb';
import type { ChallengeView, DailyView } from './types';

vi.mock('@/core/sdk', () => new FakePhone(new FakeServer(), MARA, JO).sdk());
vi.mock('@/core/registry', () => ({ getFeature: () => undefined, useFeatures: () => ({ features: [], loading: false }) }));
const { parseLaunch, challengeLaunch, dailyLaunch } = await import('./launch');

const GAME = 'arcade-tidestack';
const view = (over: Partial<ChallengeView> = {}): ChallengeView => ({
  id: 'c', gameId: GAME, variantId: 'sprint', seed: 1, rulesVersion: 2, style: 'blind', status: 'open', createdBy: 'you', createdAt: 0,
  expiresAt: 1, role: 'answerer', theirsIn: true, attemptsLeft: 1, canPlay: true, seen: false, ...over,
});

describe('links', () => {
  it('reads one target, challenges first', () => {
    expect(parseLaunch('')).toEqual({ kind: 'lobby' });
    expect(parseLaunch('?mode=sprint')).toEqual({ kind: 'mode', value: 'sprint' });
    expect(parseLaunch('?mode=sprint&daily=2026-12-25&challenge=abc')).toEqual({ kind: 'challenge', value: 'abc' });
    expect(parseLaunch('?daily=soon&match=m1')).toEqual({ kind: 'match', value: 'm1' });
    expect(parseLaunch('?challenge=')).toEqual({ kind: 'lobby' });
  });

  it('checks the challenge before a run may start', () => {
    const at = (v: ChallengeView | undefined, rules = 2, loading = false) => challengeLaunch(v, GAME, rules, loading);
    expect(at(undefined, 2, true).state).toBe('loading');
    expect(at(undefined).state).toBe('not-found');
    expect(at(view({ gameId: 'arcade-cairn' })).state).toBe('not-found');
    expect(at(view()).state).toBe('play');
    expect(at(view({ canPlay: false })).state).toBe('done');
    expect(at(view({ style: 'chase', theirsIn: false, canPlay: false })).state).toBe('waiting-for-pace');
    expect(at(view({ status: 'revealed' })).state).toBe('closed');
    expect(at(view(), 1).state).toBe('update-needed');
    const stale = at(view(), 3);
    expect(stale).toMatchObject({ state: 'closed', challenge: { status: 'drifted', closeReason: 'version', canPlay: false } });
  });

  it('knows what a daily link means today', () => {
    const d = (over: Partial<DailyView>): DailyView => ({
      raftDay: '2026-12-25', gameId: GAME, variantId: 'sprint', seed: 1, rulesVersion: 1, theirsIn: false, revealed: false,
      closed: false, canPlay: true, ...over,
    });
    const mine = { score: 1, durationMs: 1, comfort: 'rolling' as const, at: 1 };
    expect(dailyLaunch(d({}), GAME)).toBe('play');
    expect(dailyLaunch(d({ mine, canPlay: false }), GAME)).toBe('done');
    expect(dailyLaunch(d({ closed: true, canPlay: false }), GAME)).toBe('past');
    expect(dailyLaunch(d({}), 'arcade-cairn')).toBe('other-game');
  });
});
