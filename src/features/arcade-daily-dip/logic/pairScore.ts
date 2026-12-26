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

/** `floor` is worth 20 and `target` 100, and the scale runs on past both ends. Undefined for a par that says nothing. */
function openShare(score: number, spec: Pick<ScoreSpec, 'better'>, par: Par): number | undefined {
  const span = spec.better === 'higher' ? par.target - par.floor : par.floor - par.target;
  if (!(span > 0) || !Number.isFinite(score)) return undefined;
  return Math.round(20 + (80 * (spec.better === 'higher' ? score - par.floor : par.floor - score)) / span);
}

/**
 * One dip on a 20..100 scale. The kit's own formula (its spec, 4.5.5), so the two bars always average to the number on
 * the gauge.
 */
export function halfScore(score: number, spec: Pick<ScoreSpec, 'better'>, par: Par): number {
  return Math.max(20, Math.min(100, openShare(score, spec, par) ?? 20));
}

/** How far apart two dips really are on that scale. Two capped bars look the same; 12,000 and 60,000 points are not. */
export function halfGap(a: number, b: number, spec: Pick<ScoreSpec, 'better'>, par: Par): number | undefined {
  const [one, other] = [openShare(a, spec, par), openShare(b, spec, par)];
  return one === undefined || other === undefined ? undefined : Math.abs(one - other);
}
