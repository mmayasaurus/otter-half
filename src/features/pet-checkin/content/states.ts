// The four sea states (spec 6.1). Class names are written out in full so Tailwind can see them.
import type { SeaState } from '../types';

export interface StateDef {
  id: SeaState;
  name: string;
  /** Pad corner line. */
  corner: string;
  /** Used in "with some …" sentences. */
  noun: string;
  /** The state's colour for text and glyphs on paper or on `soft` (AA in both themes). */
  text: string;
  soft: string;
  solid: string;
  border: string;
}

export const STATES: Record<SeaState, StateDef> = {
  sparkling: {
    id: 'sparkling', name: 'Sparkling', corner: 'bright and lively', noun: 'sparkle',
    text: 'text-shell', soft: 'bg-shell-soft', solid: 'bg-shell', border: 'border-shell',
  },
  still: {
    id: 'still', name: 'Still', corner: 'calm and easy', noun: 'stillness',
    text: 'text-cove', soft: 'bg-cove-soft', solid: 'bg-cove', border: 'border-cove',
  },
  choppy: {
    id: 'choppy', name: 'Choppy', corner: 'stirred up', noun: 'chop',
    text: 'text-accent', soft: 'bg-accent-soft', solid: 'bg-accent', border: 'border-accent',
  },
  foggy: {
    id: 'foggy', name: 'Foggy', corner: 'low and hazy', noun: 'fog',
    text: 'text-pearl', soft: 'bg-pearl-soft', solid: 'bg-pearl', border: 'border-pearl',
  },
};

/** Reading order on the pad: top row then bottom row, rough side first (as the quadrants sit on screen). */
export const STATE_ORDER: SeaState[] = ['choppy', 'sparkling', 'foggy', 'still'];
/** Order for lists and summaries. */
export const STATE_LIST: SeaState[] = ['sparkling', 'still', 'choppy', 'foggy'];
