// Two simulated phones with the same BreathPlan. Nothing passes between them: they agree because the breath is
// a pure function of the shared clock.
import { describe, expect, it } from 'vitest';
import { createDuetEngine } from './breath/engine';
import { effectivePhases, planBreath } from './breath/clock';
import { PATTERNS, getPattern } from './breath/patterns';
import { closingLine } from './copy';
import type { BreathPlan } from './types';

const START = 1_780_000_000_000;
const phone = (plan: BreathPlan, mountedAt: number) =>
  createDuetEngine({ pattern: getPattern(plan.patternId), seconds: plan.seconds, pace: plan, startAt: plan.startAt ?? START, mountedAt, duet: true, countAfterSec: 30 });

describe('a live duet on two phones', () => {
  it('shows the same breath on clocks 150 ms apart, except right at a boundary', () => {
    for (const p of PATTERNS) {
      const plan: BreathPlan = { patternId: p.id, seconds: 60, gentler: false, skipHolds: false, startAt: START };
      const a = phone(plan, START - 5000);
      const b = phone(plan, START - 4000);
      const { totalMs, cycleMs } = planBreath(plan);
      const edges: number[] = [];
      let at = 0;
      for (const phase of effectivePhases(p)) edges.push((at += phase.seconds * 1000));
      let compared = 0;
      for (let t = 0; t < totalMs - 200; t += 90) {
        const inCycle = t % cycleMs;
        if ([0, ...edges].some((e) => Math.abs(inCycle - e) <= 150)) continue;
        const fa = a.tick(START + t).frame;
        const fb = b.tick(START + t + 150).frame;
        expect([fb.cycle, fb.index]).toEqual([fa.cycle, fa.index]);
        compared++;
      }
      expect(compared).toBeGreaterThan(300);
    }
  });

  it('puts a phone that joins at +37 s on the same frame, with less breathed', () => {
    const plan: BreathPlan = { patternId: 'even-tide', seconds: 60, gentler: false, skipHolds: false, startAt: START };
    const a = phone(plan, START - 5000);
    const b = phone(plan, START + 37_000);
    for (let t = 37_000; t < 55_000; t += 250) expect(b.tick(START + t).frame).toEqual(a.tick(START + t).frame);
    // Five whole 11 s breaths fit a minute.
    const end = START + planBreath(plan).totalMs;
    expect(a.tick(end).view).toBe('done');
    expect(b.tick(end).view).toBe('done');
    const sa = a.summary(end);
    const sb = b.summary(end);
    expect(sa).toMatchObject({ completed: true, duet: true, seconds: 55 });
    expect(sb.seconds).toBe(18);
    expect(sb.minutes).toBeLessThanOrEqual(sa.minutes);
  });

  it('counts down before the start, then ends for a phone that steps out without touching the other', () => {
    const plan: BreathPlan = { patternId: 'even-tide', seconds: 60, gentler: false, skipHolds: false, startAt: START };
    const a = phone(plan, START - 5000);
    const b = phone(plan, START - 5000);
    expect(a.tick(START - 4200)).toMatchObject({ view: 'waiting', count: 5, started: false });
    a.pause(START + 5000);
    expect(a.tick(START + 5000).view).toBe('breathing');
    a.finish(START + 20_000);
    expect(a.tick(START + 25_000)).toMatchObject({ view: 'done', clockMs: 20_000 });
    expect(a.summary(START + 25_000)).toMatchObject({ completed: false, seconds: 20 });
    expect(b.tick(START + 25_000).view).toBe('breathing');
  });

  it('reports nothing for a phone that cancels the countdown or opens after the end', () => {
    const plan: BreathPlan = { patternId: 'even-tide', seconds: 60, gentler: false, skipHolds: false, startAt: START };
    const early = phone(plan, START - 5000);
    early.finish(START - 2000);
    expect(early.tick(START - 1000).view).toBe('done');
    expect(early.summary(START - 1000)).toMatchObject({ seconds: 0, counted: false, completed: false, minutes: 0 });
    const late = phone(plan, START + 3_600_000);
    expect(late.tick(START + 3_600_000)).toMatchObject({ view: 'done', breathedMs: 0 });
    expect(late.summary(START + 3_600_000)).toMatchObject({ seconds: 0, counted: false, minutes: 0 });
  });

  it('closes with the same line on both phones', () => {
    expect(closingLine('duet', START)).toBe(closingLine('duet', START));
  });
});
