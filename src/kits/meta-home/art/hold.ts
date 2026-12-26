// Where the couple's own otters lie while they hold paws. The Otter Kit draws a young otter smaller, and so with a
// shorter arm: it lies a little nearer and a little higher, and the two inner paws still meet in the middle.
import type { OtterStage } from '@/kits/pet-otter-kit';

/** Half the distance between the centres of two grown otters holding paws, as a share of `size`. */
export const HOLD_REACH = 0.464;
/** From an otter's centre to its inner paw in the hold pose of a grown otter, as a share of `size`. */
const PAW = { x: 0.494, y: -0.195 } as const;
/** How large the Otter Kit draws each stage; `__tests__/hold.test.ts` compares the result with the kit's own pair. */
const STAGE_SCALE: Readonly<Record<OtterStage, number>> = {
  fluff: 0.72, paddler: 0.82, pocketer: 0.9, forager: 0.96, raftmate: 1, keystone: 1,
};

/** How far to move an otter of this stage from its place (`HOLD_REACH`), as shares of `size`. */
export function holdShift(side: 'left' | 'right', stage: OtterStage): { x: number; y: number } {
  const short = 1 - (STAGE_SCALE[stage] ?? 1);
  return { x: (side === 'left' ? 1 : -1) * PAW.x * short, y: PAW.y * short };
}
