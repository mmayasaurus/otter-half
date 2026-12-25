// The pair score: how two dips become one number for the two of you (spec 4.5). Pure.
import { PAR_BANDS, type ParBand } from '../content/parBands';

export type { ParBand };
export type TideBand = 'ripple' | 'swell' | 'high-tide' | 'spring-tide';

export const TIDE_BAND_NAMES: Readonly<Record<TideBand, string>> = {
  ripple: 'Ripple',
  swell: 'Swell',
  'high-tide': 'High tide',
  'spring-tide': 'Spring tide',
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * One partner's result on a 10..100 scale: `shallow` maps to 25, `deep` to 100, linear in between and
 * beyond, clamped. Works for both score directions (lower-is-better bands have shallow > deep).
 * Finishing at all is worth at least 10.
 */
export function halfScore(score: number, band: ParBand): number {
  if (band.deep === band.shallow) return 50;
  if (!Number.isFinite(score)) return 10;
  const t = (score - band.shallow) / (band.deep - band.shallow);
  return clamp(Math.round(25 + 75 * t), 10, 100);
}

/**
 * The pair's number, 10..100. The stronger dip carries a little more (6 parts to 4), so one rough run never
 * sinks the pair and both halves always matter. Symmetric in its arguments.
 */
export function pairScore(halfA: number, halfB: number): number {
  const hi = Math.max(halfA, halfB);
  const lo = Math.min(halfA, halfB);
  return clamp(Math.round((6 * hi + 4 * lo) / 10), 10, 100);
}

/** 10-39 ripple · 40-64 swell · 65-84 high tide · 85-100 spring tide. */
export function tideBand(pair: number): TideBand {
  if (pair >= 85) return 'spring-tide';
  if (pair >= 65) return 'high-tide';
  if (pair >= 40) return 'swell';
  return 'ripple';
}

/** The par band of a daily variant, or undefined when the variant is unrated. */
export function parBandFor(gameId: string, variantId: string): ParBand | undefined {
  const key = `${gameId}/${variantId}`;
  return Object.prototype.hasOwnProperty.call(PAR_BANDS, key) ? PAR_BANDS[key] : undefined;
}

/** The kit names its third band 'wave'; this module's lines and names call the same step 'high-tide'. */
export function bandFromKit(kitBand: string): TideBand | undefined {
  switch (kitBand) {
    case 'ripple': return 'ripple';
    case 'swell': return 'swell';
    case 'wave':
    case 'high-tide': return 'high-tide';
    case 'spring-tide': return 'spring-tide';
    default: return undefined;
  }
}
