// Paper and pens: the only raw colour values in the module. A drawing is content and must look the same on both
// phones and in both themes, so pigments are not theme tokens (spec 4.5, 6.2).
import type { PenId, WidthId } from './types';

export const PAPER_W = 1000;
export const PAPER_H = 1250;
export const PAPER = '#FBF4E4';

export const PENS: readonly { id: PenId; label: string; value: string }[] = [
  { id: 'ink', label: 'Deep ink', value: '#26343B' },
  { id: 'kelp', label: 'Kelp', value: '#1E7C6B' },
  { id: 'coral', label: 'Coral', value: '#E5634A' },
  { id: 'sun', label: 'Sunbeam', value: '#E8A31C' },
  { id: 'lagoon', label: 'Lagoon', value: '#3A8BCB' },
  { id: 'plum', label: 'Plum', value: '#8A5BB8' },
];

export const WIDTHS: readonly { id: WidthId; label: string; pen: number; eraser: number }[] = [
  { id: 1, label: 'Fine', pen: 6, eraser: 18 },
  { id: 2, label: 'Medium', pen: 14, eraser: 42 },
  { id: 3, label: 'Bold', pen: 30, eraser: 90 },
];

/** Colour a stroke is painted in. The eraser is paint in the paper's colour; unknown pens fall back to ink. */
export function inkColor(pen: PenId | 'eraser'): string {
  if (pen === 'eraser') return PAPER;
  return (PENS.find((p) => p.id === pen) ?? PENS[0]).value;
}

export function inkWidth(pen: PenId | 'eraser', w: WidthId): number {
  const row = WIDTHS.find((x) => x.id === w) ?? WIDTHS[1];
  return pen === 'eraser' ? row.eraser : row.pen;
}
