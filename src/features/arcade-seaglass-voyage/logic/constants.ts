// Sea Glass Voyage — numbers the feature adds on top of the swap-match engine.
import { SG_RULES_VERSION } from '@/kits/arcade-seaglass-kit';

export const GAME_ID = 'arcade-seaglass-voyage' as const;
export const TIDE_VARIANT = 'tide15' as const;

export const CHAPTER_LEN = 12;
export const HELP_MOVES = 3;
export const RESCUE_TTL_MS = 72 * 60 * 60 * 1000;
export const RETURNED_KEEP_MS = 14 * 24 * 60 * 60 * 1000;
export const TIDE_MOVES = 15;
export const MIN_LEVEL_MOVES = 6;
export const NOTE_MAX = 80;
/** false caps the chart at the last bundled level. */
export const OPEN_SEA = true;
/** Nodes drawn beyond the frontier; the last ones fade into fog. */
export const FOG_AHEAD = 6;
/** A saved board with fewer moves than this is replaced without asking. */
export const KEEP_ASK_MOVES = 3;

const LOCAL_RULES = 1;
/** Module contract rule 3: changes whenever a seed would play differently or a score would be earned differently. */
export const RULES_VERSION = SG_RULES_VERSION * 100 + LOCAL_RULES;

export type Comfort = 'calm' | 'rolling' | 'choppy';
export const COMFORT_MOVES: Record<Comfort, number> = { calm: 5, rolling: 0, choppy: -3 };
export const COMFORT_HINT_MS: Record<Comfort, number | null> = { calm: 4000, rolling: 8000, choppy: null };
