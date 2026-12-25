// Every number of the rules in one place (spec section 4).
export const GAME_ID = 'arcade-sand-sketches' as const;
export const VARIANT_ID = 'pattern10' as const;

/** Bump when the pattern generator or the solver's results change. */
export const RULES_VERSION = 1;

export type PuzzleSize = 5 | 8 | 10 | 12;
export const SIZES: readonly PuzzleSize[] = [5, 8, 10, 12];
/** Most runs allowed in one line of a Sketchbook picture. */
export const PACK_MAX_RUNS: Readonly<Record<PuzzleSize, number>> = { 5: 3, 8: 4, 10: 4, 12: 5 };

export const GIFT_SIZE = 10;
export const GIFT_MIN_TRACED = 8;
export const GIFT_MIN_EMPTY = 8;
export const GIFT_MAX_GIVENS = 8;
export const TITLE_MAX = 24;
export const NOTE_MAX = 240;
export const REPLY_MAX = 80;
export const GIFTS_WAITING_MAX = 5;
export const OPEN_BOARDS_MAX = 4;

export const UNDO_MAX = 100;
export const SAVE_DEBOUNCE_MS = 2000;
export const VALIDATE_DEBOUNCE_MS = 250;
export const LIVE_MIN_INTERVAL_MS = 100;
export const CURSOR_FADE_MS = 4000;
export const PING_MIN_INTERVAL_MS = 800;
export const PING_SHOW_MS = 2500;
export const CHECK_SHOW_MS = 2000;
export const SNIFF_SHOW_MS = 3000;
export const DOZE_MS = 40_000;

export const PATTERN_SIZE = 10;
export const PATTERN_MAX_ATTEMPTS = 40;
export const PATTERN_FILL: readonly [number, number] = [38, 68];
export const PATTERN_ROUNDS: readonly [number, number] = [3, 9];
