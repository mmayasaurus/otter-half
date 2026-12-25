import { describe, expect, it } from 'vitest';
import { BURST_GAP_MS, burstKey, burstTitle, isBurstKeyOf, nextBurst } from './burst';
import type { Burst, ItemKind } from './types';

const run = (...kinds: ItemKind[]): Burst => kinds.reduce<Burst | null>((b, k, i) => nextBurst(b, k, 1000 + i), null) as Burst;

describe('bursts', () => {
  it('grow while pins come less than two minutes apart', () => {
    const first = nextBurst(null, 'note', 1000);
    expect(nextBurst(first, 'note', 1000 + BURST_GAP_MS - 1)).toMatchObject({ start: 1000, note: 2 });
    expect(nextBurst(first, 'note', 1000 + BURST_GAP_MS)).toMatchObject({ start: 1000 + BURST_GAP_MS, note: 1 });
  });
  it('say what was pinned, never what it says', () => {
    expect(burstTitle(run('note'), 'Ari')).toBe('Ari pinned a note');
    expect(burstTitle(run('doodle'), 'Ari')).toBe('Ari pinned a doodle');
    expect(burstTitle(run('photo'), 'Ari')).toBe('Ari pinned a photo');
    expect(burstTitle(run('note', 'note', 'note'), 'Ari')).toBe('Ari pinned 3 notes');
    expect(burstTitle(run('note', 'photo', 'sticker', 'note'), 'Ari')).toBe('Ari pinned 4 things on the Drift Board');
    expect(burstTitle(run('note', 'sticker'), 'Ari')).toBe('Ari pinned 2 things on the Drift Board');
    expect(burstTitle(run('sticker', 'sticker'), 'Ari')).toBeNull();
  });
  it('carry the sender in their key', () => {
    expect(isBurstKeyOf(burstKey('m1', 5), 'm1')).toBe(true);
    expect(isBurstKeyOf(burstKey('m1', 5), 'm2')).toBe(false);
    expect(isBurstKeyOf(null, 'm1')).toBe(false);
  });
});
