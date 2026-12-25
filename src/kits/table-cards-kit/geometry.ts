// Card sizes and index geometry (CSS px). Aspect 5:7.
import type { CardSize } from './types';

export const CARD_WIDTH: Record<CardSize, number> = { sm: 40, md: 62, lg: 84 };

export function widthOf(size: CardSize | number | undefined): number {
  return typeof size === 'number' ? size : CARD_WIDTH[size ?? 'md'];
}

export function heightOf(width: number): number {
  return Math.round(width * 1.4);
}

export interface IndexMetrics {
  /** Rank glyph height, suit pip size and the width of the index column. */
  rank: number;
  pip: number;
  column: number;
}

/** Index geometry for a card of this width: the table in the spec, scaled between its rows. */
export function indexMetrics(width: number, largeIndex: boolean): IndexMetrics {
  const from = (base: number, rank: number, pip: number, column: number): IndexMetrics => {
    const k = width / base;
    return { rank: rank * k, pip: pip * k, column: column * k };
  };
  if (width < 51) return from(40, largeIndex ? 16 : 13, largeIndex ? 11 : 9, largeIndex ? 19 : 16);
  if (width < 73) return largeIndex ? from(62, 22, 15, 28) : from(62, 17, 12, 22);
  return largeIndex ? from(84, 27, 19, 35) : from(84, 22, 16, 28);
}

/** Smallest strip of a hand card that keeps its index readable. */
export function minStrip(size: 'md' | 'lg', largeIndex: boolean): number {
  if (size === 'lg') return largeIndex ? 41 : 34;
  return largeIndex ? 34 : 28;
}
