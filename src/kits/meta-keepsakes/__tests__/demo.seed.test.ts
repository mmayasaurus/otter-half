import { describe, expect, it } from 'vitest';
import { neighbours, seed } from '../dev/seed';
import { checkKeepsakes } from '../rules';

describe('the demo Raft', () => {
  it('has made-up neighbours that follow the rules', () => {
    expect(checkKeepsakes(neighbours)).toEqual([]);
  });
  it('plays twenty weeks through the real engine', { timeout: 60_000 }, async () => {
    const { me, partner } = await seed('full');
    const world = me.book.core.world()!;
    expect(world.read('meta.raft-tiers').r).toBeGreaterThan(12);
    expect(world.cards.length).toBeGreaterThan(6);
    expect(world.read('meta.pairs-joined').r).toBeGreaterThan(2);
    expect([...me.reports, ...partner!.reports]).toEqual([]);
  });
  it.each(['young', 'empty', 'solo'] as const)('has a "%s" scene', async (scene) => {
    const { me } = await seed(scene);
    expect(me.book.core.world()).not.toBeNull();
    expect(me.reports).toEqual([]);
  });
});
