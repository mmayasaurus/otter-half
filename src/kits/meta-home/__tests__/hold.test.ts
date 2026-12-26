import { describe, expect, it } from 'vitest';
import { STAGES } from '@/kits/pet-otter-kit';
import { HOLD_REACH, holdShift } from '../art/hold';

/** The paw's distance from the middle of the scene and its height, for an otter drawn at `scale`. */
const paw = (side: 'left' | 'right', stage: (typeof STAGES)[number]['id'], scale: number) => {
  const shift = holdShift(side, stage);
  const out = side === 'left' ? -1 : 1;
  return { x: out * HOLD_REACH + shift.x - out * 0.494 * scale, y: shift.y - 0.195 * scale };
};

describe('holding paws with the otters of the Otter Kit', () => {
  // the kit does not export how large it draws a stage, so its source is the reference
  const [source] = Object.values(import.meta.glob<string>('../../pet-otter-kit/stages.ts', { query: '?raw', import: 'default', eager: true }));
  it.each(STAGES.map((s) => s.id))('a %s reaches the same point as a grown otter', (stage) => {
    const scale = Number(new RegExp(`${stage}: \\{ scale: ([\\d.]+)`).exec(source)?.[1]);
    expect(scale).toBeGreaterThan(0);
    for (const side of ['left', 'right'] as const) {
      const at = paw(side, stage, scale);
      expect(at.x).toBeCloseTo(side === 'left' ? 0.03 : -0.03, 5); // just past the middle: the paws lie on each other
      expect(at.y).toBeCloseTo(-0.195, 5);
    }
  });
});
