// Loose bands around the measured balance (spec 11.3), so that a later change cannot quietly break the ramp.
import { expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { AIM_MAX } from './constants';
import { applyLaunch, newCore } from './run';

/** Plays Endless with the best of k random aims; clams low on the beach weigh more. */
function endlessRows(seed: number, k: number): number {
  const r = rng(`bot-${seed}`);
  let core = newCore(seed, 'standard', 'rolling');
  while (core.status === 'playing' && core.rows < 80) {
    let best: ReturnType<typeof applyLaunch> | null = null;
    for (let i = 0; i < k; i++) {
      const tried = applyLaunch(core, r.int(-AIM_MAX, AIM_MAX), null);
      const worth = tried.outcome.hits + 6 * tried.outcome.bubbles + (tried.next.status === 'ashore' ? -1e6 : 0);
      if (!best || worth > best.outcome.hits + 6 * best.outcome.bubbles + (best.next.status === 'ashore' ? -1e6 : 0)) best = tried;
    }
    core = best!.next;
  }
  return core.rows;
}
const median = (list: number[]): number => list.sort((a, b) => a - b)[Math.floor(list.length / 2)]!;

it('random aims hold 10 to 24 rows, the best of four 20 to 40', () => {
  const seeds = Array.from({ length: 21 }, (_, i) => i + 1);
  const careless = median(seeds.map((s) => endlessRows(s, 1)));
  const careful = median(seeds.slice(0, 11).map((s) => endlessRows(s, 4)));
  expect(careless).toBeGreaterThanOrEqual(10);
  expect(careless).toBeLessThanOrEqual(24);
  expect(careful).toBeGreaterThanOrEqual(20);
  expect(careful).toBeLessThanOrEqual(40);
}, 60_000);
