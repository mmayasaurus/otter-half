// Score comparison and formatting (spec 4.1). Pure.
import type { ScoreSpec } from '../types';

export const MAX_SCORE = 2_147_483_647;

/** 1 when `a` is the better score, -1 when `b` is, 0 when equal. */
export function compareScores(spec: ScoreSpec, a: number, b: number): -1 | 0 | 1 {
  if (a === b) return 0;
  const aWins = spec.better === 'higher' ? a > b : a < b;
  return aWins ? 1 : -1;
}

/** Strict: an equal score is never better. True when there is nothing to compare against. */
export function isBetter(spec: ScoreSpec, a: number, b: number | undefined): boolean {
  if (b === undefined) return true;
  return compareScores(spec, a, b) === 1;
}

/** A finite, non-negative number becomes an integer score; anything else is rejected with `null`. */
export function normalizeScore(raw: number): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return null;
  return Math.min(MAX_SCORE, Math.round(raw));
}

let grouping: Intl.NumberFormat | null = null;
/** Integer with the device's thousands separators. */
export function formatInt(value: number): string {
  grouping ??= new Intl.NumberFormat();
  return grouping.format(Math.round(value));
}

const two = (n: number) => (n < 10 ? `0${n}` : String(n));

/** 102349 → '1:42.3' (tenths, floored); from one hour up 'h:mm:ss'. */
export function formatClockMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  if (totalSeconds >= 3600) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    return `${h}:${two(m)}:${two(totalSeconds % 60)}`;
  }
  const m = Math.floor(totalSeconds / 60);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${m}:${two(totalSeconds % 60)}.${tenths}`;
}

const UNIT_WORDS: Record<ScoreSpec['unit'], readonly [string, string] | null> = {
  points: null,
  ms: null,
  moves: ['move', 'moves'],
  meters: null,
  rows: ['row', 'rows'],
  stones: ['stone', 'stones'],
};

/** '12,400' · '1:42.3' · '31 pours' · '1,240 m' · '14 rows' · '23 stones'. `compact` drops unit words. */
export function formatScore(spec: ScoreSpec, value: number, opts?: { compact?: boolean }): string {
  if (spec.unit === 'ms') return formatClockMs(value);
  const n = formatInt(value);
  if (spec.unit === 'meters') return `${n} m`;
  const words = spec.unitLabel ?? UNIT_WORDS[spec.unit];
  if (!words || opts?.compact) return n;
  return `${n} ${Math.round(value) === 1 ? words[0] : words[1]}`;
}

/** The plain distance between two scores, formatted in the spec's unit ("600", "0:04.2", "3 pours"). */
export function formatGap(spec: ScoreSpec, a: number, b: number): string {
  return formatScore(spec, Math.abs(a - b), { compact: spec.unit !== 'ms' && spec.unit !== 'meters' });
}

const DETAIL_KEYS = 6;
const DETAIL_CHARS = 24;

/** At most 6 keys, text values at most 24 characters, no NaN. */
export function detailFacts(detail: Record<string, number | string> | undefined): Array<[label: string, value: number | string]> {
  return Object.entries(detail ?? {})
    .filter(([, v]) => typeof v === 'string' || Number.isFinite(v))
    .slice(0, DETAIL_KEYS)
    .map(([k, v]): [string, number | string] => [k, typeof v === 'string' ? v.slice(0, DETAIL_CHARS) : v]);
}
