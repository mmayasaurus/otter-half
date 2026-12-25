import { describe, expect, it } from 'vitest';
import { dealAnims } from './index';
import { planTimeline } from './timeline';
import { zoneName } from './zones';

describe('planTimeline', () => {
  const steps = [{ t: 'draw' }, { t: 'discard' }] as const;
  it('runs steps one after another with a gap', () => {
    expect(planTimeline(steps, { speed: 1 })).toEqual({ steps: [{ start: 0, duration: 300 }, { start: 380, duration: 280 }], total: 660 });
    expect(planTimeline(steps, { speed: 1, gapMs: 250 }).total).toBe(830);
  });
  it('scales with speed', () => {
    expect(planTimeline(steps, { speed: 0.5 }).total).toBe(1320);
    expect(planTimeline(steps, { speed: 2 }).total).toBe(330);
  });
  it('staggers a deal from the start of the step before', () => {
    const deal = dealAnims('stock', [{ zone: 'hand', cards: [1, 2, 3] }, { zone: 'opp', cards: [-1, -1] }]);
    expect(deal.map((d) => [d.to, d.card])).toEqual([['hand', 1], ['opp', -1], ['hand', 2], ['opp', -1], ['hand', 3]]);
    const plan = planTimeline(deal, { speed: 1 });
    expect(plan.steps.map((s) => s.start)).toEqual([0, 70, 140, 210, 280]);
    expect(plan.total).toBe(500);
  });
  it('fades quickly under reduced motion', () => {
    expect(planTimeline(steps, { speed: 1, reduced: true }).steps.map((s) => s.duration)).toEqual([150, 150]);
    expect(planTimeline([], { speed: 1 }).total).toBe(0);
  });
});

it('names zones after labels', () => {
  expect(['Stock', 'Discard pile', '  My Crib! '].map(zoneName)).toEqual(['stock', 'discard-pile', 'my-crib']);
});
