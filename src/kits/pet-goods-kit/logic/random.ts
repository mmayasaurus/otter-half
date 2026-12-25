// The one seam to seeded randomness. Everything in logic/ takes a `MakeRng`, so tests can pass their own
// and the two phones always agree (the platform generator is integer-only and engine independent).
import { rng } from '@/core/gamekit';

export interface SeededRng {
  next(): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  fork(label: string): SeededRng;
}
export type MakeRng = (seed: string) => SeededRng;

export const makeRng: MakeRng = (seed) => rng(seed);
