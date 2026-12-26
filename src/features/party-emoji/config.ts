// Every number of the game (spec 4.1).
import type { Tier } from './logic/types';

export const ID = 'party-emoji';
export const TITLE = 'Otterglyphs';

export const TRIES = 3;
export const MIN_EMOJI = 3;
export const BUDGET: Readonly<Record<Tier, number>> = { 1: 4, 2: 5, 3: 6 };
export const MAX_SPARES = 2;
export const MAX_FLOATING = 5;
export const GUESS_MAX = 40;
export const PHRASE_MAX = 40;
export const PHRASE_WORDS_MAX = 5;
export const BEST_MIN = 3;
export const isMilestone = (run: number): boolean =>
  [5, 10, 15, 20, 30, 40, 50, 75, 100].includes(run) || (run > 100 && run % 50 === 0);

export const DAILY_PAID = 4;
export const DAY_MS = 86_400_000;
export const STALE_DAYS = 30;
export const KEEP_MATCH_DAYS = 7;
export const KEEP_SET_DAYS = 7;
/** a settled glyph I never opened is finished quietly after this long */
export const QUIET_FINISH_DAYS = 14;
export const THROWBACK_DAYS = 14;
export const HOUSEKEEPING_WRITES = 10;

export const TRADE_EACH_DEFAULT = 2;
/** in a trade, how long to wait for the other's glyph before "Finish here" shows */
export const TRADE_PATIENCE_MS = 60_000;
export const LAUNCH_WAIT_MS = 4_000;
/** the maker's phone lets the guesser's phone settle first */
export const SETTLE_YIELD_MS = 1_500;
export const SAVE_MS = 400;
export const RECENT_MAX = 14;

export const COLL = {
  matches: `${ID}.matches`,
  drafts: `${ID}.drafts`,
  sets: `${ID}.sets`,
  tallies: `${ID}.tallies`,
} as const;
export const shelfColl = (month: string): string => `${ID}.shelf.${month}`;
export const RAFT = 'raft';
export const DECK_ID = `${ID}.phrases`;

export const KEY = {
  bigGlyphs: `${ID}.bigGlyphs`,
  nameThem: `${ID}.nameThem`,
  recent: `${ID}.recent`,
  throwback: `${ID}.throwback`,
} as const;
