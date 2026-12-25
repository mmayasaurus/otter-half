import { describe, expect, it } from 'vitest';
import type { ChallengeView, DailyView, GhostBlob } from '@/kits/arcade-kit';
import { challengePlan, dailyPlan, echoPlan, expectsEcho, freePlan, nextPlan } from './plan';
import { cleanControls, DEFAULT_CONTROLS, distanceOf, stepsToMs } from './input/prefs';

const ghost: GhostBlob = { v: 1, seed: 9, rulesVersion: 1, score: 4200, inputs: '' };
const daily = {
  raftDay: '2030-01-02', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 5, rulesVersion: 0, theirsIn: false,
  revealed: false, closed: false, canPlay: true,
} as DailyView;
const view = {
  id: 'c1', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 9, rulesVersion: 1, style: 'chase', status: 'open',
  role: 'answerer', theirsIn: true, canPlay: true, attemptsLeft: 3,
} as ChallengeView;

describe('run plans', () => {
  it('plays a daily only while it is mine to play', () => {
    expect(dailyPlan(daily)).toEqual({ variant: 'sprint', seed: 5, context: { kind: 'daily', raftDay: '2030-01-02' } });
    expect(dailyPlan(undefined)).toBeNull();
    expect(dailyPlan({ ...daily, canPlay: false })).toBeNull();
    expect(dailyPlan({ ...daily, gameId: 'arcade-cairn' })).toBeNull();
  });

  it('plays an open challenge with its echo, and refuses closed or older ones', () => {
    expect(challengePlan(view, ghost)).toMatchObject({ seed: 9, ghost, echoOf: 'partner', context: { kind: 'challenge', challengeId: 'c1' } });
    expect(challengePlan(view, { ...ghost, seed: 10 })?.ghost).toBeUndefined();
    expect(challengePlan({ ...view, variantId: 'endless' }, ghost)?.ghost).toBeUndefined();
    expect(challengePlan({ ...view, canPlay: false }, ghost)).toBeNull();
    expect(challengePlan({ ...view, rulesVersion: 2 }, ghost)).toBeNull();
    expect(challengePlan({ ...view, status: 'revealed' }, ghost)).toBeNull();
    expect(expectsEcho(view)).toBe(true);
    expect(expectsEcho({ ...view, style: 'blind' })).toBe(false);
  });

  it('knows what "Dip again" means', () => {
    const fresh = { seed: 77, context: { kind: 'free' as const } };
    expect(nextPlan(freePlan('endless', 1), fresh)).toEqual(freePlan('endless', 77));
    const echo = echoPlan(ghost, 'mine');
    expect(nextPlan(echo, fresh)).toBe(echo);
    const chase = challengePlan(view, ghost)!;
    expect(nextPlan(chase, { seed: 9, context: chase.context })).toBe(chase);
    expect(nextPlan(chase, fresh)).toEqual(freePlan('sprint', 77));
    expect(nextPlan(dailyPlan(daily)!, fresh)).toEqual(freePlan('sprint', 77));
  });
});

describe('control preferences', () => {
  it('survives anything found in storage', () => {
    for (const bad of [null, 5, 'pads', [], { scheme: 'tilt', repeatDelay: 'x', dragPerColumn: 7 }]) expect(cleanControls(bad)).toEqual(DEFAULT_CONTROLS);
    expect(cleanControls({ scheme: 'pads', repeatDelay: 99, repeatEvery: 0, tapSides: false, dragPerColumn: 0.6 }))
      .toEqual({ scheme: 'pads', repeatDelay: 15, repeatEvery: 1, tapSides: false, dragPerColumn: 0.6 });
  });
  it('names distances and speaks milliseconds', () => {
    expect([1, 0.8, 0.6].map((dragPerColumn) => distanceOf({ ...DEFAULT_CONTROLS, dragPerColumn }))).toEqual(['relaxed', 'standard', 'quick']);
    expect([6, 15, 1, 6].map(stepsToMs)).toEqual([100, 250, 17, 100]);
  });
});
