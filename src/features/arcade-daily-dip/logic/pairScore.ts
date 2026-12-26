// The pair score belongs to the kit (spec 4.5). What is left here: the share of each dip for the two bars of the
// ceremony and the solo gauge, and this module's own names for the kit's bands. Pure.
import type { PairBand, ScoreSpec } from '@/kits/arcade-kit';

export type TideBand = 'ripple' | 'swell' | 'high-tide' | 'spring-tide';
export interface Par { floor: number; target: number }

export const TIDE_BAND_NAMES: Readonly<Record<TideBand, string>> = {
  ripple: 'Ripple',
  swell: 'Swell',
  'high-tide': 'High tide',
  'spring-tide': 'Spring tide',
};

/** The kit names its third band 'wave'; the lines and names here call the same step 'high-tide'. */
export function bandFromKit(band: PairBand): TideBand {
  return band === 'wave' ? 'high-tide' : band;
}

/**
 * One dip on a 20..100 scale: `floor` is worth 20, `target` 100, clamped. The kit's own formula (its spec, 4.5.5), so
 * the two bars always average to the number on the gauge.
 */
export function halfScore(score: number, spec: Pick<ScoreSpec, 'better'>, par: Par): number {
  const span = spec.better === 'higher' ? par.target - par.floor : par.floor - par.target;
  if (!(span > 0) || !Number.isFinite(score)) return 20;
  const p = (spec.better === 'higher' ? score - par.floor : par.floor - score) / span;
  return Math.round(20 + 80 * Math.max(0, Math.min(1, p)));
}
