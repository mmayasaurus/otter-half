// The eight member colours: the UI kit's own ring palette, so every screen draws a member the same way.
import { MEMBER_COLORS } from '@/core/ui';

export interface Swatch { id: string; name: string; color: string }
export const PALETTE: readonly Swatch[] = MEMBER_COLORS;

export const sameColor = (a?: string, b?: string): boolean => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export const swatchName = (color: string): string => PALETTE.find((s) => sameColor(s.color, color))?.name ?? 'Your colour';

/** Preselected swatch: seeded for the first member, the first free one for the second. */
export function defaultColor(seed: number, taken?: string): string {
  if (taken) return (PALETTE.find((s) => !sameColor(s.color, taken)) ?? PALETTE[0]).color;
  return PALETTE[Math.abs(seed) % PALETTE.length].color;
}
