// Shared types. Everything the kit takes from table-core-kit enters through this file and style.tsx.
import type { Comfort, Seat, SeedCursor } from '@/kits/table-core-kit';

export { HIDDEN, shuffled } from '@/kits/table-core-kit';
export type { Comfort, Seat, SeedCursor };

/** 0..51 standard cards, 52 and 53 jokers, HIDDEN (-1) = face down. */
export type CardId = number;
export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

/** 40x56, 62x87 and 84x118 CSS px. */
export type CardSize = 'sm' | 'md' | 'lg';

export type SortBy = 'suit' | 'rank';
export type SortMode = SortBy | 'manual';

export interface CardStyle {
  /** A CARD_BACKS id; unknown ids fall back to CARD_BACKS[0]. */
  back: string;
  fourColour: boolean;
  largeIndex: boolean;
  leftHanded: boolean;
  drag: boolean;
  speed: Comfort['speed'];
}

export interface CardBack {
  id: string;
  name: string;
  blurb: string;
}

export interface MeldOptions {
  /** false (default): A-2-3 only. true: Q-K-A only. 'both': either end, never K-A-2. */
  aceHigh?: boolean | 'both';
  /** Shortest run. Default 3. */
  min?: number;
  /** Which meld kinds count. Both default to true. */
  sets?: boolean;
  runs?: boolean;
}

export interface MeldResult {
  melds: CardId[][];
  deadwood: CardId[];
  total: number;
}

export type ZoneRef = string | { zone: string; slot?: number; card?: CardId };

export type CardAnim = {
  t: 'deal' | 'draw' | 'play' | 'discard' | 'flip' | 'collect' | 'bounce';
  /** HIDDEN flies as a back. */
  card: CardId;
  from: ZoneRef;
  to: ZoneRef;
  /** Overrides the default face rule (a known card shows its face). */
  faceUp?: boolean;
  /** Start 70 ms after the previous step started, instead of after it ended. */
  stagger?: boolean;
};
