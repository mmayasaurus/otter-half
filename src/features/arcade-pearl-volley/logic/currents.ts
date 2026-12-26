// The currents of a rally (spec 4.5): a pure function of the seed, the rally and how many tens of returns it has had.
import { rng } from '@/core/gamekit';
import { BANDS, STRENGTHS, TIDE_EVERY, TIDE_PREVIEW } from './tuning';
import type { Band } from './types';

export type Shape = 'single' | 'together' | 'crossed';
/** 0 gentle, 1 steady, 2 strong. */
export type Strength = 0 | 1 | 2;

export function currentsFor(seed: number, rally: number, stage: number): Band[] {
  const dice = rng(seed).fork(`cur:${rally}:${stage}`);
  const opening = rally === 1 && stage === 0;
  const twin = dice.chance(BANDS.twinChance) && !opening;
  const strength = opening ? STRENGTHS[0] : dice.pick(STRENGTHS);
  const a = dice.chance(0.5) ? strength : -strength;
  if (!twin) return BANDS.single.map((band) => ({ ...band, a }));
  const second = dice.chance(BANDS.togetherChance) ? a : -a;
  return BANDS.twin.map((band, i) => ({ ...band, a: i === 0 ? a : second }));
}

export const stageOf = (n: number): number => Math.floor(n / TIDE_EVERY);

/** The next set, once it is close enough to be shown in outline. */
export function comingCurrents(seed: number, rally: number, n: number): Band[] | null {
  return n % TIDE_EVERY >= TIDE_PREVIEW ? currentsFor(seed, rally, stageOf(n) + 1) : null;
}

export function describeCurrents(bands: readonly Band[]): { shape: Shape; strength: Strength } {
  const size = Math.abs(bands[0].a);
  const strength = size > STRENGTHS[1] ? 2 : size > STRENGTHS[0] ? 1 : 0;
  if (bands.length === 1) return { shape: 'single', strength };
  return { shape: bands[0].a * bands[1].a > 0 ? 'together' : 'crossed', strength };
}

/** The same court seen from the other end. */
export const turnBands = (bands: readonly Band[]): Band[] => bands.map((b) => ({ cy: 600 - b.cy, h: b.h, a: -b.a }));
