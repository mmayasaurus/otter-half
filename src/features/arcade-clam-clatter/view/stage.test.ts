// @vitest-environment happy-dom
// What is shown is what was written down: at normal speed, three times as fast, or skipped.
import { describe, expect, it, vi } from 'vitest';
import { BOT_OTTER_COLORS } from '@/kits/arcade-board-kit';
import { applyLaunch, newCore } from '../logic/run';
import type { CoreState } from '../logic/types';
import { Stage, type LaunchPlan, type Phase } from './stage';

const DT = 1 / 60;
const AIM = 420;
const other = { ...BOT_OTTER_COLORS, accent: '#123456' };

function setup(core: CoreState = newCore(7, 'standard', 'calm')) {
  const phases: Phase[] = [];
  const hooks = { onPhase: (p: Phase) => phases.push(p), onPop: vi.fn(), onSlow: vi.fn(), onLanded: vi.fn(), onSettled: vi.fn(), onClatter: vi.fn() };
  const stage = new Stage(core, BOT_OTTER_COLORS, hooks);
  const { next, outcome } = applyLaunch(core, AIM, null);
  const plan: LaunchPlan = { aim: AIM, next, points: true, flag: '#fff' };
  const run = (tick?: () => void): number => {
    let n = 0;
    while (stage.phase !== 'idle' && n++ < 6000) {
      tick?.();
      stage.update(DT);
    }
    return n;
  };
  return { stage, hooks, phases, plan, next, outcome, run };
}

describe('a launch on the stage', () => {
  it('flies, steps and hands over, then shows the stored wall', () => {
    const { stage, hooks, phases, plan, next, outcome, run } = setup();
    stage.windup(AIM);
    stage.fly({ ...plan, handTo: other });
    const ticks = run();
    expect(phases).toEqual(['windup', 'flying', 'advance', 'handover', 'idle']);
    expect(ticks).toBeGreaterThan(outcome.steps);
    expect(stage.core).toBe(next);
    expect(stage.launcher).toBe(other);
    expect(hooks.onLanded).toHaveBeenCalledTimes(1);
    expect(hooks.onSettled).toHaveBeenCalledTimes(1);
    expect(hooks.onPop.mock.calls.length).toBeGreaterThanOrEqual(outcome.opened.length);
  });

  it('three times as fast opens the same clams for the same points, sooner', () => {
    const slow = setup();
    slow.stage.fly(slow.plan);
    const slowTicks = slow.run();
    const quick = setup();
    quick.stage.fly(quick.plan);
    const quickTicks = quick.run(() => { quick.stage.fast = true; });
    expect(quickTicks).toBeLessThan(slowTicks);
    expect(quick.hooks.onPop.mock.calls).toEqual(slow.hooks.onPop.mock.calls);
  });

  it('offers to hurry after three seconds, and at once in a replay', () => {
    const own = setup();
    own.stage.fly(own.plan);
    for (let i = 0; i < 170; i++) own.stage.update(DT);
    expect(own.hooks.onSlow).not.toHaveBeenCalled();
    for (let i = 0; i < 20; i++) own.stage.update(DT);
    expect(own.hooks.onSlow).toHaveBeenCalledTimes(own.outcome.steps > 180 ? 1 : 0);
    const replay = setup();
    replay.stage.fly({ ...replay.plan, replay: true });
    replay.stage.update(DT);
    expect(replay.hooks.onSlow).toHaveBeenCalledTimes(1);
  });

  it('can be skipped at any moment, and lands exactly once', () => {
    for (const wait of [5, 400, 2000]) {
      const { stage, hooks, plan, next } = setup();
      stage.fly({ ...plan, handTo: other });
      for (let i = 0; i < wait; i++) stage.update(DT);
      stage.skip();
      expect(stage.phase).toBe('idle');
      expect(stage.core).toBe(next);
      expect(stage.launcher).toBe(other);
      expect([hooks.onLanded.mock.calls.length, hooks.onSettled.mock.calls.length]).toEqual([1, 1]);
    }
  });

  it('a refused launch goes back to aiming with the same line', () => {
    const { stage, phases } = setup();
    stage.windup(AIM);
    stage.relax();
    expect([stage.phase, stage.aim, phases]).toEqual(['idle', AIM, ['windup', 'idle']]);
  });

  it('a wall that comes ashore gets its moment', () => {
    const { stage, phases, plan, next, run } = setup();
    stage.fly({ ...plan, next: { ...next, status: 'ashore' } });
    run();
    expect(phases).toEqual(['flying', 'advance', 'shore', 'idle']);
  });
});
