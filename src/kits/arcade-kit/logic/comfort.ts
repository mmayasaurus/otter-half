// Comfort levels (spec 4.6). Pure.
import type { ComfortLevel } from '../types';

export const COMFORT_LEVELS: readonly ComfortLevel[] = ['calm', 'rolling', 'choppy'];
export const DEFAULT_COMFORT: ComfortLevel = 'rolling';
/** Always shown next to the word on its first appearance in a screen. */
export const COMFORT_GLYPH: Record<ComfortLevel, string> = { calm: '~', rolling: '≈', choppy: '≋' };
export const COMFORT_NAME: Record<ComfortLevel, string> = { calm: 'Calm', rolling: 'Rolling', choppy: 'Choppy' };

export function asComfort(value: unknown): ComfortLevel {
  return value === 'calm' || value === 'choppy' ? value : DEFAULT_COMFORT;
}

/** Pick a feature's lever value for a level. */
export function byComfort<T>(level: ComfortLevel, table: Record<ComfortLevel, T>): T {
  return table[asComfort(level)];
}
