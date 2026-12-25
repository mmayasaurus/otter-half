import { describe, expect, it } from 'vitest';
import { H, W, createCatch, stepCatch, type CatchState } from './catchLogic';

function play(seed: string, steps: number, target: (s: CatchState, i: number) => number): CatchState {
  const s = createCatch(seed);
  for (let i = 0; i < steps && !s.over; i++) stepCatch(s, target(s, i), 1 / 60);
  return s;
}

const summary = (s: CatchState) => [s.score, s.lives, s.bestChain, s.time, s.drops.map((d) => [d.kind, d.x, d.y])];

/** Heads for the lowest treasure. */
const greedy = (s: CatchState) => {
  const next = s.drops.filter((d) => d.kind !== 'urchin').sort((a, b) => b.y - a.y)[0];
  return next?.x ?? W / 2;
};

describe('Tide Catch rules', () => {
  it('replays identically from the same seed and inputs', () => {
    expect(summary(play('same', 3000, greedy))).toEqual(summary(play('same', 3000, greedy)));
    expect(summary(play('same', 3000, greedy))).not.toEqual(summary(play('other', 3000, greedy)));
  });

  it('drops the same things however the player moves', () => {
    const seen = (target: (s: CatchState) => number) => {
      const s = createCatch('stream');
      const kinds = new Map<number, string>();
      for (let i = 0; i < 1200 && !s.over; i++) {
        stepCatch(s, target(s), 1 / 60);
        for (const d of s.drops) kinds.set(d.id, `${d.kind}@${d.x}`);
      }
      return [...kinds.values()].slice(0, 8);
    };
    expect(seen(greedy)).toEqual(seen(() => 0));
  });

  it('scores catches, ends after three urchins and keeps the basket inside', () => {
    const good = play('score', 1800, greedy);
    expect(good.score).toBeGreaterThan(50);
    const chaser = play('ouch', 60 * 240, (s) => s.drops.filter((d) => d.kind === 'urchin').sort((a, b) => b.y - a.y)[0]?.x ?? 0);
    expect(chaser.over).toBe(true);
    expect(chaser.lives).toBe(0);
    const edge = play('edge', 120, () => -9999);
    expect(edge.basketX).toBeGreaterThan(0);
    expect(edge.drops.every((d) => d.y < H + 21)).toBe(true);
  });
});
